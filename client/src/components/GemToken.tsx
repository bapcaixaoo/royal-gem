import type { GemType } from '@royal-gem/shared';
import { GEM_META } from '../constants';

interface GemTokenProps {
  gem: GemType;
  size?: number;
  showWishlistDot?: boolean;
}

export function GemToken({ gem, size = 40, showWishlistDot = false }: GemTokenProps) {
  const meta = GEM_META[gem];
  return (
    <div
      className="gem-token-inner"
      style={size ? { width: size, height: size, maxWidth: '88%', maxHeight: '88%' } : undefined}
    >
      <img src={meta.img} alt={meta.label} className="gem-token-base" draggable={false} />
      <img
        src={`/assets/ui/${meta.shapeIcon}.webp`}
        alt=""
        className="gem-shape-badge"
        draggable={false}
      />
      {showWishlistDot && <span className="gem-wish-dot" aria-label="Cần cho mục tiêu" />}
    </div>
  );
}
