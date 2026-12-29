/* ------------------------------------------------------------------ */
/*  Coleção expandida de skins procedurais de astros (até 10/nível)   */
/* ------------------------------------------------------------------ */

export interface SkinHelpers {
  rgba: (hex: string, alpha: number) => string;
  makePrng: (seed?: string | number) => () => number;
  traceStar: (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    points: number,
    outerR: number,
    innerR: number,
    rotation?: number
  ) => void;
  drawAtmosphereRim: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    rgb: string,
    intensity?: number
  ) => void;
  drawCinematicTerminator: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    options?: {
      rimRgb?: string;
      duskRgb?: string;
      nightAlpha?: number;
      rimStrength?: number;
    }
  ) => void;
  drawSolarGranulation: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    rand: () => number,
    hotRgb: string,
    coolRgb: string
  ) => void;
  drawMoonCrater: (ctx: CanvasRenderingContext2D, cx: number, cy: number, cr: number) => void;
}

/* ================================================================== */
/*  SISTEMAS SOLARES EXTRAS (5 novos -> 10 no total)                  */
/* ================================================================== */
export function drawExtraSystemSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string,
  bgColor: string,
  seed: string | number | undefined,
  h: SkinHelpers
): boolean {
  const rand = h.makePrng(seed ?? `sys-${skin}`);

  if (skin === 'emerald_nebula') {
    const corona = ctx.createRadialGradient(x, y, r * 0.65, x, y, r * 1.72);
    corona.addColorStop(0, 'rgba(167, 243, 208, 0.56)');
    corona.addColorStop(0.32, 'rgba(20, 184, 166, 0.28)');
    corona.addColorStop(0.66, 'rgba(15, 118, 110, 0.12)');
    corona.addColorStop(1, 'rgba(15, 118, 110, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.72, 0, Math.PI * 2);
    ctx.fill();

    // Véus ionizados verde-turquesa ao redor do berçário estelar
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.28)';
    ctx.lineWidth = Math.max(1.2, r * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.44, r * 1.18, 0.2, 0.25, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.2)';
    ctx.lineWidth = Math.max(0.8, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.58, r * 1.32, -0.5, 1.1, Math.PI * 2.45);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(x - r * 0.14, y - r * 0.14, r * 0.05, x, y, r * 1.02);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.28, '#CCFBF1');
    grad.addColorStop(0.62, '#14B8A6');
    grad.addColorStop(0.88, '#0F766E');
    grad.addColorStop(1, '#042F2E');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    h.drawSolarGranulation(ctx, x, y, r, rand, '204, 251, 241', '6, 78, 59');
    ctx.restore();
    return true;
  }

  if (skin === 'violet_hypergiant') {
    const corona = ctx.createRadialGradient(x, y, r * 0.68, x, y, r * 1.74);
    corona.addColorStop(0, 'rgba(245, 208, 254, 0.6)');
    corona.addColorStop(0.32, 'rgba(192, 132, 252, 0.3)');
    corona.addColorStop(0.66, 'rgba(126, 34, 206, 0.12)');
    corona.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.74, 0, Math.PI * 2);
    ctx.fill();

    // Arco de vento estelar (bow shock)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.65);
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.4)';
    ctx.lineWidth = Math.max(1.2, r * 0.075);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.32, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(250, 232, 255, 0.32)';
    ctx.lineWidth = Math.max(0.7, r * 0.032);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24, -Math.PI * 0.32, Math.PI * 0.32);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(x - r * 0.12, y - r * 0.16, r * 0.04, x, y, r * 1.02);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.28, '#F5D0FE');
    grad.addColorStop(0.62, '#A855F7');
    grad.addColorStop(0.88, '#581C87');
    grad.addColorStop(1, '#1E0836');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    h.drawSolarGranulation(ctx, x, y, r, rand, '250, 232, 255', '76, 29, 149');
    ctx.restore();
    return true;
  }

  if (skin === 'binary_sun') {
    // Aura combinada dourada + azul-ciano
    const auraGold = ctx.createRadialGradient(x - r * 0.32, y - r * 0.14, r * 0.1, x - r * 0.25, y - r * 0.1, r * 1.48);
    auraGold.addColorStop(0, 'rgba(254, 240, 138, 0.54)');
    auraGold.addColorStop(0.55, 'rgba(245, 158, 11, 0.18)');
    auraGold.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = auraGold;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    const auraBlue = ctx.createRadialGradient(x + r * 0.34, y + r * 0.16, r * 0.08, x + r * 0.26, y + r * 0.1, r * 1.38);
    auraBlue.addColorStop(0, 'rgba(186, 230, 253, 0.5)');
    auraBlue.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
    auraBlue.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = auraBlue;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    // Fundo espacial interno com redemoinho de gás
    ctx.fillStyle = bgColor === '#000000' ? '#050814' : '#090F22';
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Ponte de plasma (lóbulo de Roche) entre as estrelas binárias
    const bridge = ctx.createLinearGradient(x - r * 0.42, y - r * 0.18, x + r * 0.42, y + r * 0.22);
    bridge.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
    bridge.addColorStop(0.5, 'rgba(255, 255, 255, 0.85)');
    bridge.addColorStop(1, 'rgba(56, 189, 248, 0.72)');
    ctx.strokeStyle = bridge;
    ctx.lineWidth = Math.max(2.2, r * 0.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.34, y - r * 0.14);
    ctx.quadraticCurveTo(x, y + r * 0.22, x + r * 0.34, y + r * 0.16);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // Estrela primária dourada
    const p1x = x - r * 0.32;
    const p1y = y - r * 0.12;
    const g1 = ctx.createRadialGradient(p1x - r * 0.08, p1y - r * 0.08, r * 0.03, p1x, p1y, r * 0.52);
    g1.addColorStop(0, '#FFFBEB');
    g1.addColorStop(0.45, '#FDE047');
    g1.addColorStop(0.84, '#EA580C');
    g1.addColorStop(1, 'rgba(124, 45, 18, 0)');
    ctx.fillStyle = g1;
    ctx.beginPath();
    ctx.arc(p1x, p1y, r * 0.52, 0, Math.PI * 2);
    ctx.fill();

    // Estrela secundária azul-branca
    const p2x = x + r * 0.34;
    const p2y = y + r * 0.16;
    const g2 = ctx.createRadialGradient(p2x - r * 0.06, p2y - r * 0.06, r * 0.02, p2x, p2y, r * 0.42);
    g2.addColorStop(0, '#FFFFFF');
    g2.addColorStop(0.42, '#BAE6FD');
    g2.addColorStop(0.82, '#0284C7');
    g2.addColorStop(1, 'rgba(12, 74, 110, 0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.arc(p2x, p2y, r * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // Anel orbital fino interno
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
    ctx.lineWidth = Math.max(0.7, r * 0.028);
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.78, r * 0.36, 0.35, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
    return true;
  }

  if (skin === 'white_giant') {
    const corona = ctx.createRadialGradient(x, y, r * 0.72, x, y, r * 1.72);
    corona.addColorStop(0, 'rgba(255, 255, 255, 0.66)');
    corona.addColorStop(0.32, 'rgba(226, 232, 240, 0.28)');
    corona.addColorStop(0.68, 'rgba(148, 163, 184, 0.1)');
    corona.addColorStop(1, 'rgba(148, 163, 184, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.72, 0, Math.PI * 2);
    ctx.fill();

    // Anel equatorial sedoso
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.2);
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.34)';
    ctx.lineWidth = Math.max(0.9, r * 0.045);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.48, r * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(x - r * 0.14, y - r * 0.14, r * 0.04, x, y, r * 1.02);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.45, '#F8FAFC');
    grad.addColorStop(0.76, '#CBD5E1');
    grad.addColorStop(0.94, '#64748B');
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    h.drawSolarGranulation(ctx, x, y, r, rand, '255, 255, 255', '100, 116, 139');
    ctx.restore();
    return true;
  }

  if (skin === 'crimson_supergiant') {
    const corona = ctx.createRadialGradient(x, y, r * 0.66, x, y, r * 1.74);
    corona.addColorStop(0, 'rgba(251, 146, 60, 0.56)');
    corona.addColorStop(0.36, 'rgba(220, 38, 38, 0.28)');
    corona.addColorStop(0.7, 'rgba(127, 29, 29, 0.12)');
    corona.addColorStop(1, 'rgba(69, 10, 10, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.74, 0, Math.PI * 2);
    ctx.fill();

    // Duas erupções suaves assimétricas de poeira quente
    for (let i = 0; i < 2; i++) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(i === 0 ? 0.55 : -2.25);
      ctx.fillStyle = 'rgba(234, 88, 12, 0.24)';
      ctx.beginPath();
      ctx.ellipse(r * 0.92, 0, r * 0.36, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(x - r * 0.1, y - r * 0.12, r * 0.04, x, y, r * 1.04);
    grad.addColorStop(0, '#FEF3C7');
    grad.addColorStop(0.24, '#FB923C');
    grad.addColorStop(0.56, '#DC2626');
    grad.addColorStop(0.84, '#7F1D1D');
    grad.addColorStop(1, '#2B0707');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Grandes células convectivas estilo Betelgeuse
    for (let c = 0; c < 6; c++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 0.52 * r;
      const cr = r * (0.18 + rand() * 0.18);
      ctx.fillStyle = c % 2 === 0 ? 'rgba(253, 186, 116, 0.22)' : 'rgba(69, 10, 10, 0.32)';
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, cr, cr * 0.78, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    h.drawSolarGranulation(ctx, x, y, r, rand, '254, 215, 170', '69, 10, 10');
    ctx.restore();
    return true;
  }

  return false;
}

/* ================================================================== */
/*  PLANETAS EXTRAS (5 novos -> 10 no total)                          */
/* ================================================================== */
export function drawExtraPlanetSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string,
  _masteryColor: string,
  bgColor: string,
  seed: string | number | undefined,
  h: SkinHelpers
): boolean {
  const rand = h.makePrng(seed ?? `planet-${skin}`);

  if (skin === 'lava_world') {
    h.drawAtmosphereRim(ctx, x, y, r, '249, 115, 22', 0.4);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const base = ctx.createRadialGradient(x - r * 0.28, y - r * 0.28, r * 0.08, x, y, r * 1.04);
    base.addColorStop(0, '#572818');
    base.addColorStop(0.5, '#27120E');
    base.addColorStop(1, '#0C0605');
    ctx.fillStyle = base;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Rios de lava incandescente cruzando placas basálticas
    const cracks: Array<Array<[number, number]>> = [
      [[-0.78, -0.2], [-0.28, -0.05], [0.18, 0.28], [0.76, 0.14]],
      [[-0.36, -0.78], [-0.2, -0.18], [-0.46, 0.56]],
      [[0.16, -0.68], [0.18, -0.04], [0.58, -0.34]],
      [[-0.12, 0.24], [0.08, 0.68], [0.46, 0.74]],
    ];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const pts of cracks) {
      ctx.beginPath();
      ctx.moveTo(x + pts[0][0] * r, y + pts[0][1] * r);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(x + pts[i][0] * r, y + pts[i][1] * r);
      }
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.52)';
      ctx.lineWidth = Math.max(2.2, r * 0.12);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
      ctx.lineWidth = Math.max(0.8, r * 0.042);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';

    // Dois lagos incandescentes
    for (const [lx, ly, lr] of [
      [-0.22, -0.06, 0.15],
      [0.24, 0.26, 0.11],
    ]) {
      const pool = ctx.createRadialGradient(x + lx * r, y + ly * r, 0, x + lx * r, y + ly * r, r * lr);
      pool.addColorStop(0, '#FEF08A');
      pool.addColorStop(0.55, '#F97316');
      pool.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.arc(x + lx * r, y + ly * r, r * lr, 0, Math.PI * 2);
      ctx.fill();
    }

    h.drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '251, 146, 60',
      nightAlpha: 0.62,
      rimStrength: 0.3,
    });
    ctx.restore();
    return true;
  }

  if (skin === 'desert_dune') {
    h.drawAtmosphereRim(ctx, x, y, r, '253, 186, 116', 0.32);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.06, x, y, r * 1.05);
    grad.addColorStop(0, '#FDE68A');
    grad.addColorStop(0.32, '#E09F65');
    grad.addColorStop(0.68, '#B45309');
    grad.addColorStop(1, '#3D1B09');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Dunas e planaltos ocres em faixas
    ctx.fillStyle = 'rgba(120, 53, 15, 0.32)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(
        x + (rand() - 0.5) * 0.36 * r,
        y + (-0.42 + i * 0.28) * r,
        r * (0.48 + rand() * 0.25),
        r * 0.085,
        -0.15,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Grande cânion longitudinal
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.62)';
    ctx.lineWidth = Math.max(1.4, r * 0.07);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.44, y + r * 0.08);
    ctx.quadraticCurveTo(x - r * 0.04, y + r * 0.2, x + r * 0.46, y - r * 0.04);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // Pequena calota polar arenosa-gelo
    ctx.fillStyle = 'rgba(255, 247, 237, 0.62)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.04, y - r * 0.9, r * 0.38, r * 0.14, -0.05, 0, Math.PI * 2);
    ctx.fill();

    h.drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '254, 215, 170',
      duskRgb: '234, 88, 12',
      nightAlpha: 0.84,
      rimStrength: 0.3,
    });
    ctx.restore();
    return true;
  }

  if (skin === 'oceanic_reef') {
    h.drawAtmosphereRim(ctx, x, y, r, '45, 212, 191', 0.42);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const sea = ctx.createRadialGradient(x - r * 0.34, y - r * 0.3, r * 0.06, x, y, r * 1.04);
    sea.addColorStop(0, '#5EEAD4');
    sea.addColorStop(0.32, '#0D9488');
    sea.addColorStop(0.68, '#115E59');
    sea.addColorStop(1, '#042022');
    ctx.fillStyle = sea;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Atóis e recifes turquesa luminosos
    for (let i = 0; i < 4; i++) {
      const ax = x + (rand() - 0.5) * 0.85 * r;
      const ay = y + (rand() - 0.5) * 0.72 * r;
      const ar = r * (0.1 + rand() * 0.1);
      ctx.fillStyle = 'rgba(153, 246, 228, 0.32)';
      ctx.beginPath();
      ctx.ellipse(ax, ay, ar * 1.35, ar * 0.8, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(204, 251, 241, 0.45)';
      ctx.lineWidth = Math.max(0.6, r * 0.025);
      ctx.stroke();
    }

    // Grande ciclone branco espiralado
    ctx.save();
    ctx.translate(x - r * 0.18, y - r * 0.14);
    ctx.strokeStyle = 'rgba(240, 253, 250, 0.55)';
    ctx.lineWidth = Math.max(1.1, r * 0.065);
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 2; arm++) {
      ctx.rotate(Math.PI);
      ctx.beginPath();
      ctx.arc(r * 0.06, 0, r * 0.22, 0.2, Math.PI * 1.1);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    h.drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '153, 246, 228',
      nightAlpha: 0.84,
      rimStrength: 0.42,
    });
    ctx.restore();
    return true;
  }

  if (skin === 'amethyst_ringed') {
    // Metade traseira dos anéis cristalinos violeta
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.28);

    ctx.strokeStyle = 'rgba(216, 180, 254, 0.48)';
    ctx.lineWidth = Math.max(1.7, r * 0.13);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.38, r * 0.36, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(165, 243, 252, 0.34)';
    ctx.lineWidth = Math.max(1, r * 0.085);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.62, r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Sombra do planeta sobre o anel traseiro
    ctx.strokeStyle = 'rgba(6, 4, 16, 0.72)';
    ctx.lineWidth = Math.max(2.6, r * 0.32);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.48, r * 0.385, 0, Math.PI * 1.62, Math.PI * 1.96);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.28);
    const grad = ctx.createLinearGradient(0, -r, 0, r);
    grad.addColorStop(0, '#2E1065');
    grad.addColorStop(0.2, '#7E22CE');
    grad.addColorStop(0.38, '#C084FC');
    grad.addColorStop(0.52, '#F3E8FF');
    grad.addColorStop(0.66, '#9333EA');
    grad.addColorStop(0.84, '#581C87');
    grad.addColorStop(1, '#1A0B2E');
    ctx.fillStyle = grad;
    ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);

    ctx.fillStyle = 'rgba(18, 8, 34, 0.3)';
    ctx.fillRect(-r, r * 0.02, r * 2, r * 0.13);
    ctx.restore();

    h.drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '233, 213, 255',
      nightAlpha: 0.85,
      rimStrength: 0.32,
    });
    ctx.restore();
    return true;
  }

  if (skin === 'cyber_grid') {
    h.drawAtmosphereRim(ctx, x, y, r, '56, 189, 248', 0.36);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const base = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.06, x, y, r * 1.05);
    base.addColorStop(0, '#1E3A5F');
    base.addColorStop(0.45, '#0F172A');
    base.addColorStop(1, bgColor === '#000000' ? '#020408' : '#050811');
    ctx.fillStyle = base;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Malhas urbanas noturnas iluminadas em ouro e ciano
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
    ctx.lineWidth = Math.max(0.6, r * 0.025);
    const hubs: Array<[number, number]> = [
      [-0.4, -0.18],
      [-0.1, 0.12],
      [0.28, -0.22],
      [0.36, 0.24],
      [-0.24, 0.42],
      [0.06, -0.44],
    ];
    for (let i = 0; i < hubs.length; i++) {
      const [hx, hy] = hubs[i];
      for (let j = i + 1; j < hubs.length; j++) {
        const [jx, jy] = hubs[j];
        if (Math.hypot(hx - jx, hy - jy) < 0.65) {
          ctx.beginPath();
          ctx.moveTo(x + hx * r, y + hy * r);
          ctx.quadraticCurveTo(x + (hx + jx) * 0.42 * r, y + (hy + jy) * 0.42 * r, x + jx * r, y + jy * r);
          ctx.stroke();
        }
      }
    }

    for (const [hx, hy] of hubs) {
      const glow = ctx.createRadialGradient(x + hx * r, y + hy * r, 0, x + hx * r, y + hy * r, r * 0.16);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
      glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.34)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x + hx * r, y + hy * r, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fina névoa atmosférica superior
    ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.14, y - r * 0.36, r * 0.56, r * 0.08, -0.22, 0, Math.PI * 2);
    ctx.fill();

    h.drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '125, 211, 252',
      nightAlpha: 0.72,
      rimStrength: 0.4,
    });
    ctx.restore();
    return true;
  }

  return false;
}

