import { useEffect, useRef } from 'react';
import { vfxEngine } from './Vfx2DEngine';

export function VfxCanvas() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    vfxEngine.attach(canvas);

    const onResize = () => vfxEngine.resize();
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      vfxEngine.detach();
    };
  }, []);

  return <canvas ref={ref} className="vfx-canvas" aria-hidden="true" />;
}
