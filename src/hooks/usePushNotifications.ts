import { useState, useEffect, useCallback } from 'react';
import { UserProfile } from '../types';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushNotifications(inviteCode: string | null, currentUser: UserProfile | null) {
  const [isSupported, setIsSupported] = useState<boolean>(false);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [subscribing, setSubscribing] = useState<boolean>(false);
  const [testing, setTesting] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isStandalone, setIsStandalone] = useState<boolean>(false);

  // Detect iOS and Standalone PWA mode
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    setIsIOS(ios);

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const supported =
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;

    setIsSupported(supported);

    if ('Notification' in window) {
      setPermission(Notification.permission);
    } else {
      setPermission('unsupported');
    }
  }, []);

  // Register service worker and check existing push subscription
  useEffect(() => {
    if (!isSupported || !inviteCode) return;

    let isMounted = true;

    async function checkSubscription() {
      try {
        setLoading(true);
        // Register SW if not already registered
        let reg = await navigator.serviceWorker.getRegistration();
        if (!reg) {
          try {
            reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
          } catch (regErr) {
            console.warn('Direct sw.js registration fallback:', regErr);
          }
        }

        const readyReg = await navigator.serviceWorker.ready;
        const sub = await readyReg.pushManager.getSubscription();

        if (isMounted) {
          setIsSubscribed(!!sub);
          if (Notification.permission === 'granted' && sub && currentUser) {
            // Re-sync subscription with server in background
            fetch('/api/push/subscribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                inviteCode,
                userId: currentUser.id,
                role: currentUser.role,
                subscription: sub,
                deviceName: isIOS ? 'آيفون (PWA)' : /Android/i.test(navigator.userAgent) ? 'أندرويد' : 'كمبيوتر/متصفح',
              }),
            }).catch(() => {});
          }
        }
      } catch (err) {
        console.warn('Error checking push subscription:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    checkSubscription();

    return () => {
      isMounted = false;
    };
  }, [isSupported, inviteCode, currentUser, isIOS]);

  // Subscribe to background push notifications
  const subscribe = useCallback(async (): Promise<{ success: boolean; message: string }> => {
    if (!isSupported) {
      if (isIOS && !isStandalone) {
        return {
          success: false,
          message: 'على هواتف آيفون، يتطلب نظام iOS أولاً تثبيت التطبيق بإضافته إلى الشاشة الرئيسية (Add to Home Screen) من زر المشاركة بسفاري.',
        };
      }
      return {
        success: false,
        message: 'متصفحك الحالي لا يدعم إشعارات الخلفية المستقلة (Push API).',
      };
    }

    if (!inviteCode || !currentUser) {
      return { success: false, message: 'يرجى تسجيل الدخول والانضمام إلى بيت أولاً.' };
    }

    setSubscribing(true);
    setStatusMessage(null);

    try {
      // 1. Request OS / browser notification permission
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== 'granted') {
        setSubscribing(false);
        return {
          success: false,
          message: 'لم يتم السماح بالإشعارات. يرجى تفعيلها من إعدادات المتصفح أو الجوال.',
        };
      }

      // 2. Ensure Service Worker is ready
      let reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      }
      const readyReg = await navigator.serviceWorker.ready;

      // 3. Fetch public VAPID key
      const keyRes = await fetch('/api/push/vapid-public-key');
      if (!keyRes.ok) {
        throw new Error('تعذر الحصول على مفتاح الإشعارات من الخادم');
      }
      const { publicKey } = await keyRes.json();

      // 4. Subscribe via PushManager
      const convertedKey = urlBase64ToUint8Array(publicKey);
      let sub = await readyReg.pushManager.getSubscription();

      if (!sub) {
        sub = await readyReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: convertedKey as unknown as BufferSource,
        });
      }

      // 5. Send subscription to server
      const deviceName = isIOS ? 'آيفون' : /Android/i.test(navigator.userAgent) ? 'أندرويد' : 'متصفح';
      const saveRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inviteCode,
          userId: currentUser.id,
          role: currentUser.role,
          subscription: sub,
          deviceName,
        }),
      });

      if (!saveRes.ok) {
        const errData = await saveRes.json().catch(() => ({}));
        throw new Error(errData.error || 'فشل حفظ الاشتراك على الخادم');
      }

      setIsSubscribed(true);
      setStatusMessage('تم تفعيل إشعارات الجوال بالخلفية بنجاح! ستصلك تنبيهات شريكك حتى والتطبيق مغلق 🎉');
      return {
        success: true,
        message: 'تم تفعيل إشعارات الجوال بالخلفية بنجاح! ستصلك تنبيهات شريكك حتى والتطبيق مغلق.',
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'حدث خطأ أثناء تفعيل الإشعارات';
      console.error('Push subscribe error:', err);
      return { success: false, message: errMsg };
    } finally {
      setSubscribing(false);
    }
  }, [isSupported, inviteCode, currentUser, isIOS, isStandalone]);

  // Unsubscribe
  const unsubscribe = useCallback(async (): Promise<boolean> => {
    try {
      setLoading(true);
      const readyReg = await navigator.serviceWorker.ready;
      const sub = await readyReg.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inviteCode,
            endpoint: sub.endpoint,
          }),
        }).catch(() => {});
        await sub.unsubscribe();
      }
      setIsSubscribed(false);
      setStatusMessage('تم إيقاف إشعارات الجوال بالخلفية.');
      return true;
    } catch (err) {
      console.error('Error unsubscribing:', err);
      return false;
    } finally {
      setLoading(false);
    }
  }, [inviteCode]);

  // Test push notification (send from server to this phone)
  const testPush = useCallback(async (): Promise<{ success: boolean; message: string }> => {
    if (!inviteCode) {
      return { success: false, message: 'البيت غير محدد' };
    }
    setTesting(true);
    try {
      const readyReg = await navigator.serviceWorker.ready;
      const sub = await readyReg.pushManager.getSubscription();

      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inviteCode,
          endpoint: sub?.endpoint,
          title: '🔔 تجربة إشعار الجوال حتى لو التطبيق مغلق!',
          body: 'يعمل نظام الإشعارات المستقلة بكفاءة. يمكنك قفل شاشتك وستصلك طلبات شريكك فوراً!',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر إرسال الإشعار');
      }

      return {
        success: true,
        message: 'تم إرسال الإشعار التجريبي! يمكنك قفل شاشة جوالك الآن وستلاحظ وصول التنبيه.',
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'فشل إرسال الإشعار التجريبي';
      return { success: false, message: errMsg };
    } finally {
      setTesting(false);
    }
  }, [inviteCode]);

  return {
    isSupported,
    permission,
    isSubscribed,
    loading,
    subscribing,
    testing,
    statusMessage,
    isIOS,
    isStandalone,
    subscribe,
    unsubscribe,
    testPush,
    setStatusMessage,
  };
}
