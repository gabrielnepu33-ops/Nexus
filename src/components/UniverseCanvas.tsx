import { useEffect, useRef } from 'react';
import type {
  CameraState,
  Galaxy,
  KnowledgeConnection,
  KnowledgeNode,
  MasteryStatus,
  NodeMastery,
} from '../types/nexus';
import {
  computeGalaxyRegion,
  getNodeRadius,
  hitTestNode,
  screenToWorld,
} from '../engine/universeLayout';
import type { GalaxyMasterySummary } from '../engine/mastery';
import {
  DEFAULT_APPEARANCE,
  deriveThemePalette,
  resolveEffectiveBackgroundUrl,
  type AppearanceSettings,
} from '../engine/appearance';
import {
  drawNodeSkinBody,
  drawNodeSkinOverlay,
  drawScoreText,
  getScoreFontOption,
  resolveNodeSkinId,
} from '../engine/nodeSkins';
import {
  computeHiddenDirectChildCounts,
  getActiveZoomLayer,
  getNodeZoomVisibility,
  getZoomOutRadiusMultiplier,
  MAX_UNIVERSE_ZOOM,
  MIN_UNIVERSE_ZOOM,
  type NodeZoomVisibility,
} from '../engine/semanticZoom';

export interface UniverseCanvasProps {
  galaxies: Galaxy[];
  nodes: KnowledgeNode[];
  connections: KnowledgeConnection[];
  masteries: Record<string, NodeMastery>;
  galaxySummaries: Record<string, GalaxyMasterySummary>;
  selectedNodeId: string | null;
  focusedGalaxyId: string | null;
  statusFilter: MasteryStatus | 'all';
  connectMode: boolean;
  connectSourceId: string | null;
  appearance?: AppearanceSettings;
  targetCamera: { camera: CameraState; seq: number } | null;
  onSelectNode: (nodeId: string | null) => void;
  onMoveNode: (nodeId: string, x: number, y: number) => void;
  onConnectNodes: (sourceId: string, targetId: string) => void;
  onDoubleClickEmpty: (worldX: number, worldY: number) => void;
  onFocusGalaxy: (galaxyId: string | null) => void;
  onCameraChange?: (camera: CameraState) => void;
  onZoomReadout?: (zoom: number) => void;
}

interface BgStar {
  x: number;
  y: number;
  r: number;
  alpha: number;
  layer: number; // 0.08, 0.16, 0.25 parallax
}

function generateStars(count: number): BgStar[] {
  const stars: BgStar[] = [];
  let seed = 42197;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const depth = rand();
    const layer = depth < 0.55 ? 0.07 : depth < 0.85 ? 0.14 : 0.22;
    stars.push({
      x: (rand() - 0.5) * 4200,
      y: (rand() - 0.5) * 3200,
      r: depth < 0.7 ? 0.7 : depth < 0.94 ? 1.15 : 1.7,
      alpha: 0.16 + rand() * 0.42,
      layer,
    });
  }
  return stars;
}

