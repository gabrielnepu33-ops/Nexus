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

const STATIC_STARS = generateStars(240);

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawStarIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number) {
  const innerR = outerR * 0.42;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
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
  const requestDrawRef = useRef<() => void>(() => {
    needsDrawRef.current = true;
  });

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
          dataRef.current.onCameraChange?.({ ...cam });
        }
        needsDrawRef.current = true;
      }

      if (Math.abs(cameraRef.current.zoom - lastReportedZoom) > 0.01 && time - zoomReportTimer > 120) {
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
      } = dataRef.current;

      const tempDrag = tempNodePosRef.current;
      const nodeMap = new Map<string, KnowledgeNode>();
      const effectiveNodes = nodes.map((n) => {
        const eff = tempDrag && tempDrag.id === n.id ? { ...n, positionX: tempDrag.x, positionY: tempDrag.y } : n;
        nodeMap.set(eff.id, eff);
        return eff;
      });

      const hoveredId = hoveredNodeIdRef.current;
      const focusNodeId = selectedNodeId || hoveredId;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1) Fundo espacial profundo
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.42,
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85
      );
      bgGrad.addColorStop(0, '#0C1220');
      bgGrad.addColorStop(0.55, '#080B12');
      bgGrad.addColorStop(1, '#05070B');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2) Campo de estrelas com parallax sutil
      for (const star of STATIC_STARS) {
        const sx = (star.x - cam.x * star.layer) * (0.7 + cam.zoom * 0.3) + width / 2;
        const sy = (star.y - cam.y * star.layer) * (0.7 + cam.zoom * 0.3) + height / 2;
        if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
        ctx.fillStyle = `rgba(218, 232, 255, ${star.alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
        ctx.fill();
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

        const nebula = ctx.createRadialGradient(
          region.centerX,
          region.centerY,
          region.radius * 0.12,
          region.centerX,
          region.centerY,
          region.radius * 1.15
        );
        nebula.addColorStop(0, hexToRgba(galaxy.color, 0.085 * alphaScale));
        nebula.addColorStop(0.55, hexToRgba(galaxy.color, 0.03 * alphaScale));
        nebula.addColorStop(1, 'rgba(7, 9, 14, 0)');
        ctx.fillStyle = nebula;
        ctx.beginPath();
        ctx.arc(region.centerX, region.centerY, region.radius * 1.15, 0, Math.PI * 2);
        ctx.fill();

        // Anel orbital delicado da galáxia
        ctx.strokeStyle = hexToRgba(galaxy.color, 0.14 * alphaScale);
        ctx.lineWidth = Math.max(0.8, 1.2 / cam.zoom);
        ctx.setLineDash([6 / cam.zoom, 10 / cam.zoom]);
        ctx.beginPath();
        ctx.arc(region.centerX, region.centerY, region.radius * 0.96, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 4) Linhas hierárquicas (sistema -> planeta -> lua)
      for (const node of effectiveNodes) {
        if (!node.parentId) continue;
        const parent = nodeMap.get(node.parentId);
        if (!parent) continue;

        const galaxy = galaxies.find((g) => g.id === node.galaxyId);
        const isHighlighted =
          focusNodeId === node.id || focusNodeId === parent.id;
        const dimmed =
          (focusedGalaxyId !== null && node.galaxyId !== focusedGalaxyId) ||
          (statusFilter !== 'all' &&
            masteries[node.id]?.status !== statusFilter &&
            masteries[parent.id]?.status !== statusFilter);

        ctx.strokeStyle = isHighlighted
          ? hexToRgba(galaxy?.color ?? '#38BDF8', 0.72)
          : hexToRgba(galaxy?.color ?? '#94A3B8', dimmed ? 0.08 : 0.28);
        ctx.lineWidth = isHighlighted ? Math.max(1.5, 2.2 / cam.zoom) : Math.max(0.9, 1.2 / cam.zoom);
        ctx.beginPath();
        ctx.moveTo(parent.positionX, parent.positionY);
        ctx.lineTo(node.positionX, node.positionY);
        ctx.stroke();
      }

      // 5) Anéis orbitais sutis em torno de sistemas solares quando aproximado
      if (cam.zoom >= 0.45) {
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
          ? 'rgba(56, 189, 248, 0.85)'
          : crossGalaxy
            ? `rgba(148, 163, 184, ${dimmed ? 0.08 : 0.28})`
            : `rgba(148, 163, 184, ${dimmed ? 0.06 : 0.2})`;
        ctx.lineWidth = isHighlighted ? Math.max(1.5, 2.2 / cam.zoom) : Math.max(0.85, 1.1 / cam.zoom);
        ctx.setLineDash(crossGalaxy ? [5 / cam.zoom, 6 / cam.zoom] : [2 / cam.zoom, 4 / cam.zoom]);
        ctx.beginPath();
        ctx.moveTo(src.positionX, src.positionY);
        ctx.quadraticCurveTo(mx, my, tgt.positionX, tgt.positionY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Rótulo da conexão quando em destaque
        if (conn.label && isHighlighted && cam.zoom >= 0.48) {
          const lx = 0.25 * src.positionX + 0.5 * mx + 0.25 * tgt.positionX;
          const ly = 0.25 * src.positionY + 0.5 * my + 0.25 * tgt.positionY;
          const fontSize = Math.max(10, Math.min(12, 11 / cam.zoom));
          ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
          const textW = ctx.measureText(conn.label).width;
          ctx.fillStyle = 'rgba(7, 9, 14, 0.88)';
          ctx.fillRect(lx - textW / 2 - 5, ly - fontSize * 0.75, textW + 10, fontSize * 1.4);
          ctx.fillStyle = '#BAE6FD';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(conn.label, lx, ly - 0.5);
        }
      }

      // Preview de nova conexão em andamento
      if (connectMode && connectSourceId && pointerWorldRef.current) {
        const src = nodeMap.get(connectSourceId);
        if (src) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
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
        const m = masteries[node.id];
        const color = m?.color ?? '#64748B';
        const score = m?.score ?? null;
        const status = m?.status ?? 'unstudied';
        const baseR = getNodeRadius(node.nodeType);

        const isSelected = selectedNodeId === node.id;
        const isHovered = hoveredId === node.id;
        const isConnectSrc = connectMode && connectSourceId === node.id;
        const matchesFilter = statusFilter === 'all' || status === statusFilter;
        const inFocusGalaxy = focusedGalaxyId === null || node.galaxyId === focusedGalaxyId;
        const dimmed = (!matchesFilter || !inFocusGalaxy) && !isSelected && !isHovered && !isConnectSrc;

        const alpha = dimmed ? 0.2 : 1;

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
        halo.addColorStop(1, 'rgba(7, 9, 14, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(node.positionX, node.positionY, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        // Anel externo de seleção
        if (isSelected || isConnectSrc) {
          ctx.strokeStyle = isConnectSrc ? '#38BDF8' : '#E6EDF7';
          ctx.lineWidth = Math.max(1.5, 2.2 / cam.zoom);
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, baseR + 7, 0, Math.PI * 2);
          ctx.stroke();
        } else if (isHovered) {
          ctx.strokeStyle = hexToRgba('#E6EDF7', 0.55);
          ctx.lineWidth = Math.max(1.2, 1.5 / cam.zoom);
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, baseR + 5, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Disco principal do círculo
        ctx.save();
        ctx.globalAlpha = alpha;
        const coreGrad = ctx.createRadialGradient(
          node.positionX - baseR * 0.28,
          node.positionY - baseR * 0.28,
          baseR * 0.1,
          node.positionX,
          node.positionY,
          baseR
        );
        coreGrad.addColorStop(0, hexToRgba(color, 0.42));
        coreGrad.addColorStop(0.65, '#111827');
        coreGrad.addColorStop(1, '#090D16');

        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(node.positionX, node.positionY, baseR, 0, Math.PI * 2);
        ctx.fill();

        // Borda base do nó
        ctx.strokeStyle = hexToRgba(color, 0.6);
        ctx.lineWidth = node.nodeType === 'system' ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.arc(node.positionX, node.positionY, baseR, 0, Math.PI * 2);
        ctx.stroke();

        // Arco de progresso de domínio (0-100%)
        if (score !== null && score > 0) {
          const endAngle = -Math.PI / 2 + (Math.PI * 2 * Math.max(4, score)) / 100;
          ctx.strokeStyle = color;
          ctx.lineWidth = node.nodeType === 'system' ? 3.5 : 2.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, baseR, -Math.PI / 2, endAngle);
          ctx.stroke();
          ctx.lineCap = 'butt';
        }

        // Detalhe geométrico sutil interno por tipo
        if (node.nodeType === 'star') {
          drawStarIcon(ctx, node.positionX, node.positionY, baseR * 0.44);
          ctx.fillStyle = hexToRgba(color, 0.72);
          ctx.fill();
        } else if (
          score !== null &&
          ((node.nodeType === 'system' && cam.zoom >= 0.42) ||
            (node.nodeType === 'planet' && cam.zoom >= 0.48) ||
            (node.nodeType === 'moon' && cam.zoom >= 0.78))
        ) {
          const scoreFont = Math.max(
            10,
            node.nodeType === 'system' ? 12.5 : node.nodeType === 'planet' ? 10.5 : 10
          );
          ctx.font = `600 ${scoreFont}px "IBM Plex Mono", monospace`;
          ctx.fillStyle = '#E6EDF7';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${score}%`, node.positionX, node.positionY + 0.5);
        } else if (node.nodeType === 'system') {
          ctx.strokeStyle = hexToRgba(color, 0.35);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(node.positionX, node.positionY, baseR * 0.56, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Alerta de atenção sutil em nós pais quando há subtópico crítico (sem pintar o pai de vermelho!)
        if (m?.attentionAlert && status !== 'critical') {
          const ax = node.positionX + baseR * 0.76;
          const ay = node.positionY - baseR * 0.76;
          ctx.fillStyle = '#07090E';
          ctx.beginPath();
          ctx.arc(ax, ay, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F59E0B';
          ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('▲', ax, ay + 0.5);
        }

        // Rótulo do nó (progressive LoD)
        const showLabel =
          cam.zoom >= 0.62 ||
          node.nodeType === 'system' ||
          node.nodeType === 'planet' ||
          isSelected ||
          isHovered;

        if (showLabel) {
          const labelScale = Math.max(0.75, Math.min(1.25, 1 / Math.sqrt(cam.zoom)));
          const fontSize = (node.nodeType === 'system' ? 13 : node.nodeType === 'planet' ? 11.5 : 10.5) * labelScale;
          ctx.font = `${node.nodeType === 'system' ? '600' : '500'} ${fontSize}px "Plus Jakarta Sans", sans-serif`;
          const ly = node.positionY + baseR + fontSize * 0.95 + 5;
          const tw = ctx.measureText(node.name).width;

          ctx.fillStyle = 'rgba(7, 9, 14, 0.78)';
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
        const fontSize = Math.max(12.5, Math.min(20, 14.5 / cam.zoom));

        ctx.save();
        ctx.globalAlpha = dimmed ? 0.3 : 0.98;
        ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        const nameW = ctx.measureText(galaxy.name).width;
        ctx.fillStyle = 'rgba(7, 9, 14, 0.8)';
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
          const metaFont = Math.max(10, Math.min(13, 10.5 / cam.zoom));
          const pct = summary.averageScore !== null ? `${summary.averageScore}%` : 'não avaliado';
          const metaText = `${summary.nodeCount} ${summary.nodeCount === 1 ? 'tópico' : 'tópicos'} · ${pct}`;
          ctx.font = `500 ${metaFont}px "IBM Plex Mono", monospace`;
          const metaW = ctx.measureText(metaText).width;
          const my = labelY + fontSize * 1.15;
          ctx.fillStyle = 'rgba(7, 9, 14, 0.78)';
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
    const hit = hitTestNode(world.x, world.y, dataRef.current.nodes, cameraRef.current.zoom);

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
      const nextZoom = Math.max(0.24, Math.min(2.8, pinchRef.current.zoom * (dist / Math.max(1, pinchRef.current.dist))));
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

    const hit = hitTestNode(world.x, world.y, dataRef.current.nodes, cameraRef.current.zoom);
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
        const hit = hitTestNode(world.x, world.y, dataRef.current.nodes, cameraRef.current.zoom);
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
    const nextZoom = Math.max(0.24, Math.min(2.8, cameraRef.current.zoom * factor));
    cameraRef.current.zoom = nextZoom;

    const after = screenToWorld(local.x, local.y, cameraRef.current, width, height);
    cameraRef.current.x += before.x - after.x;
    cameraRef.current.y += before.y - after.y;
    requestDrawRef.current();
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const local = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const { width, height } = sizeRef.current;
    const world = screenToWorld(local.x, local.y, cameraRef.current, width, height);

    const hit = hitTestNode(world.x, world.y, dataRef.current.nodes, cameraRef.current.zoom);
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
      className="relative h-full w-full overflow-hidden bg-[#07090E] touch-none select-none"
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
