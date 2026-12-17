import React, { useState } from 'react';
import appLogo from '../assets/images/app_logo_icon_1790927507014.jpg';

interface AppLogoProps {
  className?: string;
  imgClassName?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showGlow?: boolean;
}

export const AppLogo: React.FC<AppLogoProps> = ({
  className = '',
  imgClassName = '',
  size = 'md',
  showGlow = true,
}) => {
  const [useFallback, setUseFallback] = useState(false);
  const [failed, setFailed] = useState(false);

  // Size mappings
  const sizeClasses = {
    sm: 'w-8 h-8 rounded-xl',
    md: 'w-9 h-9 sm:w-11 sm:h-11 rounded-2xl',
    lg: 'w-12 h-12 rounded-2xl',
    xl: 'w-14 h-14 rounded-2xl',
  }[size];

  const currentSrc = !useFallback ? appLogo : '/app-logo.png';

  const handleError = () => {
    if (!useFallback) {
      setUseFallback(true);
    } else {
      setFailed(true);
    }
  };

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center bg-gradient-to-tr from-[#60A5FA] via-[#3B82F6] to-[#8B5CF6] p-0.5 overflow-hidden ${
        showGlow ? 'shadow-[0_0_20px_rgba(96,165,250,0.45)]' : ''
      } ${sizeClasses} ${className}`}
    >
      <div className="w-full h-full rounded-[inherit] bg-[#181D43] overflow-hidden flex items-center justify-center p-0.5">
        {!failed ? (
          <img
            src={currentSrc}
            onError={handleError}
            alt="شعار طلبات البيت"
            className={`w-full h-full object-cover rounded-[inherit] ${imgClassName}`}
            loading="eager"
            decoding="async"
          />
        ) : (
          /* High-fidelity Vector Fallback matching App Colors */
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="w-3/4 h-3/4 text-[#38BDF8]"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
        )}
      </div>
    </div>
  );
};
