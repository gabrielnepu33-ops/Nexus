import { useEffect, useRef } from 'react';
import type { NodeType } from '../types/nexus';
import {
  drawNodeSkinBody,
  drawNodeSkinOverlay,
  drawScoreText,
  getScoreFontOption,
  type ScoreFontId,
} from '../engine/nodeSkins';

export interface SkinPreviewCanvasProps {
  nodeType: NodeType;
  skinId: string;
  size: number;
  radius: number;
  score: number | null;
  scoreFontId: ScoreFontId;
  masteryColor: string;
  panelColor: string;
  bgColor: string;
  fontLoadedTick?: number;
  customImageUrl?: string | null;
}

export function SkinPreviewCanvas({
  nodeType,
  skinId,
  size,
  radius,
  score,
  scoreFontId,
  masteryColor,
  panelColor,
  bgColor,
  fontLoadedTick = 0,
  customImageUrl = null,
}: SkinPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const opts = {
      x: cx,
      y: cy,
      r: radius,
      nodeType,
      skinId,
      masteryColor,
      panelColor,
      bgColor,
      customImageUrl,
    };

    drawNodeSkinBody(ctx, opts);

    const isRealisticSkin = skinId !== 'classic';
    const isLargeBody = nodeType === 'system' || nodeType === 'black_hole';
    const ringR = isRealisticSkin
      ? radius + (nodeType === 'black_hole' ? 2.4 : isLargeBody ? 1.8 : 1.3)
      : radius;

    // Aro de domínio demonstrativo
    ctx.strokeStyle = masteryColor;
    ctx.globalAlpha = isRealisticSkin ? 0.34 : 0.55;
    ctx.lineWidth = isLargeBody ? 1.4 : 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (score !== null && score > 0) {
      const endAngle = -Math.PI / 2 + (Math.PI * 2 * Math.max(4, score)) / 100;
      ctx.strokeStyle = masteryColor;
      ctx.lineWidth = isLargeBody ? 2.6 : 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, -Math.PI / 2, endAngle);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }

    drawNodeSkinOverlay(ctx, opts);

    if (nodeType !== 'star' && score !== null) {
      const baseFont = isLargeBody
        ? 11.5
        : nodeType === 'planet' || nodeType === 'neutron_star'
          ? 10
          : 9.5;
      drawScoreText(
        ctx,
        `${score}%`,
        cx,
        cy,
        baseFont,
        getScoreFontOption(scoreFontId),
        radius * 1.68
      );
    }
  }, [nodeType, skinId, size, radius, score, scoreFontId, masteryColor, panelColor, bgColor, fontLoadedTick]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}
