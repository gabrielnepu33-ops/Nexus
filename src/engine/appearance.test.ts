import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeReadableTextOn,
  DEFAULT_APPEARANCE,
  DEFAULT_CINEMATIC_FILTERS,
  deriveThemePalette,
  hexToRgba,
  MAX_STAR_DENSITY,
  MIN_STAR_DENSITY,
  mixHex,
  normalizeHex,
  resolveCinematicDetails,
  resolveEffectiveBackgroundUrl,
  sanitizeAppearanceSettings,
} from './appearance';

test('normalizeHex aceita 3 e 6 dígitos e cai no fallback quando inválido', () => {
  assert.equal(normalizeHex('#abc', '#000000'), '#AABBCC');
  assert.equal(normalizeHex('38bdf8', '#000000'), '#38BDF8');
  assert.equal(normalizeHex('cor-invalida', '#07090E'), '#07090E');
});

test('hexToRgba e mixHex calculam valores válidos', () => {
  assert.equal(hexToRgba('#38BDF8', 0.5), 'rgba(56, 189, 248, 0.5)');
  assert.equal(mixHex('#000000', '#FFFFFF', 0.5), '#808080');
});

test('computeReadableTextOn escolhe texto escuro para cores claras e claro para cores escuras', () => {
  assert.equal(computeReadableTextOn('#38BDF8'), '#06131F');
  assert.equal(computeReadableTextOn('#F59E0B'), '#06131F');
  assert.equal(computeReadableTextOn('#A78BFA'), '#06131F');
  assert.equal(computeReadableTextOn('#1E293B'), '#F8FAFC');
  assert.equal(computeReadableTextOn('#6D28D9'), '#F8FAFC');
});

test('sanitizeAppearanceSettings limita faixas numéricas e protege contra dados corrompidos', () => {
  const clean = sanitizeAppearanceSettings({
    themePreset: 'inexistente',
    accentColor: 'xyz',
    bgImageOpacity: 9,
    bgImageBlur: -5,
    bgOverlayOpacity: 2,
    starDensity: 9999,
    connectionOpacity: 0.01,
    bgImageFit: 'stretch',
    builtinBackground: 'nao_existe',
  });

  assert.equal(clean.themePreset, DEFAULT_APPEARANCE.themePreset);
  assert.equal(clean.accentColor, DEFAULT_APPEARANCE.accentColor);
  assert.equal(clean.bgImageOpacity, 1);
  assert.equal(clean.bgImageBlur, 0);
  assert.equal(clean.bgOverlayOpacity, 0.85);
  assert.equal(clean.starDensity, MAX_STAR_DENSITY);
  assert.equal(sanitizeAppearanceSettings({ starDensity: 1 }).starDensity, MIN_STAR_DENSITY);
  assert.equal(clean.connectionOpacity, 0.2);
  assert.equal(clean.bgImageFit, 'cover');
  assert.equal(clean.builtinBackground, 'none');
});

test('deriveThemePalette e resolveEffectiveBackgroundUrl produzem paleta e fundo consistentes', () => {
  const palette = deriveThemePalette({
    ...DEFAULT_APPEARANCE,
    bgColor: '#090712',
    panelColor: '#130F21',
    accentColor: '#A78BFA',
  });
  assert.equal(palette.bg, '#090712');
  assert.equal(palette.panel, '#130F21');
  assert.equal(palette.accent, '#A78BFA');
  assert.equal(resolveEffectiveBackgroundUrl({ ...DEFAULT_APPEARANCE, builtinBackground: 'none' }), null);
  assert.ok(
    resolveEffectiveBackgroundUrl({ ...DEFAULT_APPEARANCE, builtinBackground: 'deep_nebula' })?.startsWith(
      'data:image/svg+xml'
    )
  );
  assert.equal(
    resolveEffectiveBackgroundUrl({
      ...DEFAULT_APPEARANCE,
      builtinBackground: 'deep_nebula',
      bgImageUrl: 'blob:custom',
    }),
    'blob:custom'
  );
});

test('sanitizeAppearanceSettings valida skins por tipo de astro e fonte das porcentagens', () => {
  const fallback = sanitizeAppearanceSettings({
    nodeSkins: {
      system: 'buraco_negro_invalido',
      planet: 'saturno_inexistente',
      moon: 123,
      star: null,
    },
    scoreFont: 'comic_sans_invalida',
  });

  assert.deepEqual(fallback.nodeSkins, DEFAULT_APPEARANCE.nodeSkins);
  assert.equal(fallback.scoreFont, DEFAULT_APPEARANCE.scoreFont);

  const valid = sanitizeAppearanceSettings({
    nodeSkins: {
      system: 'pulsar',
      planet: 'ringed_gas',
      moon: 'volcanic',
      star: 'diamond',
      white_dwarf: 'crystallized',
      neutron_star: 'kilonova',
      black_hole: 'quasar',
    },
    scoreFont: 'orbitron',
  });

  assert.deepEqual(valid.nodeSkins, {
    system: 'pulsar',
    planet: 'ringed_gas',
    moon: 'volcanic',
    star: 'diamond',
    white_dwarf: 'crystallized',
    neutron_star: 'kilonova',
    black_hole: 'quasar',
  });
  assert.equal(valid.scoreFont, 'orbitron');
});

test('resolveCinematicDetails e sanitizeAppearanceSettings preservam filtros individuais da visualização cinemática', () => {
  assert.deepEqual(resolveCinematicDetails(DEFAULT_CINEMATIC_FILTERS), {
    showNodeNames: true,
    showPercentages: true,
    showLineNames: true,
    showGalaxyNames: true,
    showBadges: true,
    showMasteryBorders: true,
    hideHud: false,
  });

  const clean = sanitizeAppearanceSettings({
    cinematic: {
      enabled: true,
      hideNodeNames: true,
      hidePercentages: false,
      hideLineNames: true,
      hideGalaxyNames: false,
      hideBadges: true,
      hideMasteryBorders: true,
      hideHud: 'invalido',
    },
  });

  assert.deepEqual(clean.cinematic, {
    enabled: true,
    hideNodeNames: true,
    hidePercentages: false,
    hideLineNames: true,
    hideGalaxyNames: false,
    hideBadges: true,
    hideMasteryBorders: true,
    hideHud: false,
  });

  assert.deepEqual(resolveCinematicDetails(clean.cinematic), {
    showNodeNames: false,
    showPercentages: true,
    showLineNames: false,
    showGalaxyNames: true,
    showBadges: false,
    showMasteryBorders: false,
    hideHud: false,
  });
});
