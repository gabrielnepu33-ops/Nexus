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
  MAX_STAR_DENSITY,
  resolveCinematicDetails,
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
import {
  diffNodePositionUpdates,
  resolveNodeOverlaps,
  selectNodesInMarquee,
  type MarqueeRect,
  type NodePositionUpdate,
} from '../engine/collision';
import {
  getConnectionCurveGeometry,
  hitTestConnection,
} from '../engine/connections';

export interface UniverseCanvasProps {
  galaxies: Galaxy[];
  nodes: KnowledgeNode[];
  connections: KnowledgeConnection[];
  masteries: Record<string, NodeMastery>;
  galaxySummaries: Record<string, GalaxyMasterySummary>;
  selectedNodeId: string | null;
  selectedConnectionId: string | null;
  multiSelectedIds: string[];
  focusedGalaxyId: string | null;
  statusFilter: MasteryStatus | 'all';
  connectMode: boolean;
  connectSourceId: string | null;
  multiSelectMode: boolean;
  appearance?: AppearanceSettings;
  targetCamera: { camera: CameraState; seq: number } | null;
  onSelectNode: (nodeId: string | null) => void;
  onSelectConnection: (connectionId: string | null) => void;
  onToggleMultiSelectNode: (nodeId: string) => void;
  onSetMultiSelectedIds: (nodeIds: string[]) => void;
  onMoveNodes: (updates: NodePositionUpdate[]) => void;
  onConnectNodes: (sourceId: string, targetId: string) => void;
  onDoubleClickEmpty: (worldX: number, worldY: number) => void;
  onFocusGalaxy: (galaxyId: string | null) => void;
  onCameraChange?: (camera: CameraState) => void;
  onZoomReadout?: (zoom: number) => void;
}

interface BgStar {
  nx: number; // 0..1 dentro do ladrilho espacial
  ny: number; // 0..1 dentro do ladrilho espacial
  r: number;
  alpha: number;
  layer: number; // 0.05, 0.11, 0.18 parallax
  rgb: string;
  glow: boolean;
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
    const tintRoll = rand();
    const layer = depth < 0.55 ? 0.05 : depth < 0.86 ? 0.11 : 0.18;
    const r =
      depth < 0.58
        ? 0.65 + rand() * 0.35
        : depth < 0.9
          ? 1.05 + rand() * 0.45
          : 1.55 + rand() * 0.7;
    const alpha =
      depth < 0.58
        ? 0.26 + rand() * 0.3
        : depth < 0.9
          ? 0.44 + rand() * 0.32
          : 0.66 + rand() * 0.26;
    const rgb =
      tintRoll < 0.65
        ? '220, 232, 255'
        : tintRoll < 0.83
          ? '248, 250, 252'
          : tintRoll < 0.93
            ? '186, 230, 253'
            : '254, 243, 199';

    stars.push({
      nx: rand(),
      ny: rand(),
      r,
      alpha,
      layer,
      rgb,
      glow: depth >= 0.955,
    });
  }
  return stars;
}