export function drawExtraPlanetOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string
): boolean {
  if (skin === 'amethyst_ringed') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.28);

    ctx.strokeStyle = 'rgba(233, 213, 255, 0.78)';
    ctx.lineWidth = Math.max(1.7, r * 0.13);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.38, r * 0.36, 0, 0.04, Math.PI - 0.04);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(186, 230, 253, 0.56)';
    ctx.lineWidth = Math.max(1, r * 0.085);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.62, r * 0.42, 0, 0.03, Math.PI - 0.03);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = Math.max(0.6, r * 0.028);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.44, r * 0.375, 0, 0.28, Math.PI * 0.74);
    ctx.stroke();

    ctx.restore();
    return true;
  }
  return false;
}

/* ================================================================== */
/*  LUAS EXTRAS (5 novos -> 10 no total)                              */
/* ================================================================== */
export function drawExtraMoonSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string,
  _bgColor: string,
  seed: string | number | undefined,
  h: SkinHelpers
): boolean {
  const rand = h.makePrng(seed ?? `moon-${skin}`);

  if (skin === 'blood_moon') {
    h.drawAtmosphereRim(ctx, x, y, r, '220, 38, 38', 0.38);
  } else if (skin === 'titan_haze') {
    h.drawAtmosphereRim(ctx, x, y, r, '245, 158, 11', 0.42);
  } else if (skin === 'amethyst_crystal') {
    h.drawAtmosphereRim(ctx, x, y, r, '192, 132, 252', 0.3);
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();

  if (skin === 'blood_moon') {
    const grad = ctx.createRadialGradient(x - r * 0.34, y - r * 0.34, r * 0.06, x, y, r * 1.04);
    grad.addColorStop(0, '#FCA5A5');
    grad.addColorStop(0.32, '#DC2626');
    grad.addColorStop(0.7, '#7F1D1D');
    grad.addColorStop(1, '#1F0505');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    ctx.fillStyle = 'rgba(69, 10, 10, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.22, y + r * 0.14, r * 0.34, r * 0.24, 0.3, 0, Math.PI * 2);
    ctx.fill();

    h.drawMoonCrater(ctx, x - r * 0.3, y - r * 0.2, r * 0.17);
    h.drawMoonCrater(ctx, x + r * 0.16, y + r * 0.3, r * 0.15);
    h.drawMoonCrater(ctx, x + r * 0.28, y - r * 0.26, r * 0.11);

    h.drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '251, 146, 60',
      nightAlpha: 0.78,
      rimStrength: 0.34,
    });
    ctx.restore();
    return true;
  }

  if (skin === 'titan_haze') {
    const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.06, x, y, r * 1.04);
    grad.addColorStop(0, '#FEF08A');
    grad.addColorStop(0.38, '#F59E0B');
    grad.addColorStop(0.74, '#B45309');
    grad.addColorStop(1, '#451A03');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Mares de hidrocarboneto sob a bruma dourada
    ctx.fillStyle = 'rgba(69, 26, 3, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.2, y + r * 0.12, r * 0.36, r * 0.2, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + r * 0.28, y - r * 0.18, r * 0.26, r * 0.16, 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Camadas suaves de névoa atmosférica
    ctx.fillStyle = 'rgba(254, 243, 199, 0.22)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(x + (rand() - 0.5) * 0.28 * r, y + (-0.32 + i * 0.3) * r, r * 0.68, r * 0.08, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    h.drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '253, 224, 71',
      nightAlpha: 0.78,
      rimStrength: 0.42,
    });
    ctx.restore();
    return true;
  }

  if (skin === 'jade_moon') {
    const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.06, x, y, r * 1.04);
    grad.addColorStop(0, '#A7F3D0');
    grad.addColorStop(0.42, '#10B981');
    grad.addColorStop(0.76, '#065F46');
    grad.addColorStop(1, '#022C22');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Veios minerais prateados-menta
    ctx.strokeStyle = 'rgba(209, 250, 229, 0.46)';
    ctx.lineWidth = Math.max(0.7, r * 0.042);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.72, y + r * 0.14);
    ctx.quadraticCurveTo(x - r * 0.12, y - r * 0.22, x + r * 0.64, y + r * 0.28);
    ctx.stroke();

    h.drawMoonCrater(ctx, x - r * 0.26, y - r * 0.26, r * 0.16);
    h.drawMoonCrater(ctx, x + r * 0.24, y + r * 0.22, r * 0.18);

    h.drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '167, 243, 208',
      nightAlpha: 0.82,
      rimStrength: 0.3,
    });
    ctx.restore();
    return true;
  }

  if (skin === 'amethyst_crystal') {
    const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.06, x, y, r * 1.04);
    grad.addColorStop(0, '#F3E8FF');
    grad.addColorStop(0.42, '#A855F7');
    grad.addColorStop(0.78, '#581C87');
    grad.addColorStop(1, '#1E0A33');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    h.drawMoonCrater(ctx, x - r * 0.28, y - r * 0.18, r * 0.17);
    h.drawMoonCrater(ctx, x + r * 0.22, y + r * 0.28, r * 0.15);
    h.drawMoonCrater(ctx, x + r * 0.18, y - r * 0.34, r * 0.11);

    // Reflexos cristalinos lilás
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 4; i++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 0.56 * r;
      h.traceStar(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, 4, r * 0.1, r * 0.03);
      ctx.fill();
    }

    h.drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '233, 213, 255',
      nightAlpha: 0.82,
      rimStrength: 0.36,
    });
    ctx.restore();
    return true;
  }

  if (skin === 'gold_relic') {
    const grad = ctx.createRadialGradient(x - r * 0.34, y - r * 0.34, r * 0.06, x, y, r * 1.04);
    grad.addColorStop(0, '#FFFBEB');
    grad.addColorStop(0.36, '#FCD34D');
    grad.addColorStop(0.72, '#B45309');
    grad.addColorStop(1, '#2D1606');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Sulcos geométricos antigos gravados
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.45)';
    ctx.lineWidth = Math.max(0.8, r * 0.04);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y);
    ctx.lineTo(x + r * 0.8, y);
    ctx.stroke();

    h.drawMoonCrater(ctx, x - r * 0.24, y - r * 0.24, r * 0.15);
    h.drawMoonCrater(ctx, x + r * 0.24, y + r * 0.24, r * 0.15);

    h.drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '254, 240, 138',
      nightAlpha: 0.8,
      rimStrength: 0.34,
    });
    ctx.restore();
    return true;
  }

  ctx.restore();
  return false;
}

