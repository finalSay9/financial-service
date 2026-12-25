import { useState } from 'react';

/** A profile picture when there is one, otherwise the person's initials. */
export default function Avatar({ name, url, size = 44 }: { name: string; url?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false); // a dead image link falls back to initials instead of a broken icon
  const box = { width: size, height: size };

  if (url && !broken) {
    return <img src={url} alt="" onError={() => setBroken(true)} style={box} className="shrink-0 rounded-full object-cover ring-2 ring-white" />;
  }
  const initials = name.split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span aria-hidden style={{ ...box, fontSize: size * 0.38 }}
      className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-600 to-brand-800 font-display font-bold text-white ring-2 ring-white">
      {initials || '?'}
    </span>
  );
}