const STATIC_STARS = generateStars(MAX_STAR_DENSITY);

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
  const hoveredConnectionIdRef = useRef<string | null>(null);
  const pointerWorldRef = useRef<{ x: number; y: number } | null>(null);
  const sizeRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 1200,
    height: 760,
    dpr: 1,
  });

  // Controle de arraste / pan / seleção por área / pinch
  const dragRef = useRef<{
    mode: 'none' | 'pan' | 'node' | 'marquee';
    nodeId: string | null;
    connectionId: string | null;
    startScreenX: number;
    startScreenY: number;
    startWorldX: number;
    startWorldY: number;
    startCamX: number;
    startCamY: number;
    dragNodes: Array<{ id: string; startX: number; startY: number }>;
    marqueeAdditive: boolean;
    moved: boolean;
  }>({
    mode: 'none',
    nodeId: null,
    connectionId: null,
    startScreenX: 0,
    startScreenY: 0,
    startWorldX: 0,
    startWorldY: 0,
    startCamX: 0,
    startCamY: 0,
    dragNodes: [],
    marqueeAdditive: false,
    moved: false,
  });

  // Armazena posições temporárias (astros arrastados + astros empurrados ao vivo)
  const tempPositionsRef = useRef<Map<string, { x: number; y: number }> | null>(null);
  const marqueeWorldRef = useRef<MarqueeRect | null>(null);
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
    props.selectedConnectionId,
    props.multiSelectedIds,
    props.focusedGalaxyId,
    props.statusFilter,
    props.connectMode,
    props.connectSourceId,
    props.multiSelectMode,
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

      // Easing suave e cinematográfico da câmera
      const target = targetCameraRef.current;
      if (target) {
        const ease = prefersReducedMotion ? 1 : 0.105;
        const cam = cameraRef.current;
        cam.x += (target.x - cam.x) * ease;
        cam.y += (target.y - cam.y) * ease;
        cam.zoom += (target.zoom - cam.zoom) * ease;

        if (
          Math.abs(target.x - cam.x) < 0.25 &&
          Math.abs(target.y - cam.y) < 0.25 &&
          Math.abs(target.zoom - cam.zoom) < 0.0015
        ) {
          cam.x = target.x;
          cam.y = target.y;
          cam.zoom = target.zoom;
          targetCameraRef.current = null;
          lastReportedZoom = cam.zoom;
          dataRef.current.onZoomReadout?.(cam.zoom);
          dataRef.current.onCameraChange?.({ ...cam });
        } else {
          dataRef.current.onCameraChange?.({ ...cam });
          if (Math.abs(cam.zoom - lastReportedZoom) > 0.006 && time - zoomReportTimer > 60) {
            lastReportedZoom = cam.zoom;
            zoomReportTimer = time;
            dataRef.current.onZoomReadout?.(lastReportedZoom);
          }
        }
        needsDrawRef.current = true;
      }

      if (Math.abs(cameraRef.current.zoom - lastReportedZoom) > 0.008 && time - zoomReportTimer > 80) {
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
        selectedConnectionId,
        multiSelectedIds,
        focusedGalaxyId,
        statusFilter,
        connectMode,
        connectSourceId,
        appearance = DEFAULT_APPEARANCE,
      } = dataRef.current;

      const palette = deriveThemePalette(appearance);
      const canvasDetails = resolveCinematicDetails(appearance.cinematic);
      const tempMap = tempPositionsRef.current;
      const nodeMap = new Map<string, KnowledgeNode>();
      const effectiveNodes = nodes.map((n) => {
        const override = tempMap?.get(n.id);
        const eff = override ? { ...n, positionX: override.x, positionY: override.y } : n;
        nodeMap.set(eff.id, eff);
        return eff;
      });

      const multiSelectedSet = new Set(multiSelectedIds);
      const hoveredId = hoveredNodeIdRef.current;
      const hoveredConnId = hoveredConnectionIdRef.current;
      const focusNodeId = selectedNodeId || hoveredId;
      const semanticZoom = appearance.semanticZoom ?? true;

      const alwaysVisibleIds = new Set<string>();
      if (selectedNodeId) alwaysVisibleIds.add(selectedNodeId);
      if (connectSourceId) alwaysVisibleIds.add(connectSourceId);
      if (selectedConnectionId) {
        const selConn = connections.find((c) => c.id === selectedConnectionId);
        if (selConn) {
          alwaysVisibleIds.add(selConn.sourceNodeId);
          alwaysVisibleIds.add(selConn.targetNodeId);
        }
      }
      for (const id of multiSelectedSet) alwaysVisibleIds.add(id);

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

      // 2) Campo de estrelas denso com parallax infinito e contínuo
      if (appearance.showStars) {
        const starCount = Math.min(STATIC_STARS.length, Math.max(0, appearance.starDensity));
        const tileW = Math.max(width + 40, 1800);
        const tileH = Math.max(height + 40, 1200);
        const zoomParallax = 0.78 + cam.zoom * 0.22;

        for (let i = 0; i < starCount; i++) {
          const star = STATIC_STARS[i];
          const rawX = star.nx * tileW - cam.x * star.layer * zoomParallax;
          const rawY = star.ny * tileH - cam.y * star.layer * zoomParallax;
          const sx = (((rawX % tileW) + tileW) % tileW) - 20;
          const sy = (((rawY % tileH) + tileH) % tileH) - 20;
          if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;

          if (star.glow) {
            ctx.fillStyle = `rgba(${star.rgb}, ${star.alpha * 0.22})`;
            ctx.beginPath();
            ctx.arc(sx, sy, star.r * 2.7, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = `rgba(${star.rgb}, ${star.alpha})`;
          if (star.r < 1.0) {
            const size = star.r * 1.65;
            ctx.fillRect(sx - size * 0.5, sy - size * 0.5, size, size);
          } else {
            ctx.beginPath();
            ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
            ctx.fill();
          }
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

      // 6) Conexões transversais: contínuas na mesma galáxia, pontilhadas entre galáxias
      for (const conn of connections) {
        const src = nodeMap.get(conn.sourceNodeId);
        const tgt = nodeMap.get(conn.targetNodeId);
        if (!src || !tgt) continue;

        const srcVis = nodeVisMap.get(src.id)?.opacity ?? 1;
        const tgtVis = nodeVisMap.get(tgt.id)?.opacity ?? 1;
        const connVis = Math.min(srcVis, tgtVis);
        if (connVis <= 0.01) continue;

        const isConnSelected = selectedConnectionId === conn.id;
        const isConnHovered = hoveredConnId === conn.id;
        const isHighlighted =
          isConnSelected ||
          isConnHovered ||
          focusNodeId === src.id ||
          focusNodeId === tgt.id;

        const { crossGalaxy, mx, my, labelX: lx, labelY: ly } = getConnectionCurveGeometry(src, tgt);
        const srcGalaxy = galaxies.find((g) => g.id === src.galaxyId);

        const dimmed =
          focusedGalaxyId !== null &&
          src.galaxyId !== focusedGalaxyId &&
          tgt.galaxyId !== focusedGalaxyId &&
          !isHighlighted;

        ctx.strokeStyle = isHighlighted
          ? hexToRgba(palette.accent, Math.min(1, (isConnSelected ? 0.98 : 0.9) * connMult * connVis))
          : crossGalaxy
            ? `rgba(148, 163, 184, ${(dimmed ? 0.08 : 0.34) * connMult * connVis})`
            : hexToRgba(srcGalaxy?.color ?? '#94A3B8', (dimmed ? 0.1 : 0.42) * connMult * connVis);
        ctx.lineWidth = isConnSelected
          ? Math.max(2.2, 3 / cam.zoom)
          : isHighlighted
            ? Math.max(1.5, 2.2 / cam.zoom)
            : crossGalaxy
              ? Math.max(0.95, 1.15 / cam.zoom)
              : Math.max(1.05, 1.35 / cam.zoom);

        // Mesma galáxia = linha constante (contínua); galáxias diferentes = linha pontilhada
        ctx.setLineDash(crossGalaxy ? [5 / cam.zoom, 6 / cam.zoom] : []);
        ctx.beginPath();
        ctx.moveTo(src.positionX, src.positionY);
        ctx.quadraticCurveTo(mx, my, tgt.positionX, tgt.positionY);
        ctx.stroke();
        ctx.setLineDash([]);

        if (isConnSelected) {
          ctx.fillStyle = palette.accent;
          ctx.beginPath();
          ctx.arc(lx, ly, Math.max(3, 4.2 / cam.zoom), 0, Math.PI * 2);
          ctx.fill();
        }

        // Rótulo da conexão (visível ao destacar a linha/astro ou quando aproximado, se não filtrado no modo cinemático)
        if (
          canvasDetails.showLineNames &&
          conn.label &&
          connVis >= 0.4 &&
          (isHighlighted || cam.zoom >= 0.85)
        ) {
          const fontSize = Math.max(10, Math.min(12, 11 / cam.zoom));
          ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
          const textW = ctx.measureText(conn.label).width;
          ctx.fillStyle = hexToRgba(palette.bg, 0.9 * connVis);
          ctx.fillRect(lx - textW / 2 - 5, ly - fontSize * 0.75, textW + 10, fontSize * 1.4);
          if (isConnSelected || isConnHovered) {
            ctx.strokeStyle = hexToRgba(palette.accent, 0.65 * connVis);
            ctx.lineWidth = Math.max(0.8, 1 / cam.zoom);
            ctx.strokeRect(lx - textW / 2 - 5, ly - fontSize * 0.75, textW + 10, fontSize * 1.4);
          }
          ctx.fillStyle = hexToRgba(isHighlighted ? palette.accentSoft : '#CBD5E1', connVis);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(conn.label, lx, ly - 0.5);
        }
      }

      // Preview de nova conexão em andamento
      if (connectMode && connectSourceId && pointerWorldRef.current) {
        const src = nodeMap.get(connectSourceId);
        if (src) {
          const hoveredTarget = hoveredId ? nodeMap.get(hoveredId) : null;
          const previewCrossGalaxy = hoveredTarget ? hoveredTarget.galaxyId !== src.galaxyId : true;
          ctx.strokeStyle = hexToRgba(palette.accent, 0.9);
          ctx.lineWidth = 2 / cam.zoom;
          ctx.setLineDash(previewCrossGalaxy ? [6 / cam.zoom, 5 / cam.zoom] : []);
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
        const isMultiSelected = multiSelectedSet.has(node.id);
        const isHovered = hoveredId === node.id;
        const isConnectSrc = connectMode && connectSourceId === node.id;
        const matchesFilter = statusFilter === 'all' || status === statusFilter;
        const inFocusGalaxy = focusedGalaxyId === null || node.galaxyId === focusedGalaxyId;
        const dimmed =
          (!matchesFilter || !inFocusGalaxy) &&
          !isSelected &&
          !isMultiSelected &&
          !isHovered &&
          !isConnectSrc;

        const alpha = (dimmed ? 0.2 : 1) * vis.opacity;

        const resolvedSkinId = resolveNodeSkinId(node.nodeType, node.skinId, appearance.nodeSkins);
        const isRealisticSkin = resolvedSkinId !== 'classic';

        // Halo suave proporcional ao domínio (discreto em skins realistas para preservar a coroa e terminador)
        const haloRadius = baseR * (isSelected || isMultiSelected || isHovered ? 2.35 : 1.75);
        const halo = ctx.createRadialGradient(
          node.positionX,
          node.positionY,
          baseR * 0.45,
          node.positionX,
          node.positionY,
          haloRadius
        );
        const baseHaloAlpha = isRealisticSkin ? 0.085 : 0.2;
        halo.addColorStop(
          0,
          hexToRgba(color, (isSelected || isMultiSelected ? 0.3 : baseHaloAlpha) * alpha)
        );
        halo.addColorStop(1, hexToRgba(palette.bg, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(node.positionX, node.positionY, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        // Anel externo de seleção individual ou múltipla
        if (isSelected || isConnectSrc || isMultiSelected) {
          ctx.strokeStyle = isConnectSrc || isMultiSelected ? palette.accent : '#E6EDF7';
          ctx.lineWidth = Math.max(1.6, 2.2 / cam.zoom);
          if (isMultiSelected && !isSelected) {
            ctx.setLineDash([5 / cam.zoom, 3.5 / cam.zoom]);
          }
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, baseR + Math.max(6.5, 5.5 / cam.zoom), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (isHovered) {
          ctx.strokeStyle = hexToRgba('#E6EDF7', 0.55 * vis.opacity);
          ctx.lineWidth = Math.max(1.2, 1.5 / cam.zoom);
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, baseR + Math.max(5, 4 / cam.zoom), 0, Math.PI * 2);
          ctx.stroke();
        }

        // Disco principal do círculo com a skin correspondente ao tipo do astro
        ctx.save();
        ctx.globalAlpha = alpha;
        const customPacks = props.appearance?.customImagePacks;
        const matchedCustom = resolvedSkinId.startsWith('custom_') && customPacks
          ? customPacks[node.nodeType]?.find((img) => img.id === resolvedSkinId)
          : null;

        const skinOpts = {
          x: node.positionX,
          y: node.positionY,
          r: baseR,
          nodeType: node.nodeType,
          skinId: resolvedSkinId,
          masteryColor: color,
          panelColor: palette.panel,
          bgColor: palette.bg,
          seed: node.id,
          customImageUrl: matchedCustom?.dataUrl ?? null,
        };
        drawNodeSkinBody(ctx, skinOpts);

        const isLargeBody = node.nodeType === 'system' || node.nodeType === 'black_hole';
        const isMediumBody = node.nodeType === 'planet' || node.nodeType === 'neutron_star';

        if (canvasDetails.showMasteryBorders) {
          const ringR = isRealisticSkin
            ? baseR + (node.nodeType === 'black_hole' ? 2.4 : isLargeBody ? 1.8 : 1.3) * zoomMult
            : baseR;

          // Trilha fina de telemetria orbital ao redor do limbo
          ctx.strokeStyle = hexToRgba(color, isRealisticSkin ? 0.3 : 0.65);
          ctx.lineWidth = (isLargeBody ? 1.4 : 1.1) * zoomMult;
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, ringR, 0, Math.PI * 2);
          ctx.stroke();

          // Arco de progresso de domínio (0-100%)
          if (score !== null && score > 0) {
            const endAngle = -Math.PI / 2 + (Math.PI * 2 * Math.max(4, score)) / 100;
            ctx.strokeStyle = color;
            ctx.lineWidth = (isLargeBody ? 2.8 : 2.2) * zoomMult;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(node.positionX, node.positionY, ringR, -Math.PI / 2, endAngle);
            ctx.stroke();
            ctx.lineCap = 'butt';
          }
        }

        // Camada frontal opcional da skin (ex.: anéis na frente do planeta, raios ou disco frontal do buraco negro)
        drawNodeSkinOverlay(ctx, skinOpts);

        // Porcentagem com a fonte escolhida e contorno suave para contraste sobre qualquer skin
        if (
          canvasDetails.showPercentages &&
          node.nodeType !== 'star' &&
          score !== null &&
          (isLargeBody ||
            (isMediumBody && cam.zoom >= 0.44) ||
            (node.nodeType === 'white_dwarf' && cam.zoom >= 0.62) ||
            (node.nodeType === 'moon' && cam.zoom >= 0.82))
        ) {
          const scoreFontSize = isLargeBody
            ? Math.min(baseR * 0.48, Math.max(12.5, 13.5 / Math.max(cam.zoom, 0.22)))
            : isMediumBody
              ? Math.min(baseR * 0.46, Math.max(10.5, 10.2 / Math.max(cam.zoom, 0.35)))
              : 10;
          const fontOption = getScoreFontOption(appearance.scoreFont ?? DEFAULT_APPEARANCE.scoreFont);
          drawScoreText(ctx, `${score}%`, node.positionX, node.positionY, scoreFontSize, fontOption, baseR * 1.68);
        } else if (
          canvasDetails.showPercentages &&
          node.nodeType === 'star' &&
          score !== null &&
          isHovered &&
          cam.zoom >= 0.65
        ) {
          const fontOption = getScoreFontOption(appearance.scoreFont ?? DEFAULT_APPEARANCE.scoreFont);
          drawScoreText(ctx, `${score}%`, node.positionX, node.positionY, 9.5 * zoomMult, fontOption, baseR * 1.68);
        } else if (isLargeBody && skinOpts.skinId === 'classic' && canvasDetails.showPercentages) {
          ctx.strokeStyle = hexToRgba(color, 0.35);
          ctx.lineWidth = Math.max(1, zoomMult);
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, baseR * 0.56, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Alerta de atenção sutil em nós pais quando há subtópico crítico (sem pintar o pai de vermelho!)
        if (canvasDetails.showBadges && m?.attentionAlert && status !== 'critical') {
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
        if (canvasDetails.showBadges && hiddenCount > 0 && vis.opacity > 0.35) {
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

        // Rótulo do nó (progressive LoD — oculto se filtrado pelo modo cinemático)
        const showLabel =
          canvasDetails.showNodeNames &&
          vis.opacity >= 0.22 &&
          (semanticZoom ||
            cam.zoom >= 0.62 ||
            isLargeBody ||
            isMediumBody ||
            isSelected ||
            isHovered);

        if (showLabel) {
          const labelScale = Math.max(
            0.75,
            Math.min(3.2, 1 / Math.pow(Math.max(cam.zoom, 0.22), 0.78))
          );
          const fontSize = (isLargeBody ? 13 : isMediumBody ? 11.5 : 10.5) * labelScale;
          ctx.font = `${isLargeBody ? '600' : '500'} ${fontSize}px "Plus Jakarta Sans", sans-serif`;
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
      if (canvasDetails.showGalaxyNames) {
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
            const metaText = canvasDetails.showPercentages
              ? `${summary.nodeCount} ${summary.nodeCount === 1 ? 'tópico' : 'tópicos'} · ${pct}`
              : `${summary.nodeCount} ${summary.nodeCount === 1 ? 'tópico' : 'tópicos'}`;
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
      }

      // 9) Caixa de seleção múltipla em andamento
      const marquee = marqueeWorldRef.current;
      if (marquee) {
        const mx = Math.min(marquee.x1, marquee.x2);
        const my = Math.min(marquee.y1, marquee.y2);
        const mw = Math.abs(marquee.x2 - marquee.x1);
        const mh = Math.abs(marquee.y2 - marquee.y1);
        ctx.save();
        ctx.fillStyle = hexToRgba(palette.accent, 0.14);
        ctx.strokeStyle = hexToRgba(palette.accent, 0.92);
        ctx.lineWidth = 1.6 / cam.zoom;
        ctx.setLineDash([6 / cam.zoom, 4 / cam.zoom]);
        ctx.fillRect(mx, my, mw, mh);
        ctx.strokeRect(mx, my, mw, mh);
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
      dataRef.current.connectSourceId === node.id ||
      dataRef.current.multiSelectedIds.includes(node.id);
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
      marqueeWorldRef.current = null;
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
      const multiIds = dataRef.current.multiSelectedIds;
      const groupNodes = multiIds.includes(hit.id)
        ? dataRef.current.nodes.filter((n) => multiIds.includes(n.id))
        : [hit];

      dragRef.current = {
        mode: 'node',
        nodeId: hit.id,
        connectionId: null,
        startScreenX: local.x,
        startScreenY: local.y,
        startWorldX: world.x,
        startWorldY: world.y,
        startCamX: cameraRef.current.x,
        startCamY: cameraRef.current.y,
        dragNodes: groupNodes.map((n) => ({
          id: n.id,
          startX: n.positionX,
          startY: n.positionY,
        })),
        marqueeAdditive: false,
        moved: false,
      };
    } else if (hit && dataRef.current.connectMode) {
      dragRef.current = {
        mode: 'none',
        nodeId: hit.id,
        connectionId: null,
        startScreenX: local.x,
        startScreenY: local.y,
        startWorldX: world.x,
        startWorldY: world.y,
        startCamX: cameraRef.current.x,
        startCamY: cameraRef.current.y,
        dragNodes: [],
        marqueeAdditive: false,
        moved: false,
      };
    } else if (!dataRef.current.connectMode && (dataRef.current.multiSelectMode || e.shiftKey)) {
      dragRef.current = {
        mode: 'marquee',
        nodeId: null,
        connectionId: null,
        startScreenX: local.x,
        startScreenY: local.y,
        startWorldX: world.x,
        startWorldY: world.y,
        startCamX: cameraRef.current.x,
        startCamY: cameraRef.current.y,
        dragNodes: [],
        marqueeAdditive: e.shiftKey && dataRef.current.multiSelectedIds.length > 0,
        moved: false,
      };
    } else {
      const hitConn = !dataRef.current.connectMode
        ? hitTestConnection(
            world.x,
            world.y,
            dataRef.current.connections,
            dataRef.current.nodes,
            cameraRef.current.zoom,
            isNodeInteractiveAtZoom
          )
        : null;
      dragRef.current = {
        mode: 'pan',
        nodeId: null,
        connectionId: hitConn ? hitConn.id : null,
        startScreenX: local.x,
        startScreenY: local.y,
        startWorldX: world.x,
        startWorldY: world.y,
        startCamX: cameraRef.current.x,
        startCamY: cameraRef.current.y,
        dragNodes: [],
        marqueeAdditive: false,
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

    if (drag.mode === 'marquee') {
      const dx = local.x - drag.startScreenX;
      const dy = local.y - drag.startScreenY;
      if (Math.hypot(dx, dy) > 4) {
        drag.moved = true;
        marqueeWorldRef.current = {
          x1: drag.startWorldX,
          y1: drag.startWorldY,
          x2: world.x,
          y2: world.y,
        };
        requestDrawRef.current();
      }
      return;
    }

    if (drag.mode === 'node' && drag.nodeId) {
      const dx = local.x - drag.startScreenX;
      const dy = local.y - drag.startScreenY;
      if (Math.hypot(dx, dy) > 5) {
        drag.moved = true;
        const worldDx = dx / cameraRef.current.zoom;
        const worldDy = dy / cameraRef.current.zoom;
        const anchorMap = new Map<string, { x: number; y: number }>();
        for (const item of drag.dragNodes) {
          anchorMap.set(item.id, {
            x: Math.round(item.startX + worldDx),
            y: Math.round(item.startY + worldDy),
          });
        }

        const movedInput = dataRef.current.nodes.map((n) => {
          const movedPos = anchorMap.get(n.id);
          return movedPos ? { ...n, positionX: movedPos.x, positionY: movedPos.y } : n;
        });

        const resolvedMap = resolveNodeOverlaps(movedInput, {
          anchorIds: anchorMap.keys(),
          zoom: cameraRef.current.zoom,
          isInteractiveNode: isNodeInteractiveAtZoom,
        });

        const updates = diffNodePositionUpdates(dataRef.current.nodes, resolvedMap);
        const nextTemp = new Map<string, { x: number; y: number }>();
        for (const u of updates) {
          nextTemp.set(u.id, { x: u.x, y: u.y });
        }
        for (const [id, pos] of anchorMap.entries()) {
          if (!nextTemp.has(id)) {
            nextTemp.set(id, resolvedMap.get(id) ?? pos);
          }
        }
        tempPositionsRef.current = nextTemp;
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
    const hitConn =
      !hit && !dataRef.current.connectMode && !dataRef.current.multiSelectMode
        ? hitTestConnection(
            world.x,
            world.y,
            dataRef.current.connections,
            dataRef.current.nodes,
            cameraRef.current.zoom,
            isNodeInteractiveAtZoom
          )
        : null;
    const nextHoverConn = hitConn ? hitConn.id : null;

    if (nextHover !== hoveredNodeIdRef.current || nextHoverConn !== hoveredConnectionIdRef.current) {
      hoveredNodeIdRef.current = nextHover;
      hoveredConnectionIdRef.current = nextHoverConn;
      e.currentTarget.style.cursor =
        dataRef.current.connectMode || (dataRef.current.multiSelectMode && !nextHover)
          ? 'crosshair'
          : nextHover || nextHoverConn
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
      if (drag.moved && tempPositionsRef.current) {
        const updates: NodePositionUpdate[] = Array.from(tempPositionsRef.current.entries()).map(
          ([id, pos]) => ({ id, x: pos.x, y: pos.y })
        );
        dataRef.current.onMoveNodes(updates);
      } else if (dataRef.current.multiSelectMode || e.shiftKey) {
        dataRef.current.onToggleMultiSelectNode(drag.nodeId);
      } else {
        dataRef.current.onSelectConnection(null);
        dataRef.current.onSelectNode(drag.nodeId);
      }
      tempPositionsRef.current = null;
    } else if (drag.mode === 'marquee') {
      if (drag.moved && marqueeWorldRef.current) {
        const hits = selectNodesInMarquee(
          dataRef.current.nodes,
          marqueeWorldRef.current,
          cameraRef.current.zoom,
          isNodeInteractiveAtZoom
        );
        if (drag.marqueeAdditive) {
          const merged = Array.from(new Set([...dataRef.current.multiSelectedIds, ...hits]));
          dataRef.current.onSetMultiSelectedIds(merged);
        } else {
          dataRef.current.onSetMultiSelectedIds(hits);
        }
      } else {
        if (!e.shiftKey) dataRef.current.onSetMultiSelectedIds([]);
        dataRef.current.onSelectNode(null);
        dataRef.current.onSelectConnection(null);
      }
      marqueeWorldRef.current = null;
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
          if (drag.connectionId) {
            dataRef.current.onSelectNode(null);
            dataRef.current.onSelectConnection(drag.connectionId);
          } else {
            dataRef.current.onSelectNode(null);
            dataRef.current.onSelectConnection(null);
          }
          if (dataRef.current.multiSelectedIds.length > 0) {
            dataRef.current.onSetMultiSelectedIds([]);
          }
        }
      } else {
        dataRef.current.onCameraChange?.({ ...cameraRef.current });
      }
    }

    dragRef.current = {
      mode: 'none',
      nodeId: null,
      connectionId: null,
      startScreenX: 0,
      startScreenY: 0,
      startWorldX: 0,
      startWorldY: 0,
      startCamX: 0,
      startCamY: 0,
      dragNodes: [],
      marqueeAdditive: false,
      moved: false,
    };
    requestDrawRef.current();
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const local = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    const { width, height } = sizeRef.current;

    // Se já houver animação em andamento, encadeia a partir do alvo para scroll contínuo e suave
    const baseCam = targetCameraRef.current
      ? { ...targetCameraRef.current }
      : { ...cameraRef.current };

    // Ponto no mundo sob o cursor em relação à câmera base
    const worldAnchor = {
      x: (local.x - width / 2) / baseCam.zoom + baseCam.x,
      y: (local.y - height / 2) / baseCam.zoom + baseCam.y,
    };

    // Normalização do scroll: deltaMode 1 = linhas, deltaMode 2 = páginas
    const delta =
      e.deltaMode === 1 ? e.deltaY * 18 : e.deltaMode === 2 ? e.deltaY * 50 : e.deltaY;
    const factor = Math.exp(-Math.max(-100, Math.min(100, delta)) * 0.0022);
    const nextZoom = Math.max(
      MIN_UNIVERSE_ZOOM,
      Math.min(MAX_UNIVERSE_ZOOM, baseCam.zoom * factor)
    );

    // Ajusta o centro do alvo para manter o ponto do mundo exatamente sob o cursor
    const nextTargetX = worldAnchor.x - (local.x - width / 2) / nextZoom;
    const nextTargetY = worldAnchor.y - (local.y - height / 2) / nextZoom;

    targetCameraRef.current = {
      x: nextTargetX,
      y: nextTargetY,
      zoom: nextZoom,
    };

    needsDrawRef.current = true;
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
      data-multi-select={props.multiSelectMode ? 'true' : 'false'}
      data-multi-count={props.multiSelectedIds.length}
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