/* ================================================================== */
/*  ESTRELAS EXTRAS (6 novas -> 10 no total)                          */
/* ================================================================== */
export function drawExtraStarOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string,
  masteryColor: string,
  h: SkinHelpers
): boolean {
  if (skin === 'north_star') {
    ctx.save();
    ctx.translate(x, y);

    // Anel sutil de bússola celeste
    ctx.strokeStyle = h.rgba(masteryColor, 0.44);
    ctx.lineWidth = Math.max(0.8, r * 0.045);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // Cruz principal alongada (estrela do norte)
    ctx.fillStyle = h.rgba(masteryColor, 0.92);
    h.traceStar(ctx, 0, 0, 4, r * 1.12, r * 0.11);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    h.traceStar(ctx, 0, 0, 4, r * 0.86, r * 0.075);
    ctx.fill();
    // Raios diagonais menores
    ctx.fillStyle = h.rgba(masteryColor, 0.75);
    h.traceStar(ctx, 0, 0, 4, r * 0.56, r * 0.09, Math.PI / 4);
    ctx.fill();
    ctx.restore();
    return true;
  }

  if (skin === 'nebula_bloom') {
    ctx.save();
    ctx.translate(x, y);
    const petals = 6;
    for (let i = 0; i < petals; i++) {
      ctx.save();
      ctx.rotate((i / petals) * Math.PI * 2);
      const pg = ctx.createRadialGradient(r * 0.28, 0, 0, r * 0.34, 0, r * 0.56);
      pg.addColorStop(0, '#FFFFFF');
      pg.addColorStop(0.35, h.rgba(masteryColor, 0.65));
      pg.addColorStop(0.8, i % 2 === 0 ? 'rgba(244, 114, 182, 0.28)' : 'rgba(125, 211, 252, 0.28)');
      pg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(r * 0.32, 0, r * 0.52, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.36);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(1, h.rgba(masteryColor, 0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return true;
  }

  if (skin === 'prism') {
    ctx.save();
    ctx.translate(x, y);
    const outer = r * 0.82;
    const pts = [
      [0, -outer],
      [outer * 0.68, 0],
      [0, outer],
      [-outer * 0.68, 0],
    ];
    const facetColors = [
      'rgba(255, 255, 255, 0.92)',
      'rgba(103, 232, 249, 0.82)',
      'rgba(167, 139, 250, 0.82)',
      h.rgba(masteryColor, 0.85),
    ];
    for (let i = 0; i < 4; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % 4];
      ctx.fillStyle = facetColors[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = Math.max(0.7, r * 0.045);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (skin === 'comet_spark') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.58);
    // Cauda luminosa curvada
    const tail = ctx.createLinearGradient(0, 0, -r * 1.45, 0);
    tail.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    tail.addColorStop(0.32, h.rgba(masteryColor, 0.62));
    tail.addColorStop(1, h.rgba(masteryColor, 0));
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.16);
    ctx.quadraticCurveTo(-r * 0.68, -r * 0.28, -r * 1.45, -r * 0.02);
    ctx.quadraticCurveTo(-r * 0.68, r * 0.26, 0, r * 0.16);
    ctx.closePath();
    ctx.fill();

    // Cabeça estelar brilhante
    h.traceStar(ctx, 0, 0, 4, r * 0.72, r * 0.14);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.fillStyle = h.rgba(masteryColor, 0.75);
    h.traceStar(ctx, 0, 0, 4, r * 0.42, r * 0.1, Math.PI / 4);
    ctx.fill();
    ctx.restore();
    return true;
  }

  if (skin === 'halo_ring') {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = h.rgba(masteryColor, 0.65);
    ctx.lineWidth = Math.max(0.85, r * 0.055);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.04, r * 0.34, -0.45, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = Math.max(0.7, r * 0.04);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92, r * 0.3, 0.58, 0, Math.PI * 2);
    ctx.stroke();

    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.55);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.5, h.rgba(masteryColor, 0.85));
    core.addColorStop(1, h.rgba(masteryColor, 0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return true;
  }

  if (skin === 'constellation_node') {
    ctx.save();
    ctx.translate(x, y);
    const pts: Array<[number, number, number]> = [
      [-r * 0.34, -r * 0.22, r * 0.34],
      [r * 0.36, -r * 0.14, r * 0.24],
      [r * 0.02, r * 0.38, r * 0.28],
    ];
    ctx.strokeStyle = h.rgba(masteryColor, 0.65);
    ctx.lineWidth = Math.max(0.8, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.closePath();
    ctx.stroke();

    for (const [px, py, sr] of pts) {
      h.traceStar(ctx, px, py, 4, sr, sr * 0.28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  return false;
}

/* ================================================================== */
/*  ANÃS BRANCAS EXTRAS (6 novas -> 10 no total)                      */
/* ================================================================== */
export function drawExtraWhiteDwarfSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string,
  _bgColor: string,
  seed: string | number | undefined,
  h: SkinHelpers
): boolean {
  const rand = h.makePrng(seed ?? `wd-${skin}`);

  if (skin === 'helix_veil') {
    const outer = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.9);
    outer.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
    outer.addColorStop(0.32, 'rgba(34, 211, 238, 0.42)');
    outer.addColorStop(0.66, 'rgba(244, 63, 94, 0.3)');
    outer.addColorStop(1, 'rgba(136, 19, 55, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Anel característico da Nebulosa de Hélice
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.3);
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.46)';
    ctx.lineWidth = Math.max(1.8, r * 0.16);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.48, r * 1.24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.4)';
    ctx.lineWidth = Math.max(1.1, r * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.26, r * 1.06, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    const grad = ctx.createRadialGradient(x, y, r * 0.04, x, y, r);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.45, '#CFFAFE');
    grad.addColorStop(0.78, '#0891B2');
    grad.addColorStop(1, '#164E63');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    return true;
  }

  if (skin === 'helium_pearl') {
    const aura = ctx.createRadialGradient(x, y, r * 0.65, x, y, r * 1.72);
    aura.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    aura.addColorStop(0.35, 'rgba(249, 168, 212, 0.28)');
    aura.addColorStop(0.7, 'rgba(186, 230, 253, 0.18)');
    aura.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    const pearl = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.06, x, y, r * 1.06);
    pearl.addColorStop(0, '#FFFFFF');
    pearl.addColorStop(0.38, '#FDF2F8');
    pearl.addColorStop(0.68, '#C4B5FD');
    pearl.addColorStop(0.9, '#7DD3FC');
    pearl.addColorStop(1, '#1E293B');
    ctx.fillStyle = pearl;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = Math.max(0.7, r * 0.04);
    ctx.beginPath();
    ctx.arc(x - r * 0.1, y - r * 0.1, r * 0.68, -2.4, -0.35);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (skin === 'rose_dwarf') {
    const aura = ctx.createRadialGradient(x, y, r * 0.65, x, y, r * 1.78);
    aura.addColorStop(0, 'rgba(255, 241, 242, 0.72)');
    aura.addColorStop(0.35, 'rgba(244, 114, 182, 0.34)');
    aura.addColorStop(0.72, 'rgba(190, 24, 93, 0.12)');
    aura.addColorStop(1, 'rgba(131, 24, 67, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.78, 0, Math.PI * 2);
    ctx.fill();

    // Lóbulos bipolares rosados sutis
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.4);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.18)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.7, 0, r * 0.65, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.7, 0, r * 0.65, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    const grad = ctx.createRadialGradient(x - r * 0.1, y - r * 0.1, r * 0.04, x, y, r * 1.02);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.38, '#FFE4E6');
    grad.addColorStop(0.72, '#F472B6');
    grad.addColorStop(0.95, '#9D174D');
    grad.addColorStop(1, '#3B0724');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    return true;
  }

  if (skin === 'emerald_shell') {
    const aura = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.82);
    aura.addColorStop(0, 'rgba(236, 253, 245, 0.7)');
    aura.addColorStop(0.36, 'rgba(52, 211, 153, 0.34)');
    aura.addColorStop(0.72, 'rgba(13, 148, 136, 0.14)');
    aura.addColorStop(1, 'rgba(4, 47, 46, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.82, 0, Math.PI * 2);
    ctx.fill();

    // Concha dupla verde-água
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.38)';
    ctx.lineWidth = Math.max(1, r * 0.065);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.25)';
    ctx.lineWidth = Math.max(0.8, r * 0.045);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.56, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    const grad = ctx.createRadialGradient(x, y, r * 0.04, x, y, r);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.4, '#D1FAE5');
    grad.addColorStop(0.74, '#10B981');
    grad.addColorStop(1, '#064E3B');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    return true;
  }

  if (skin === 'accreting_wd') {
    const aura = ctx.createRadialGradient(x, y, r * 0.55, x, y, r * 1.85);
    aura.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    aura.addColorStop(0.36, 'rgba(125, 211, 252, 0.32)');
    aura.addColorStop(0.68, 'rgba(245, 158, 11, 0.16)');
    aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.85, 0, Math.PI * 2);
    ctx.fill();

    // Disco traseiro fino azul-dourado
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.28);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
    ctx.lineWidth = Math.max(1.5, r * 0.13);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.56, r * 0.32, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    const grad = ctx.createRadialGradient(x - r * 0.1, y - r * 0.1, r * 0.04, x, y, r);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.45, '#E0F2FE');
    grad.addColorStop(0.8, '#38BDF8');
    grad.addColorStop(1, '#0C4A6E');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    return true;
  }

  if (skin === 'frost_ember') {
    const aura = ctx.createRadialGradient(x, y, r * 0.65, x, y, r * 1.65);
    aura.addColorStop(0, 'rgba(226, 232, 240, 0.54)');
    aura.addColorStop(0.42, 'rgba(148, 163, 184, 0.2)');
    aura.addColorStop(1, 'rgba(71, 85, 105, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    const grad = ctx.createRadialGradient(x - r * 0.18, y - r * 0.18, r * 0.04, x, y, r);
    grad.addColorStop(0, '#F8FAFC');
    grad.addColorStop(0.4, '#CBD5E1');
    grad.addColorStop(0.75, '#475569');
    grad.addColorStop(1, '#0F172A');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Finos cristais de gelo cinzento
    for (let i = 0; i < 5; i++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 0.55 * r;
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.4)';
      ctx.lineWidth = Math.max(0.6, r * 0.025);
      h.traceStar(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, 6, r * 0.16, r * 0.07);
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  return false;
}

export function drawExtraWhiteDwarfOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string,
  h: SkinHelpers
): boolean {
  if (skin === 'accreting_wd') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.28);
    ctx.strokeStyle = 'rgba(254, 249, 195, 0.85)';
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.56, r * 0.32, 0, 0.04, Math.PI - 0.04);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
    ctx.lineWidth = Math.max(0.7, r * 0.04);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.38, r * 0.27, 0, 0.12, Math.PI - 0.12);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (
    skin === 'helix_veil' ||
    skin === 'helium_pearl' ||
    skin === 'rose_dwarf' ||
    skin === 'emerald_shell' ||
    skin === 'frost_ember'
  ) {
    ctx.save();
    ctx.translate(x, y);
    const tint =
      skin === 'rose_dwarf'
        ? 'rgba(253, 242, 248, 0.74)'
        : skin === 'emerald_shell'
          ? 'rgba(209, 250, 229, 0.76)'
          : skin === 'frost_ember'
            ? 'rgba(226, 232, 240, 0.65)'
            : 'rgba(240, 249, 255, 0.78)';
    const spikeLen = skin === 'frost_ember' ? r * 1.48 : r * 1.66;
    const spikeGrad = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, spikeLen);
    spikeGrad.addColorStop(0, 'rgba(255,255,255,0)');
    spikeGrad.addColorStop(0.28, tint);
    spikeGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = spikeGrad;
    h.traceStar(ctx, 0, 0, 4, spikeLen, r * 0.06);
    ctx.fill();
    ctx.restore();
    return true;
  }

  return false;
}

