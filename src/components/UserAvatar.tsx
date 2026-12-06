import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isGroup?: boolean;
  isOnline?: boolean;
  showPresence?: boolean;
  darkMode?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'h-6 w-6',
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
  xl: 'h-16 w-16',
};

const DOT_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'h-2 w-2 border',
  sm: 'h-2.5 w-2.5 border-[1.5px]',
  md: 'h-2.5 w-2.5 border-2',
  lg: 'h-3 w-3 border-2',
  xl: 'h-3.5 w-3.5 border-2',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  name,
  size = 'md',
  isGroup = false,
  isOnline = false,
  showPresence = false,
  darkMode = false,
  onClick,
  title,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const sizeCls = SIZE_CLASSES[size];
  const dotCls = DOT_CLASSES[size];
  const hasPhoto = Boolean(src && src.trim() && !imgError);

  const inner = (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden select-none ${sizeCls} ${
        hasPhoto
          ? darkMode
            ? 'bg-[#1D2430]'
            : 'bg-stone-200'
          : darkMode
          ? 'bg-[#26323F] text-stone-300'
          : 'bg-[#DFE5E7] text-[#6B7C85]'
      } ${className}`}
    >
      {hasPhoto ? (
        <img
          src={src!}
          alt={name || 'Profile'}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : isGroup ? (
        <Users className="h-[52%] w-[52%] opacity-85" strokeWidth={2} />
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className="h-[78%] w-[78%] translate-y-[10%]"
        >
          <path d="M12 12c2.761 0 5-2.239 5-5s-2.239-5-5-5-5 2.239-5 5 2.239 5 5 5zm0 2c-4.418 0-8 2.239-8 5v2h16v-2c0-2.761-3.582-5-8-5z" />
        </svg>
      )}
    </span>
  );

  const content = (
    <span className="relative inline-flex shrink-0">
      {inner}
      {showPresence && (
        <span
          title={isOnline ? 'Online' : 'Offline'}
          className={`absolute bottom-0 right-0 rounded-full ${dotCls} ${
            darkMode ? 'border-[#12151C]' : 'border-white'
          } ${isOnline ? 'bg-emerald-500' : 'bg-stone-400'}`}
        />
      )}
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick(e);
        }}
        title={title || (name ? `View ${name} profile` : 'View profile')}
        className="inline-flex shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-emerald-500/50 cursor-pointer hover:opacity-90 transition-opacity"
      >
        {content}
      </button>
    );
  }

  return content;
};
