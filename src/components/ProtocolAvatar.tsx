import { useState } from 'react';

interface ProtocolAvatarProps {
  src: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

export function ProtocolAvatar({ src, name, size = 'sm' }: ProtocolAvatarProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'lg'
      ? 'w-10 h-10 text-sm rounded-lg'
      : size === 'md'
        ? 'w-7 h-7 text-xs rounded-md'
        : 'w-6 h-6 text-[10px] rounded-md';

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  if (!src || failed) {
    return (
      <div
        className={`${dims} shrink-0 flex items-center justify-center bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-display font-semibold border border-slate-300 dark:border-slate-700 select-none`}
        aria-hidden="true"
      >
        {initials || '?'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} icon`}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${dims} shrink-0 object-cover bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-800`}
    />
  );
}