/* ================================================================== */
/*  ESTRELAS DE NÊUTRONS EXTRAS (6 novas -> 10 no total)              */
/* ================================================================== */
export function drawExtraNeutronStarSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string,
  bgColor: string,
  seed: string | number | undefined,
  h: SkinHelpers
): boolean {
  const rand = h.makePrng(seed ?? `ns-${skin}`);

  if (skin === 'crab_nebula') {
    const aura = ctx.createRadialGradient(x, y, r * 0.35, x, y, r * 1.92);
    aura.addColorStop(0, 'rgba(204, 251, 241, 0.78)');
    aura.addColorStop(0.35, 'rgba(45, 212, 191, 0.34)');
    aura.addColorStop(0.7, 'rgba(244, 63, 94, 0.14)');
    aura.addColorStop(1, 'rgba(13, 148, 136, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.92, 0, Math.PI * 2);
    ctx.fill();

    // Anéis concêntricos de vento pulsar (torus inclinado)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.48);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i === 0 ? 'rgba(153, 246, 228, 0.56)' : 'rgba(94, 234, 212, 0.28)';
      ctx.lineWidth = Math.max(0.9, r * (0.065 - i * 0.012));
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (1.28 + i * 0.22), r * (0.48 + i * 0.1), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    const core = ctx.createRadialGradient(x, y, r * 0.04, x, y, r);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.34, '#99F6E4');
    core.addColorStop(0.72, '#0D9488');
    core.addColorStop(1, '#042F2E');
    ctx.fillStyle = core;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    return true;
  }

  if (skin === 'gamma_burst' || skin === 'golden_dipole') {
    const isGamma = skin === 'gamma_burst';
    const tilt = isGamma ? -0.35 : 0.52;
    const beamRgb = isGamma ? '251, 113, 133' : '253, 224, 71';
    const outerRgb = isGamma ? '225, 29, 72' : '217, 119, 6';

    const aura = ctx.createRadialGradient(x, y, r * 0.35, x, y, r * 1.9);
    aura.addColorStop(0, `rgba(${beamRgb}, 0.62)`);
    aura.addColorStop(0.45, `rgba(${outerRgb}, 0.25)`);
    aura.addColorStop(1, `rgba(${outerRgb}, 0)`);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    for (const side of [-1, 1]) {
      ctx.strokeStyle = `rgba(${beamRgb}, 0.36)`;
      ctx.lineWidth = Math.max(0.8, r * 0.04);
      ctx.beginPath();
      ctx.ellipse(side * r * 0.72, 0, r * 0.72, r * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const jetLen = r * 2.1;
    const coneW = isGamma ? r * 0.3 : r * 0.18;
    const jg = ctx.createLinearGradient(0, -jetLen, 0, jetLen);
    jg.addColorStop(0, `rgba(${beamRgb}, 0)`);
    jg.addColorStop(0.24, `rgba(${beamRgb}, 0.48)`);
    jg.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
    jg.addColorStop(0.76, `rgba(${beamRgb}, 0.48)`);
    jg.addColorStop(1, `rgba(${beamRgb}, 0)`);
    ctx.fillStyle = jg;
    ctx.beginPath();
    ctx.moveTo(-coneW, -jetLen);
    ctx.lineTo(coneW, -jetLen);
    ctx.lineTo(r * 0.03, 0);
    ctx.lineTo(coneW, jetLen);
    ctx.lineTo(-coneW, jetLen);
    ctx.lineTo(-r * 0.03, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    const crust = ctx.createRadialGradient(x - r * 0.1, y - r * 0.1, r * 0.04, x, y, r);
    if (isGamma) {
      crust.addColorStop(0, '#FFFFFF');
      crust.addColorStop(0.28, '#FECDD3');
      crust.addColorStop(0.62, '#E11D48');
      crust.addColorStop(0.9, '#4C0519');
      crust.addColorStop(1, bgColor);
    } else {
      crust.addColorStop(0, '#FFFBEB');
      crust.addColorStop(0.3, '#FEF08A');
      crust.addColorStop(0.65, '#D97706');
      crust.addColorStop(0.92, '#78350F');
      crust.addColorStop(1, bgColor);
    }
    ctx.fillStyle = crust;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    return true;
  }

  if (skin === 'emerald_x') {
    const aura = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 1.85);
    aura.addColorStop(0, 'rgba(167, 243, 208, 0.72)');
    aura.addColorStop(0.4, 'rgba(16, 185, 129, 0.28)');
    aura.addColorStop(1, 'rgba(6, 78, 59, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.85, 0, Math.PI * 2);
    ctx.fill();

    // Disco de acreção compacto traseiro
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.24);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
    ctx.lineWidth = Math.max(2, r * 0.17);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.62, r * 0.32, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    const core = ctx.createRadialGradient(x, y, r * 0.04, x, y, r);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.32, '#A7F3D0');
    core.addColorStop(0.7, '#059669');
    core.addColorStop(1, '#022C22');
    ctx.fillStyle = core;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    return true;
  }

  if (skin === 'binary_pulsar') {
    const aura = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 1.9);
    aura.addColorStop(0, 'rgba(224, 231, 255, 0.64)');
    aura.addColorStop(0.45, 'rgba(99, 102, 241, 0.24)');
    aura.addColorStop(1, 'rgba(67, 56, 202, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Ondas gravitacionais espirais
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(199, 210, 254, 0.34)';
    ctx.lineWidth = Math.max(0.8, r * 0.042);
    for (let arm = 0; arm < 2; arm++) {
      ctx.beginPath();
      for (let t = 0; t <= 24; t++) {
        const ang = arm * Math.PI + t * 0.28;
        const rr = r * (0.65 + (t / 24) * 1.15);
        const px = Math.cos(ang) * rr;
        const py = Math.sin(ang) * rr;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    for (const [ox, oy, tint] of [
      [-0.32, -0.18, '#A5B4FC'],
      [0.32, 0.18, '#7DD3FC'],
    ] as const) {
      const gg = ctx.createRadialGradient(x + ox * r, y + oy * r, 0, x + ox * r, y + oy * r, r * 0.42);
      gg.addColorStop(0, '#FFFFFF');
      gg.addColorStop(0.5, tint);
      gg.addColorStop(1, 'rgba(30, 27, 75, 0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(x + ox * r, y + oy * r, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  if (skin === 'obsidian_star') {
    const aura = ctx.createRadialGradient(x, y, r * 0.65, x, y, r * 1.72);
    aura.addColorStop(0, 'rgba(34, 211, 238, 0.56)');
    aura.addColorStop(0.45, 'rgba(139, 92, 246, 0.24)');
    aura.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    const core = ctx.createRadialGradient(x - r * 0.22, y - r * 0.22, r * 0.05, x, y, r);
    core.addColorStop(0, '#1E293B');
    core.addColorStop(0.6, '#090D16');
    core.addColorStop(1, '#020408');
    ctx.fillStyle = core;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Fissuras de plasma ciano em estrela estranha (quark star)
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.88)';
    ctx.lineWidth = Math.max(0.9, r * 0.05);
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rand() * 0.5;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.14, y + Math.sin(a) * r * 0.14);
      ctx.lineTo(x + Math.cos(a + 0.22) * r * 0.52, y + Math.sin(a + 0.22) * r * 0.52);
      ctx.lineTo(x + Math.cos(a - 0.1) * r * 0.94, y + Math.sin(a - 0.1) * r * 0.94);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.restore();
    return true;
  }

  return false;
}

export function drawExtraNeutronStarOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string
): boolean {
  if (skin === 'emerald_x') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.24);
    ctx.strokeStyle = 'rgba(209, 250, 229, 0.88)';
    ctx.lineWidth = Math.max(1.8, r * 0.15);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.62, r * 0.32, 0, 0.04, Math.PI - 0.04);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (skin === 'gamma_burst' || skin === 'golden_dipole') {
    const isGamma = skin === 'gamma_burst';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(isGamma ? -0.35 : 0.52);
    for (const py of [-r * 0.92, r * 0.92]) {
      const cap = ctx.createRadialGradient(0, py, 0, 0, py, r * 0.28);
      cap.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      cap.addColorStop(0.5, isGamma ? 'rgba(251, 113, 133, 0.5)' : 'rgba(253, 224, 71, 0.5)');
      cap.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = cap;
      ctx.beginPath();
      ctx.arc(0, py, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  return (
    skin === 'crab_nebula' ||
    skin === 'binary_pulsar' ||
    skin === 'obsidian_star'
  );
}

/* ================================================================== */
/*  BURACOS NEGROS EXTRAS (6 novos -> 10 no total)                    */
/* ================================================================== */
export function drawExtraBlackHoleSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string,
  _bgColor: string,
  _seed: string | number | undefined,
  _h: SkinHelpers
): boolean {
  if (skin === 'void_eclipse') {
    const halo = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.88);
    halo.addColorStop(0, 'rgba(186, 230, 253, 0.5)');
    halo.addColorStop(0.32, 'rgba(56, 189, 248, 0.22)');
    halo.addColorStop(0.68, 'rgba(15, 23, 42, 0.12)');
    halo.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.88, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
    ctx.lineWidth = Math.max(0.8, r * 0.032);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.32, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.96, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)';
    ctx.lineWidth = Math.max(1.1, r * 0.04);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.97, 0, Math.PI * 2);
    ctx.stroke();
    return true;
  }

  if (skin === 'ton_618' || skin === 'cygnus_x1') {
    const isTon = skin === 'ton_618';
    const diskTilt = isTon ? -0.16 : -0.3;
    const outer = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 2.15);
    if (isTon) {
      outer.addColorStop(0, 'rgba(255, 251, 235, 0.64)');
      outer.addColorStop(0.32, 'rgba(251, 191, 36, 0.34)');
      outer.addColorStop(0.66, 'rgba(139, 92, 246, 0.16)');
      outer.addColorStop(1, 'rgba(76, 29, 149, 0)');
    } else {
      outer.addColorStop(0, 'rgba(153, 246, 228, 0.56)');
      outer.addColorStop(0.32, 'rgba(20, 184, 166, 0.3)');
      outer.addColorStop(0.66, 'rgba(2, 132, 199, 0.14)');
      outer.addColorStop(1, 'rgba(8, 47, 73, 0)');
    }
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(diskTilt);

    // Anel de Einstein duplo
    ctx.strokeStyle = isTon ? 'rgba(253, 224, 71, 0.55)' : 'rgba(94, 234, 212, 0.52)';
    ctx.lineWidth = Math.max(1.5, r * 0.1);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
    ctx.stroke();

    if (isTon) {
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.34)';
      ctx.lineWidth = Math.max(0.9, r * 0.045);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.42, 0, Math.PI * 2);
      ctx.stroke();
    }

    const rearGrad = ctx.createLinearGradient(-r * 1.95, 0, r * 1.95, 0);
    if (isTon) {
      rearGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      rearGrad.addColorStop(0.35, 'rgba(254, 240, 138, 0.8)');
      rearGrad.addColorStop(0.72, 'rgba(192, 132, 252, 0.55)');
      rearGrad.addColorStop(1, 'rgba(88, 28, 135, 0.25)');
    } else {
      rearGrad.addColorStop(0, 'rgba(240, 253, 250, 0.94)');
      rearGrad.addColorStop(0.35, 'rgba(45, 212, 191, 0.78)');
      rearGrad.addColorStop(0.75, 'rgba(14, 165, 233, 0.5)');
      rearGrad.addColorStop(1, 'rgba(12, 74, 110, 0.22)');
    }
    ctx.strokeStyle = rearGrad;
    ctx.lineWidth = Math.max(2.6, r * 0.22);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.78, r * 0.35, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.96, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isTon ? 'rgba(255, 251, 235, 0.95)' : 'rgba(204, 251, 241, 0.92)';
    ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.97, 0, Math.PI * 2);
    ctx.stroke();
    return true;
  }

  if (skin === 'm87') {
    const outer = ctx.createRadialGradient(x, y, r * 0.65, x, y, r * 2.02);
    outer.addColorStop(0, 'rgba(251, 146, 60, 0.5)');
    outer.addColorStop(0.38, 'rgba(220, 38, 38, 0.28)');
    outer.addColorStop(0.72, 'rgba(127, 29, 29, 0.1)');
    outer.addColorStop(1, 'rgba(69, 10, 10, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.02, 0, Math.PI * 2);
    ctx.fill();

    // Jato relativístico unilateral azul-branco de M87*
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.62);
    const jet = ctx.createLinearGradient(0, 0, 0, -r * 2.15);
    jet.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    jet.addColorStop(0.38, 'rgba(125, 211, 252, 0.52)');
    jet.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = jet;
    ctx.beginPath();
    ctx.moveTo(-r * 0.04, 0);
    ctx.lineTo(-r * 0.2, -r * 2.15);
    ctx.lineTo(r * 0.2, -r * 2.15);
    ctx.lineTo(r * 0.04, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Anel rubi-laranja espesso (mais brilhante na parte inferior)
    const ringGrad = ctx.createLinearGradient(x, y - r, x, y + r);
    ringGrad.addColorStop(0, 'rgba(185, 28, 28, 0.55)');
    ringGrad.addColorStop(0.55, 'rgba(234, 88, 12, 0.85)');
    ringGrad.addColorStop(1, 'rgba(254, 240, 138, 0.96)');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = Math.max(2.8, r * 0.25);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.94, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(254, 215, 170, 0.72)';
    ctx.lineWidth = Math.max(0.9, r * 0.032);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.96, 0, Math.PI * 2);
    ctx.stroke();
    return true;
  }

  if (skin === 'hawking_halo') {
    const outer = ctx.createRadialGradient(x, y, r * 0.75, x, y, r * 2.02);
    outer.addColorStop(0, 'rgba(244, 114, 182, 0.42)');
    outer.addColorStop(0.36, 'rgba(56, 189, 248, 0.34)');
    outer.addColorStop(0.7, 'rgba(167, 139, 250, 0.14)');
    outer.addColorStop(1, 'rgba(167, 139, 250, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.02, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(249, 168, 212, 0.55)';
    ctx.lineWidth = Math.max(1.2, r * 0.075);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.24, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([r * 0.22, r * 0.16]);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.62)';
    ctx.lineWidth = Math.max(0.8, r * 0.038);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.96, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 242, 248, 0.9)';
    ctx.lineWidth = Math.max(1.1, r * 0.042);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.97, 0, Math.PI * 2);
    ctx.stroke();
    return true;
  }

  if (skin === 'binary_bh') {
    const outer = ctx.createRadialGradient(x, y, r * 0.55, x, y, r * 2.08);
    outer.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
    outer.addColorStop(0.35, 'rgba(129, 140, 248, 0.34)');
    outer.addColorStop(0.7, 'rgba(79, 70, 229, 0.14)');
    outer.addColorStop(1, 'rgba(49, 46, 129, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.08, 0, Math.PI * 2);
    ctx.fill();

    // Braços espirais de maré
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.52)';
    ctx.lineWidth = Math.max(1.4, r * 0.085);
    for (let arm = 0; arm < 2; arm++) {
      ctx.beginPath();
      for (let t = 0; t <= 22; t++) {
        const ang = arm * Math.PI + t * 0.25;
        const rr = r * (0.9 + (t / 22) * 0.92);
        const px = Math.cos(ang) * rr;
        const py = Math.sin(ang) * rr * 0.84;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Duas sombras orbitantes em órbita fechada
    for (const [bx, by, br] of [
      [-r * 0.42, -r * 0.12, r * 0.44],
      [r * 0.42, r * 0.12, r * 0.36],
    ]) {
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.88)';
      ctx.lineWidth = Math.max(0.9, r * 0.036);
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  return false;
}

export function drawExtraBlackHoleOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: string
): boolean {
  if (skin === 'ton_618' || skin === 'cygnus_x1') {
    const isTon = skin === 'ton_618';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(isTon ? -0.16 : -0.3);

    const fg = ctx.createLinearGradient(-r * 1.98, 0, r * 1.98, 0);
    if (isTon) {
      fg.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      fg.addColorStop(0.32, 'rgba(253, 224, 71, 0.92)');
      fg.addColorStop(0.7, 'rgba(192, 132, 252, 0.78)');
      fg.addColorStop(1, 'rgba(88, 28, 135, 0.44)');
    } else {
      fg.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      fg.addColorStop(0.3, 'rgba(94, 234, 212, 0.9)');
      fg.addColorStop(0.68, 'rgba(14, 165, 233, 0.76)');
      fg.addColorStop(1, 'rgba(12, 74, 110, 0.4)');
    }
    ctx.strokeStyle = fg;
    ctx.lineWidth = Math.max(2.2, r * 0.17);
    ctx.beginPath();
    ctx.ellipse(0, r * 0.12, r * 1.78, r * 0.32, 0, -0.03, Math.PI + 0.03);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(0.8, r * 0.04);
    ctx.beginPath();
    ctx.ellipse(0, r * 0.11, r * 1.56, r * 0.27, 0, 0.08, Math.PI * 0.86);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  return (
    skin === 'void_eclipse' ||
    skin === 'm87' ||
    skin === 'hawking_halo' ||
    skin === 'binary_bh'
  );
}