const STATIC_STARS = generateStars(400);

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function UniverseCanvas(props: UniverseCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Refs para evitar recriar o loop de renderização a cada update de React
  const dataRef = useRef(props);
  dataRef.current = props;

  const cameraRef = useRef<CameraState>({ x: 0, y: 70, zoom: 0.82 });
  const targetCameraRef = useRef<CameraState | null>(null);
  const lastSeqRef = useRef<number>(-1);
  const hoveredNodeIdRef = useRef<string | null>(null);
  const pointerWorldRef = useRef<{ x: number; y: number } | null>(null);
  const sizeRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 1200,
    height: 760,
    dpr: 1,
  });

  // Controle de arraste / pan / pinch
  const dragRef = useRef<{
    mode: 'none' | 'pan' | 'node';
    nodeId: string | null;
    startScreenX: number;
    startScreenY: number;
    startCamX: number;
    startCamY: number;
    startNodeX: number;
    startNodeY: number;
    moved: boolean;
  }>({
    mode: 'none',
    nodeId: null,
    startScreenX: 0,
    startScreenY: 0,
    startCamX: 0,
    startCamY: 0,
    startNodeX: 0,
    startNodeY: 0,
    moved: false,
  });

  // Armazena posições temporárias enquanto o usuário arrasta um nó
  const tempNodePosRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);

  // Requisitar redraw sem rodar em loop ocioso pesado
  const needsDrawRef = useRef(true);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const bgImageLoadedUrlRef = useRef<string | null>(null);
  const requestDrawRef = useRef<() => void>(() => {
    needsDrawRef.current = true;
  });

  const effectiveBgUrl = resolveEffectiveBackgroundUrl(props.appearance ?? DEFAULT_APPEARANCE);

  useEffect(() => {
    if (!effectiveBgUrl) {
      bgImageRef.current = null;
      bgImageLoadedUrlRef.current = null;
      requestDrawRef.current();
      return;
    }
    if (bgImageLoadedUrlRef.current === effectiveBgUrl && bgImageRef.current) {
      requestDrawRef.current();
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      bgImageRef.current = img;
      bgImageLoadedUrlRef.current = effectiveBgUrl;
      requestDrawRef.current();
    };
    img.onerror = () => {
      if (cancelled) return;
      bgImageRef.current = null;
      bgImageLoadedUrlRef.current = null;
      requestDrawRef.current();
    };
    img.src = effectiveBgUrl;
    return () => {
      cancelled = true;
    };
  }, [effectiveBgUrl]);

  const activeScoreFontId = props.appearance?.scoreFont ?? DEFAULT_APPEARANCE.scoreFont;
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    const fontOpt = getScoreFontOption(activeScoreFontId);
    let cancelled = false;
    void document.fonts
      .load(`${fontOpt.weight} 16px "${fontOpt.canvasFamily}"`)
      .then(() => {
        if (!cancelled) requestDrawRef.current();
      })
      .catch(() => {
        // Fallback silencioso quando offline
      });
    return () => {
      cancelled = true;
    };
  }, [activeScoreFontId]);

  useEffect(() => {
    if (props.targetCamera && props.targetCamera.seq !== lastSeqRef.current) {
      lastSeqRef.current = props.targetCamera.seq;
      targetCameraRef.current = { ...props.targetCamera.camera };
      requestDrawRef.current();
    }
  }, [props.targetCamera]);

  useEffect(() => {
    requestDrawRef.current();
  }, [
    props.galaxies,
    props.nodes,
    props.connections,
    props.masteries,
    props.galaxySummaries,
    props.selectedNodeId,
    props.focusedGalaxyId,
    props.statusFilter,
    props.connectMode,
    props.connectSourceId,
    props.appearance,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(300, Math.floor(rect.width));
      const height = Math.max(300, Math.floor(rect.height));
      sizeRef.current = { width, height, dpr };
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      needsDrawRef.current = true;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastReportedZoom = cameraRef.current.zoom;
    let zoomReportTimer = 0;

    const renderFrame = (time: number) => {
      rafId = window.requestAnimationFrame(renderFrame);

      // Easing suave da câmera
      const target = targetCameraRef.current;
      if (target) {
        const ease = prefersReducedMotion ? 1 : 0.16;
        const cam = cameraRef.current;
        cam.x += (target.x - cam.x) * ease;
        cam.y += (target.y - cam.y) * ease;
        cam.zoom += (target.zoom - cam.zoom) * ease;

        if (
          Math.abs(target.x - cam.x) < 0.4 &&
          Math.abs(target.y - cam.y) < 0.4 &&
          Math.abs(target.zoom - cam.zoom) < 0.002
        ) {
          cam.x = target.x;
          cam.y = target.y;
          cam.zoom = target.zoom;
          targetCameraRef.current = null;
          lastReportedZoom = cam.zoom;
          dataRef.current.onZoomReadout?.(cam.zoom);
          dataRef.current.onCameraChange?.({ ...cam });
        }
        needsDrawRef.current = true;
      }

      if (Math.abs(cameraRef.current.zoom - lastReportedZoom) > 0.008 && time - zoomReportTimer > 90) {
        lastReportedZoom = cameraRef.current.zoom;
        zoomReportTimer = time;
        dataRef.current.onZoomReadout?.(lastReportedZoom);
      }

      if (!needsDrawRef.current) return;
      needsDrawRef.current = false;

      const { width, height, dpr } = sizeRef.current;
      const cam = cameraRef.current;
      const {
        galaxies,
        nodes,
        connections,
        masteries,
        galaxySummaries,
        selectedNodeId,
        focusedGalaxyId,
        statusFilter,
        connectMode,
        connectSourceId,
        appearance = DEFAULT_APPEARANCE,
      } = dataRef.current;

      const palette = deriveThemePalette(appearance);
      const tempDrag = tempNodePosRef.current;
      const nodeMap = new Map<string, KnowledgeNode>();
      const effectiveNodes = nodes.map((n) => {
        const eff = tempDrag && tempDrag.id === n.id ? { ...n, positionX: tempDrag.x, positionY: tempDrag.y } : n;
        nodeMap.set(eff.id, eff);
        return eff;
      });

      const hoveredId = hoveredNodeIdRef.current;
      const focusNodeId = selectedNodeId || hoveredId;
      const semanticZoom = appearance.semanticZoom ?? true;

      const alwaysVisibleIds = new Set<string>();
      if (selectedNodeId) alwaysVisibleIds.add(selectedNodeId);
      if (connectSourceId) alwaysVisibleIds.add(connectSourceId);

      const nodeVisMap = new Map<string, NodeZoomVisibility>();
      let visibleNodeCount = 0;
      for (const node of effectiveNodes) {
        const vis = getNodeZoomVisibility(
          node.nodeType,
          cam.zoom,
          semanticZoom,
          alwaysVisibleIds.has(node.id)
        );
        nodeVisMap.set(node.id, vis);
        if (vis.interactive) visibleNodeCount += 1;
      }

      const hiddenChildCounts = computeHiddenDirectChildCounts(
        effectiveNodes,
        cam.zoom,
        semanticZoom,
        alwaysVisibleIds
      );

      if (containerRef.current) {
        containerRef.current.dataset.visibleCount = String(visibleNodeCount);
        containerRef.current.dataset.zoomLayer = semanticZoom ? getActiveZoomLayer(cam.zoom) : 'all';
        containerRef.current.dataset.zoomPct = String(Math.round(cam.zoom * 100));
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1) Fundo espacial profundo baseado no tema escolhido
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.42,
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85
      );
      bgGrad.addColorStop(0, palette.bgCenter);
      bgGrad.addColorStop(0.55, palette.bgMid);
      bgGrad.addColorStop(1, palette.bgEdge);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 1b) Imagem de plano de fundo personalizada ou integrada
      const bgImg = bgImageRef.current;
      if (bgImg && bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0 && appearance.bgImageOpacity > 0) {
        ctx.save();
        ctx.globalAlpha = appearance.bgImageOpacity;
        if (appearance.bgImageBlur > 0 && 'filter' in ctx) {
          ctx.filter = `blur(${appearance.bgImageBlur}px)`;
        }
        const imgAspect = bgImg.naturalWidth / bgImg.naturalHeight;
        const viewAspect = width / height;
        let drawW = width;
        let drawH = height;
        if (appearance.bgImageFit === 'contain') {
          if (imgAspect > viewAspect) {
            drawW = width;
            drawH = width / imgAspect;
          } else {
            drawH = height;
            drawW = height * imgAspect;
          }
        } else {
          if (imgAspect > viewAspect) {
            drawH = height;
            drawW = height * imgAspect;
          } else {
            drawW = width;
            drawH = width / imgAspect;
          }
        }
        const blurPad = appearance.bgImageBlur > 0 ? appearance.bgImageBlur * 2.5 : 0;
        const dx = (width - drawW) / 2 - blurPad;
        const dy = (height - drawH) / 2 - blurPad;
        ctx.drawImage(bgImg, dx, dy, drawW + blurPad * 2, drawH + blurPad * 2);
        if ('filter' in ctx) ctx.filter = 'none';
        ctx.restore();

        if (appearance.bgOverlayOpacity > 0) {
          ctx.fillStyle = hexToRgba(palette.bg, appearance.bgOverlayOpacity);
          ctx.fillRect(0, 0, width, height);
        }
      }

      // 2) Campo de estrelas com parallax sutil
      if (appearance.showStars) {
        const starCount = Math.min(STATIC_STARS.length, Math.max(0, appearance.starDensity));
        for (let i = 0; i < starCount; i++) {
          const star = STATIC_STARS[i];
          const sx = (star.x - cam.x * star.layer) * (0.7 + cam.zoom * 0.3) + width / 2;
          const sy = (star.y - cam.y * star.layer) * (0.7 + cam.zoom * 0.3) + height / 2;
          if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
          ctx.fillStyle = `rgba(218, 232, 255, ${star.alpha})`;
          ctx.beginPath();
          ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Transformação para o espaço do mundo
      ctx.translate(width / 2, height / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // 3) Regiões e nebulosas sutis por galáxia
      const regions = galaxies.map((g) => ({
        galaxy: g,
        region: computeGalaxyRegion(g, effectiveNodes),
      }));

      for (const { galaxy, region } of regions) {
        const dimmed = focusedGalaxyId !== null && focusedGalaxyId !== galaxy.id;
        const alphaScale = dimmed ? 0.25 : 1;

        if (appearance.showNebulae) {
          const nebula = ctx.createRadialGradient(
            region.centerX,
            region.centerY,
            region.radius * 0.12,
            region.centerX,
            region.centerY,
            region.radius * 1.15
          );
          nebula.addColorStop(0, hexToRgba(galaxy.color, 0.095 * alphaScale));
          nebula.addColorStop(0.55, hexToRgba(galaxy.color, 0.032 * alphaScale));
          nebula.addColorStop(1, hexToRgba(palette.bg, 0));
          ctx.fillStyle = nebula;
          ctx.beginPath();
          ctx.arc(region.centerX, region.centerY, region.radius * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }

        if (appearance.showOrbits) {
          // Anel orbital delicado da galáxia
          ctx.strokeStyle = hexToRgba(galaxy.color, 0.16 * alphaScale);
          ctx.lineWidth = Math.max(0.8, 1.2 / cam.zoom);
          ctx.setLineDash([6 / cam.zoom, 10 / cam.zoom]);
          ctx.beginPath();
          ctx.arc(region.centerX, region.centerY, region.radius * 0.96, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // 4) Linhas hierárquicas (sistema -> planeta -> lua)
      const connMult = appearance.connectionOpacity;
      for (const node of effectiveNodes) {
        if (!node.parentId) continue;
        const parent = nodeMap.get(node.parentId);
        if (!parent) continue;

        const childVis = nodeVisMap.get(node.id)?.opacity ?? 1;
        const parentVis = nodeVisMap.get(parent.id)?.opacity ?? 1;
        const lineVis = Math.min(childVis, parentVis);
        if (lineVis <= 0.01) continue;

        const galaxy = galaxies.find((g) => g.id === node.galaxyId);
        const isHighlighted =
          focusNodeId === node.id || focusNodeId === parent.id;
        const dimmed =
          (focusedGalaxyId !== null && node.galaxyId !== focusedGalaxyId) ||
          (statusFilter !== 'all' &&
            masteries[node.id]?.status !== statusFilter &&
            masteries[parent.id]?.status !== statusFilter);

        ctx.strokeStyle = isHighlighted
          ? hexToRgba(galaxy?.color ?? palette.accent, Math.min(1, 0.78 * connMult * lineVis))
          : hexToRgba(galaxy?.color ?? '#94A3B8', (dimmed ? 0.08 : 0.3) * connMult * lineVis);
        ctx.lineWidth = isHighlighted ? Math.max(1.5, 2.2 / cam.zoom) : Math.max(0.9, 1.2 / cam.zoom);
        ctx.beginPath();
        ctx.moveTo(parent.positionX, parent.positionY);
        ctx.lineTo(node.positionX, node.positionY);
        ctx.stroke();
      }

      // 5) Anéis orbitais sutis em torno de sistemas solares quando aproximado
      if (appearance.showOrbits && cam.zoom >= 0.45) {
        for (const node of effectiveNodes) {
          if (node.nodeType !== 'system') continue;
          const dimmed = focusedGalaxyId !== null && node.galaxyId !== focusedGalaxyId;
          ctx.strokeStyle = dimmed ? 'rgba(148,163,184,0.03)' : 'rgba(148,163,184,0.09)';
          ctx.lineWidth = 1 / cam.zoom;
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, 195, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 6) Conexões transversais (constelações entre áreas)
      for (const conn of connections) {
        const src = nodeMap.get(conn.sourceNodeId);
        const tgt = nodeMap.get(conn.targetNodeId);
        if (!src || !tgt) continue;

        const srcVis = nodeVisMap.get(src.id)?.opacity ?? 1;
        const tgtVis = nodeVisMap.get(tgt.id)?.opacity ?? 1;
        const connVis = Math.min(srcVis, tgtVis);
        if (connVis <= 0.01) continue;

        const isHighlighted = focusNodeId === src.id || focusNodeId === tgt.id;
        const crossGalaxy = src.galaxyId !== tgt.galaxyId;

        const dx = tgt.positionX - src.positionX;
        const dy = tgt.positionY - src.positionY;
        const dist = Math.hypot(dx, dy) || 1;
        const curveOffset = crossGalaxy ? Math.min(75, dist * 0.14) : Math.min(36, dist * 0.12);
        const mx = (src.positionX + tgt.positionX) / 2 - (dy / dist) * curveOffset;
        const my = (src.positionY + tgt.positionY) / 2 + (dx / dist) * curveOffset;

        const dimmed =
          focusedGalaxyId !== null &&
          src.galaxyId !== focusedGalaxyId &&
          tgt.galaxyId !== focusedGalaxyId &&
          !isHighlighted;

        ctx.strokeStyle = isHighlighted
          ? hexToRgba(palette.accent, Math.min(1, 0.9 * connMult * connVis))
          : crossGalaxy
            ? `rgba(148, 163, 184, ${(dimmed ? 0.08 : 0.3) * connMult * connVis})`
            : `rgba(148, 163, 184, ${(dimmed ? 0.06 : 0.22) * connMult * connVis})`;
        ctx.lineWidth = isHighlighted ? Math.max(1.5, 2.2 / cam.zoom) : Math.max(0.85, 1.1 / cam.zoom);
        ctx.setLineDash(crossGalaxy ? [5 / cam.zoom, 6 / cam.zoom] : [2 / cam.zoom, 4 / cam.zoom]);
        ctx.beginPath();
        ctx.moveTo(src.positionX, src.positionY);
        ctx.quadraticCurveTo(mx, my, tgt.positionX, tgt.positionY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Rótulo da conexão quando em destaque
        if (conn.label && isHighlighted && connVis >= 0.4 && cam.zoom >= 0.32) {
          const lx = 0.25 * src.positionX + 0.5 * mx + 0.25 * tgt.positionX;
          const ly = 0.25 * src.positionY + 0.5 * my + 0.25 * tgt.positionY;
          const fontSize = Math.max(10, Math.min(12, 11 / cam.zoom));
          ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
          const textW = ctx.measureText(conn.label).width;
          ctx.fillStyle = hexToRgba(palette.bg, 0.88 * connVis);
          ctx.fillRect(lx - textW / 2 - 5, ly - fontSize * 0.75, textW + 10, fontSize * 1.4);
          ctx.fillStyle = hexToRgba(palette.accentSoft, connVis);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(conn.label, lx, ly - 0.5);
        }
      }

      // Preview de nova conexão em andamento
      if (connectMode && connectSourceId && pointerWorldRef.current) {
        const src = nodeMap.get(connectSourceId);
        if (src) {
          ctx.strokeStyle = hexToRgba(palette.accent, 0.9);
          ctx.lineWidth = 2 / cam.zoom;
          ctx.setLineDash([6 / cam.zoom, 5 / cam.zoom]);
          ctx.beginPath();
          ctx.moveTo(src.positionX, src.positionY);
          ctx.lineTo(pointerWorldRef.current.x, pointerWorldRef.current.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // 7) Nós de conhecimento (círculos, arcos de domínio, alertas e rótulos)
      for (const node of effectiveNodes) {
        const vis = nodeVisMap.get(node.id) ?? { visible: true, opacity: 1, scale: 1, interactive: true };
        if (!vis.visible || vis.opacity <= 0.01) continue;

        const m = masteries[node.id];
        const color = m?.color ?? '#64748B';
        const score = m?.score ?? null;
        const status = m?.status ?? 'unstudied';
        const zoomMult = getZoomOutRadiusMultiplier(node.nodeType, cam.zoom);
        const baseR = getNodeRadius(node.nodeType) * zoomMult * vis.scale;

        const isSelected = selectedNodeId === node.id;
        const isHovered = hoveredId === node.id;
        const isConnectSrc = connectMode && connectSourceId === node.id;
        const matchesFilter = statusFilter === 'all' || status === statusFilter;
        const inFocusGalaxy = focusedGalaxyId === null || node.galaxyId === focusedGalaxyId;
        const dimmed = (!matchesFilter || !inFocusGalaxy) && !isSelected && !isHovered && !isConnectSrc;

        const alpha = (dimmed ? 0.2 : 1) * vis.opacity;

        // Halo suave proporcional ao domínio
        const haloRadius = baseR * (isSelected || isHovered ? 2.45 : 1.9);
        const halo = ctx.createRadialGradient(
          node.positionX,
          node.positionY,
          baseR * 0.4,
          node.positionX,
          node.positionY,
          haloRadius
        );
        halo.addColorStop(0, hexToRgba(color, (isSelected ? 0.34 : 0.2) * alpha));
        halo.addColorStop(1, hexToRgba(palette.bg, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(node.positionX, node.positionY, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        // Anel externo de seleção
        if (isSelected || isConnectSrc) {
          ctx.strokeStyle = isConnectSrc ? palette.accent : '#E6EDF7';
          ctx.lineWidth = Math.max(1.5, 2.2 / cam.zoom);
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, baseR + Math.max(6, 5.5 / cam.zoom), 0, Math.PI * 2);
          ctx.stroke();
        } else if (isHovered) {
          ctx.strokeStyle = hexToRgba('#E6EDF7', 0.55 * vis.opacity);
          ctx.lineWidth = Math.max(1.2, 1.5 / cam.zoom);
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, baseR + Math.max(4.5, 4 / cam.zoom), 0, Math.PI * 2);
          ctx.stroke();
        }

        // Disco principal do círculo com a skin correspondente ao tipo do astro
        ctx.save();
        ctx.globalAlpha = alpha;
        const skinOpts = {
          x: node.positionX,
          y: node.positionY,
          r: baseR,
          nodeType: node.nodeType,
          skinId: resolveNodeSkinId(node.nodeType, node.skinId, appearance.nodeSkins),
          masteryColor: color,
          panelColor: palette.panel,
          bgColor: palette.bg,
        };
        drawNodeSkinBody(ctx, skinOpts);

        // Borda base do nó
        ctx.strokeStyle = hexToRgba(color, 0.65);
        ctx.lineWidth = (node.nodeType === 'system' ? 2.2 : 1.5) * zoomMult;
        ctx.beginPath();
        ctx.arc(node.positionX, node.positionY, baseR, 0, Math.PI * 2);
        ctx.stroke();

        // Arco de progresso de domínio (0-100%)
        if (score !== null && score > 0) {
          const endAngle = -Math.PI / 2 + (Math.PI * 2 * Math.max(4, score)) / 100;
          ctx.strokeStyle = color;
          ctx.lineWidth = (node.nodeType === 'system' ? 3.5 : 2.8) * zoomMult;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, baseR, -Math.PI / 2, endAngle);
          ctx.stroke();
          ctx.lineCap = 'butt';
        }

        // Camada frontal opcional da skin (ex.: anéis na frente do planeta ou raios de estrela)
        drawNodeSkinOverlay(ctx, skinOpts);

        // Porcentagem com a fonte escolhida e contorno suave para contraste sobre qualquer skin
        if (
          node.nodeType !== 'star' &&
          score !== null &&
          (node.nodeType === 'system' ||
            (node.nodeType === 'planet' && cam.zoom >= 0.44) ||
            (node.nodeType === 'moon' && cam.zoom >= 0.82))
        ) {
          const scoreFontSize =
            node.nodeType === 'system'
              ? Math.min(baseR * 0.48, Math.max(12.5, 13.5 / Math.max(cam.zoom, 0.22)))
              : node.nodeType === 'planet'
                ? Math.min(baseR * 0.46, Math.max(10.5, 10.2 / Math.max(cam.zoom, 0.35)))
                : 10;
          const fontOption = getScoreFontOption(appearance.scoreFont ?? DEFAULT_APPEARANCE.scoreFont);
          drawScoreText(ctx, `${score}%`, node.positionX, node.positionY, scoreFontSize, fontOption, baseR * 1.68);
        } else if (node.nodeType === 'star' && score !== null && isHovered && cam.zoom >= 0.65) {
          const fontOption = getScoreFontOption(appearance.scoreFont ?? DEFAULT_APPEARANCE.scoreFont);
          drawScoreText(ctx, `${score}%`, node.positionX, node.positionY, 9.5 * zoomMult, fontOption, baseR * 1.68);
        } else if (node.nodeType === 'system' && skinOpts.skinId === 'classic') {
          ctx.strokeStyle = hexToRgba(color, 0.35);
          ctx.lineWidth = Math.max(1, zoomMult);
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, baseR * 0.56, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Alerta de atenção sutil em nós pais quando há subtópico crítico (sem pintar o pai de vermelho!)
        if (m?.attentionAlert && status !== 'critical') {
          const badgeRadius = Math.max(
            6.5,
            (node.nodeType === 'system' ? 7.2 : 5.6) / Math.max(cam.zoom, 0.22)
          );
          const ax = node.positionX + baseR * 0.76;
          const ay = node.positionY - baseR * 0.76;
          ctx.fillStyle = palette.bg;
          ctx.beginPath();
          ctx.arc(ax, ay, badgeRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F59E0B';
          ctx.font = `700 ${badgeRadius * 1.32}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('▲', ax, ay + badgeRadius * 0.06);
        }

        // Indicador discreto "+N" quando há subastros diretos recolhidos pelo zoom
        const hiddenCount = hiddenChildCounts[node.id] ?? 0;
        if (hiddenCount > 0 && vis.opacity > 0.35) {
          const badgeRadius = Math.max(
            7,
            (node.nodeType === 'system' ? 7.8 : 6.2) / Math.max(cam.zoom, 0.22)
          );
          const bx = node.positionX + baseR * 0.76;
          const by = node.positionY + baseR * 0.76;
          ctx.fillStyle = palette.panel;
          ctx.strokeStyle = hexToRgba(palette.accent, 0.74);
          ctx.lineWidth = Math.max(1, 1.3 / Math.max(cam.zoom, 0.22));
          ctx.beginPath();
          ctx.arc(bx, by, badgeRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#E6EDF7';
          ctx.font = `600 ${badgeRadius * 1.08}px "IBM Plex Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`+${hiddenCount}`, bx, by + badgeRadius * 0.05);
        }

        // Rótulo do nó (progressive LoD)
        const showLabel =
          vis.opacity >= 0.22 &&
          (semanticZoom ||
            cam.zoom >= 0.62 ||
            node.nodeType === 'system' ||
            node.nodeType === 'planet' ||
            isSelected ||
            isHovered);

        if (showLabel) {
          const labelScale = Math.max(
            0.75,
            Math.min(3.2, 1 / Math.pow(Math.max(cam.zoom, 0.22), 0.78))
          );
          const fontSize = (node.nodeType === 'system' ? 13 : node.nodeType === 'planet' ? 11.5 : 10.5) * labelScale;
          ctx.font = `${node.nodeType === 'system' ? '600' : '500'} ${fontSize}px "Plus Jakarta Sans", sans-serif`;
          const ly = node.positionY + baseR + fontSize * 0.95 + Math.max(5, 4.5 / cam.zoom);
          const tw = ctx.measureText(node.name).width;

          ctx.fillStyle = hexToRgba(palette.bg, 0.82);
          ctx.fillRect(node.positionX - tw / 2 - 4, ly - fontSize * 0.62, tw + 8, fontSize * 1.24);

          ctx.fillStyle = isSelected || isHovered ? '#FFFFFF' : '#DDE6F3';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(node.name, node.positionX, ly);
        }

        ctx.restore();
      }

      // 8) Rótulos elegantes das galáxias acima de suas regiões
      for (const { galaxy, region } of regions) {
        const summary = galaxySummaries[galaxy.id];
        const dimmed = focusedGalaxyId !== null && focusedGalaxyId !== galaxy.id;
        const labelY = region.centerY - region.radius * 0.96 - 26 / cam.zoom;
        const fontSize = Math.max(12.5, Math.min(34, 14.5 / cam.zoom));

        ctx.save();
        ctx.globalAlpha = dimmed ? 0.3 : 0.98;
        ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        const nameW = ctx.measureText(galaxy.name).width;
        ctx.fillStyle = hexToRgba(palette.bg, 0.82);
        ctx.fillRect(
          region.centerX - nameW / 2 - 8,
          labelY - fontSize * 0.65,
          nameW + 16,
          fontSize * 1.3
        );
        ctx.fillStyle = galaxy.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(galaxy.name, region.centerX, labelY);

        if (summary) {
          const metaFont = Math.max(10, Math.min(21, 10.5 / cam.zoom));
          const pct = summary.averageScore !== null ? `${summary.averageScore}%` : 'não avaliado';
          const metaText = `${summary.nodeCount} ${summary.nodeCount === 1 ? 'tópico' : 'tópicos'} · ${pct}`;
          ctx.font = `500 ${metaFont}px "IBM Plex Mono", monospace`;
          const metaW = ctx.measureText(metaText).width;
          const my = labelY + fontSize * 1.15;
          ctx.fillStyle = hexToRgba(palette.bg, 0.8);
          ctx.fillRect(region.centerX - metaW / 2 - 6, my - metaFont * 0.62, metaW + 12, metaFont * 1.24);
          ctx.fillStyle = '#94A3B8';
          ctx.fillText(metaText, region.centerX, my);
        }
        ctx.restore();
      }

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const getPointerLocal = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const isNodeInteractiveAtZoom = (node: KnowledgeNode) => {
    const enabled = dataRef.current.appearance?.semanticZoom ?? true;
    const forced =
      dataRef.current.selectedNodeId === node.id ||
      dataRef.current.connectSourceId === node.id;
    return getNodeZoomVisibility(node.nodeType, cameraRef.current.zoom, enabled, forced).interactive;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const local = getPointerLocal(e);
    activePointersRef.current.set(e.pointerId, local);
    e.currentTarget.setPointerCapture(e.pointerId);

    // Suporte a pinch zoom em dispositivos touch
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchRef.current = { dist, zoom: cameraRef.current.zoom };
      dragRef.current.mode = 'none';
      return;
    }

    const { width, height } = sizeRef.current;
    const world = screenToWorld(local.x, local.y, cameraRef.current, width, height);
    const hit = hitTestNode(
      world.x,
      world.y,
      dataRef.current.nodes,
      cameraRef.current.zoom,
      isNodeInteractiveAtZoom
    );

    targetCameraRef.current = null;

    if (hit && !dataRef.current.connectMode) {
      dragRef.current = {
        mode: 'node',
        nodeId: hit.id,
        startScreenX: local.x,
        startScreenY: local.y,
        startCamX: cameraRef.current.x,
        startCamY: cameraRef.current.y,
        startNodeX: hit.positionX,
        startNodeY: hit.positionY,
        moved: false,
      };
    } else if (hit && dataRef.current.connectMode) {
      dragRef.current = {
        mode: 'none',
        nodeId: hit.id,
        startScreenX: local.x,
        startScreenY: local.y,
        startCamX: cameraRef.current.x,
        startCamY: cameraRef.current.y,
        startNodeX: hit.positionX,
        startNodeY: hit.positionY,
        moved: false,
      };
    } else {
      dragRef.current = {
        mode: 'pan',
        nodeId: null,
        startScreenX: local.x,
        startScreenY: local.y,
        startCamX: cameraRef.current.x,
        startCamY: cameraRef.current.y,
        startNodeX: 0,
        startNodeY: 0,
        moved: false,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const local = getPointerLocal(e);
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, local);
    }

    // Pinch zoom ativo
    if (activePointersRef.current.size === 2 && pinchRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZoom = Math.max(
        MIN_UNIVERSE_ZOOM,
        Math.min(MAX_UNIVERSE_ZOOM, pinchRef.current.zoom * (dist / Math.max(1, pinchRef.current.dist)))
      );
      cameraRef.current.zoom = nextZoom;
      requestDrawRef.current();
      return;
    }

    const { width, height } = sizeRef.current;
    const world = screenToWorld(local.x, local.y, cameraRef.current, width, height);
    pointerWorldRef.current = world;

    const drag = dragRef.current;
    if (drag.mode === 'pan') {
      const dx = local.x - drag.startScreenX;
      const dy = local.y - drag.startScreenY;
      if (Math.hypot(dx, dy) > 4) drag.moved = true;
      cameraRef.current.x = drag.startCamX - dx / cameraRef.current.zoom;
      cameraRef.current.y = drag.startCamY - dy / cameraRef.current.zoom;
      requestDrawRef.current();
      return;
    }

    if (drag.mode === 'node' && drag.nodeId) {
      const dx = local.x - drag.startScreenX;
      const dy = local.y - drag.startScreenY;
      if (Math.hypot(dx, dy) > 5) {
        drag.moved = true;
        tempNodePosRef.current = {
          id: drag.nodeId,
          x: Math.round(drag.startNodeX + dx / cameraRef.current.zoom),
          y: Math.round(drag.startNodeY + dy / cameraRef.current.zoom),
        };
        requestDrawRef.current();
      }
      return;
    }

    const hit = hitTestNode(
      world.x,
      world.y,
      dataRef.current.nodes,
      cameraRef.current.zoom,
      isNodeInteractiveAtZoom
    );
    const nextHover = hit ? hit.id : null;
    if (nextHover !== hoveredNodeIdRef.current) {
      hoveredNodeIdRef.current = nextHover;
      e.currentTarget.style.cursor = dataRef.current.connectMode
        ? 'crosshair'
        : nextHover
          ? 'pointer'
          : 'grab';
      requestDrawRef.current();
    } else if (dataRef.current.connectMode && dataRef.current.connectSourceId) {
      requestDrawRef.current();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignora se captura já foi liberada
    }

    const drag = dragRef.current;
    const local = getPointerLocal(e);
    const { width, height } = sizeRef.current;
    const world = screenToWorld(local.x, local.y, cameraRef.current, width, height);

    if (drag.mode === 'node' && drag.nodeId) {
      if (drag.moved && tempNodePosRef.current) {
        dataRef.current.onMoveNode(drag.nodeId, tempNodePosRef.current.x, tempNodePosRef.current.y);
      } else {
        dataRef.current.onSelectNode(drag.nodeId);
      }
      tempNodePosRef.current = null;
    } else if (drag.mode === 'none' && drag.nodeId && dataRef.current.connectMode) {
      dataRef.current.onConnectNodes(dataRef.current.connectSourceId ?? drag.nodeId, drag.nodeId);
    } else if (drag.mode === 'pan') {
      if (!drag.moved) {
        const hit = hitTestNode(
          world.x,
          world.y,
          dataRef.current.nodes,
          cameraRef.current.zoom,
          isNodeInteractiveAtZoom
        );
        if (!hit && !dataRef.current.connectMode) {
          dataRef.current.onSelectNode(null);
        }
      } else {
        dataRef.current.onCameraChange?.({ ...cameraRef.current });
      }
    }

    dragRef.current = {
      mode: 'none',
      nodeId: null,
      startScreenX: 0,
      startScreenY: 0,
      startCamX: 0,
      startCamY: 0,
      startNodeX: 0,
      startNodeY: 0,
      moved: false,
    };
    requestDrawRef.current();
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    targetCameraRef.current = null;
    const local = {
      x: e.clientX - e.currentTarget.getBoundingClientRect().left,
      y: e.clientY - e.currentTarget.getBoundingClientRect().top,
    };
    const { width, height } = sizeRef.current;
    const before = screenToWorld(local.x, local.y, cameraRef.current, width, height);

    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextZoom = Math.max(MIN_UNIVERSE_ZOOM, Math.min(MAX_UNIVERSE_ZOOM, cameraRef.current.zoom * factor));
    cameraRef.current.zoom = nextZoom;

    const after = screenToWorld(local.x, local.y, cameraRef.current, width, height);
    cameraRef.current.x += before.x - after.x;
    cameraRef.current.y += before.y - after.y;
    dataRef.current.onCameraChange?.({ ...cameraRef.current });
    requestDrawRef.current();
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const local = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const { width, height } = sizeRef.current;
    const world = screenToWorld(local.x, local.y, cameraRef.current, width, height);

    const hit = hitTestNode(
      world.x,
      world.y,
      dataRef.current.nodes,
      cameraRef.current.zoom,
      isNodeInteractiveAtZoom
    );
    if (hit) {
      targetCameraRef.current = {
        x: hit.positionX,
        y: hit.positionY,
        zoom: Math.max(cameraRef.current.zoom, 1.35),
      };
      dataRef.current.onSelectNode(hit.id);
      requestDrawRef.current();
      return;
    }

    // Verifica duplo clique perto do rótulo de uma galáxia para focar
    for (const g of dataRef.current.galaxies) {
      const region = computeGalaxyRegion(g, dataRef.current.nodes);
      if (Math.hypot(world.x - region.centerX, world.y - region.centerY) < region.radius * 0.9) {
        dataRef.current.onFocusGalaxy(g.id);
        return;
      }
    }

    dataRef.current.onDoubleClickEmpty(Math.round(world.x), Math.round(world.y));
  };

  return (
    <div
      ref={containerRef}
      data-testid="universe-canvas-container"
      data-node-count={props.nodes.length}
      data-selected-node={props.selectedNodeId ?? ''}
      data-semantic-zoom={props.appearance?.semanticZoom === false ? 'false' : 'true'}
      className="relative h-full w-full overflow-hidden bg-[var(--nexus-bg)] touch-none select-none"
    >
      <canvas
        ref={canvasRef}
        data-testid="universe-canvas"
        aria-label="Mapa espacial interativo do universo de conhecimento"
        className="block h-full w-full cursor-grab active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
      />
    </div>
  );
}
