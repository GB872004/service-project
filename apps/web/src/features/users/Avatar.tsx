import { useState } from 'react';

const PALETTES = [
  { bg: '#dbeafe', fg: '#1d4ed8' }, // Royal Blue
  { bg: '#d1fae5', fg: '#047857' }, // Emerald
  { bg: '#ede9fe', fg: '#6d28d9' }, // Violet
  { bg: '#fef3c7', fg: '#b45309' }, // Warm Amber
  { bg: '#e0f2fe', fg: '#0369a1' }, // Sky
  { bg: '#ffe4e6', fg: '#be123c' }, // Rose
];

function hashName(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  return h % PALETTES.length;
}

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return '?';
  if (/[\u0600-\u06FF]/.test(clean)) {
    return clean[0];
  }
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({
  name,
  avatarUrl,
  size = 'lg',
}: {
  name: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [broken, setBroken] = useState(false);
  const sizeClass = size === 'sm' ? 'avatar-sm' : size === 'md' ? 'avatar-md' : '';
  const palette = PALETTES[hashName(name || 'User')];

  if (avatarUrl && !broken) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`avatar ${sizeClass}`.trim()}
        onError={() => setBroken(true)}
      />
    );
  }

  return (
    <span
      className={`avatar-initials ${sizeClass}`.trim()}
      style={{ background: palette.bg, color: palette.fg }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
