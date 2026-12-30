import { useEffect, useRef } from 'react';
import { drawKitPart } from '../kit/render';
import type { Kit, KitPart } from '../kit/types';

interface KitCanvasProps {
  kit: Kit;
  part: KitPart;
  size?: number;
  className?: string;
}

export function KitCanvas({ kit, part, size = 256, className }: KitCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawKitPart(ctx, part, kit, size);
  }, [kit, part, size]);

  return (
    <canvas
      ref={ref}
      className={className ? `kit-canvas ${className}` : 'kit-canvas'}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${kit.team || kit.name} ${part} preview`}
    />
  );
}
