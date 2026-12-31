import type { GemType } from '@royal-gem/shared';
import { GEM_META } from '../constants';

interface GemTokenProps {
  gem: GemType;
  size?: number;
  showWishlistDot?: boolean;
}

export function GemToken({ gem, size, showWishlistDot = false }: GemTokenProps) {
  const meta = GEM_META[gem];
  return (
    <div
      className="gem-token-inner"
      style={size ? { width: size, height: size, maxWidth: '88%', maxHeight: '88%' } : undefined}
    >
      <span
        className="gem-token-halo"
        style={{
          boxShadow: `0 0 10px ${meta.color}77, inset 0 0 0 1.5px ${meta.color}bb`,
        }}
        aria-hidden="true"
      />
      <img src={meta.img} alt={meta.label} className="gem-token-base" draggable={false} />
      <span className="gem-shape-wrap" aria-hidden="true">
        <img
          src={`/assets/ui/${meta.shapeIcon}.webp`}
          alt=""
          className="gem-shape-badge"
          draggable={false}
        />
      </span>
      {showWishlistDot && <span className="gem-wish-dot" aria-label="Cần cho mục tiêu" />}
    </div>
  );
}
