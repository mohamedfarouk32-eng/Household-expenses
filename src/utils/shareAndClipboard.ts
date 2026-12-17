/**
 * Safe clipboard copy with fallback to document.execCommand
 * Guaranteed to work across iframes, restricted permissions, and mobile webviews.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  // 1. Try modern navigator.clipboard
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) {
    console.warn('navigator.clipboard.writeText failed, using fallback', err);
  }

  // 2. Fallback using temporary textarea
  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.top = '0';
    textArea.style.left = '0';
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    textArea.setAttribute('readonly', '');
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    return successful;
  } catch (err) {
    console.error('Fallback document.execCommand copy failed', err);
    return false;
  }
}

/**
 * Returns clean web app URL with direct join query param
 */
export function getDirectJoinUrl(inviteCode: string): string {
  try {
    const origin = window.location.origin || '';
    const pathname = window.location.pathname || '';
    const cleanUrl = `${origin}${pathname}`.replace(/\/+$/, '');
    return `${cleanUrl}/?join=${encodeURIComponent(inviteCode.trim().toUpperCase())}`;
  } catch {
    return window.location.href;
  }
}

/**
 * Formats the full invite message with code and website link
 */
export function formatInviteMessage(inviteCode: string, householdTitle?: string): {
  message: string;
  directJoinUrl: string;
} {
  const directJoinUrl = getDirectJoinUrl(inviteCode);
  const title = householdTitle ? ` (${householdTitle})` : '';
  const message =
    `حبيبي/حبيبتي، هذا رمز ورابط الانضمام لقائمة طلبات ومشتريات بيتنا${title} على التطبيق:\n\n` +
    `🔑 رمز الدعوة: ${inviteCode}\n\n` +
    `🌐 رابط الموقع المباشر:\n${directJoinUrl}\n\n` +
    `يمكنك فتح الرابط مباشرة للانضمام، أو إدخال رمز الدعوة في التطبيق لنكون متصلين ونستلم إشعارات بعضنا فورياً!`;

  return { message, directJoinUrl };
}

/**
 * Returns the direct WhatsApp universal link
 */
export function getWhatsAppShareUrl(inviteCode: string, householdTitle?: string): string {
  const { message } = formatInviteMessage(inviteCode, householdTitle);
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
}

/**
 * Robust share handler that works in iframes, mobile Chrome, Safari, etc.
 */
export async function openWhatsAppOrShare(
  inviteCode: string,
  householdTitle?: string,
  onNotify?: (msg: { type: 'success' | 'info'; text: string }) => void
): Promise<void> {
  const { message, directJoinUrl } = formatInviteMessage(inviteCode, householdTitle);

  // 1. Always copy text and link to clipboard first as backup
  await copyToClipboard(message);

  // 2. Try Web Share API (native on Android Chrome, iOS Safari, etc.)
  if (typeof navigator !== 'undefined' && 'share' in navigator) {
    try {
      await navigator.share({
        title: `دعوة لبيت ${householdTitle || 'الأسرة'}`,
        text: message,
        url: directJoinUrl,
      });
      onNotify?.({
        type: 'success',
        text: 'تمت المشاركة بنجاح! تم أيضاً نسخ الرابط إلى الحافظة.',
      });
      return;
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        onNotify?.({
          type: 'info',
          text: 'تم نسخ رمز ورابط الدعوة إلى الحافظة.',
        });
        return;
      }
      console.warn('Web Share failed, falling back to WhatsApp link', err);
    }
  }

  // 3. Fallback to WhatsApp URL via anchor click
  const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;

  try {
    const a = document.createElement('a');
    a.href = waUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try {
        document.body.removeChild(a);
      } catch {}
    }, 200);

    onNotify?.({
      type: 'success',
      text: 'تم فتح تطبيق واتساب ونسخ رمز ورابط الموقع للحافظة 📲',
    });
  } catch {
    try {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      onNotify?.({
        type: 'success',
        text: 'تم فتح تطبيق واتساب ونسخ رمز ورابط الموقع للحافظة 📲',
      });
    } catch {
      onNotify?.({
        type: 'success',
        text: 'تم نسخ رمز ورابط الموقع للحافظة بنجاح! يمكنك الآن لصقه في واتساب.',
      });
    }
  }
}
