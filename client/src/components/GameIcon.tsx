interface GameIconProps {
  name: string;
  size?: number;
  className?: string;
  white?: boolean;
  dark?: boolean;
  alt?: string;
}

const GEM_ICONS = new Set([
  'ruby',
  'sapphire',
  'emerald',
  'diamond',
  'onyx',
  'pearl',
  'gold',
  'gold_coin',
]);

export function GameIcon({
  name,
  size = 18,
  className = '',
  white = false,
  dark = false,
  alt = '',
}: GameIconProps) {
  const src = GEM_ICONS.has(name) ? `/assets/gems/${name}.webp` : `/assets/ui/${name}.webp`;
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      className={`icon-img ${white ? 'icon-tinted-white' : ''} ${dark ? 'icon-tinted-dark' : ''} ${className}`.trim()}
      draggable={false}
    />
  );
}
