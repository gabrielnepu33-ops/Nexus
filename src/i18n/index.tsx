import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type {
  ConnectionType,
  MasteryStatus,
  NodeType,
  QuestionType,
  ReviewRating,
} from '../types/nexus';
import type { AppLanguage } from '../engine/appearance';

export type { AppLanguage };

export interface I18nContextValue {
  language: AppLanguage;
  isEn: boolean;
  locale: string;
  tr: (pt: string, en: string) => string;
}

const defaultTr = (pt: string, _en: string) => pt;

const I18nContext = createContext<I18nContextValue>({
  language: 'pt-BR',
  isEn: false,
  locale: 'pt-BR',
  tr: defaultTr,
});

export function I18nProvider({
  language,
  children,
}: {
  language: AppLanguage;
  children: ReactNode;
}) {
  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      isEn: language === 'en',
      locale: language === 'en' ? 'en-US' : 'pt-BR',
      tr: (pt: string, en: string) => (language === 'en' ? en : pt),
    }),
    [language]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export function getNodeTypeLabel(type: NodeType, language: AppLanguage): string {
  if (language === 'en') {
    const map: Record<NodeType, string> = {
      system: 'Solar system',
      planet: 'Planet',
      moon: 'Moon',
      star: 'Star',
      white_dwarf: 'White dwarf',
      neutron_star: 'Neutron star',
      black_hole: 'Black hole',
    };
    return map[type];
  }
  const map: Record<NodeType, string> = {
    system: 'Sistema solar',
    planet: 'Planeta',
    moon: 'Lua',
    star: 'Estrela',
    white_dwarf: 'Anã branca',
    neutron_star: 'Estrela de nêutrons',
    black_hole: 'Buraco negro',
  };
  return map[type];
}

export function getConnectionTypeLabel(type: ConnectionType, language: AppLanguage): string {
  if (language === 'en') {
    const map: Record<ConnectionType, string> = {
      related: 'Related concept',
      prerequisite: 'Prerequisite',
      application: 'Application',
      contrast: 'Contrast',
    };
    return map[type];
  }
  const map: Record<ConnectionType, string> = {
    related: 'Conceito relacionado',
    prerequisite: 'Pré-requisito',
    application: 'Aplicação',
    contrast: 'Contraste',
  };
  return map[type];
}

export function getMasteryLabel(status: MasteryStatus, language: AppLanguage): string {
  if (language === 'en') {
    const map: Record<MasteryStatus, string> = {
      unstudied: 'Not studied',
      learning: 'Learning',
      critical: 'Critical',
      unstable: 'Unstable',
      mastered: 'Mastered',
    };
    return map[status];
  }
  const map: Record<MasteryStatus, string> = {
    unstudied: 'Não estudado',
    learning: 'Em aprendizagem',
    critical: 'Crítico',
    unstable: 'Instável',
    mastered: 'Dominado',
  };
  return map[status];
}

export function getQuestionTypeLabel(type: QuestionType, language: AppLanguage): string {
  if (language === 'en') {
    const map: Record<QuestionType, string> = {
      open: 'Open answer',
      multiple_choice: 'Multiple choice',
      true_false: 'True or false',
      fill_blank: 'Fill in the blank',
    };
    return map[type];
  }
  const map: Record<QuestionType, string> = {
    open: 'Resposta aberta',
    multiple_choice: 'Múltipla escolha',
    true_false: 'Verdadeiro ou falso',
    fill_blank: 'Preencher lacuna',
  };
  return map[type];
}

export function getQuestionCategoryLabel(
  category: 'conceptual' | 'exercise',
  language: AppLanguage
): string {
  if (language === 'en') {
    return category === 'conceptual' ? 'Conceptual' : 'Exercise';
  }
  return category === 'conceptual' ? 'Conceitual' : 'Exercício';
}

export function getRatingLabel(rating: ReviewRating, language: AppLanguage): string {
  if (language === 'en') {
    const map: Record<ReviewRating, string> = {
      1: 'Again',
      2: 'Hard',
      3: 'Good',
      4: 'Easy',
    };
    return map[rating];
  }
  const map: Record<ReviewRating, string> = {
    1: 'Novamente',
    2: 'Difícil',
    3: 'Bom',
    4: 'Fácil',
  };
  return map[rating];
}

export const THEME_PRESET_EN: Record<string, { name: string; description: string }> = {
  observatory: { name: 'Observatory', description: 'Classic deep high-contrast blue' },
  nebula: { name: 'Nebula', description: 'Cosmic violet with soft lavender glow' },
  emerald: { name: 'Emerald', description: 'Subtle night green for focused reading' },
  amber: { name: 'Amber', description: 'Warm solar tones on charcoal backdrop' },
  crimson: { name: 'Crimson', description: 'Warm red horizon with dark panels' },
  glacial: { name: 'Glacial', description: 'Crisp cyan mist with clean slate contrast' },
};

export const BUILTIN_BG_EN: Record<string, string> = {
  none: 'None',
  deep_nebula: 'Blue Nebula',
  violet_dust: 'Violet Dust',
  aurora_veil: 'Green Aurora',
  amber_horizon: 'Amber Horizon',
  star_grid: 'Star Grid',
};

export const NODE_TYPE_SKIN_LABELS_EN: Record<NodeType, { title: string; subtitle: string }> = {
  black_hole: { title: 'Black holes', subtitle: 'Gravitational core uniting major areas' },
  system: { title: 'Solar systems', subtitle: 'Central star of each main subject' },
  planet: { title: 'Planets', subtitle: 'Specific topics inside a system' },
  neutron_star: { title: 'Neutron stars', subtitle: 'Dense, technical, or high-complexity topics' },
  star: { title: 'Stars', subtitle: 'Connection and reference concepts' },
  white_dwarf: { title: 'White dwarfs', subtitle: 'Consolidated concepts, summaries, and compact fundamentals' },
  moon: { title: 'Moons', subtitle: 'Subtopics and detailed concepts' },
};

export const SKIN_OPTION_EN: Record<string, { name: string; description: string }> = {
  solar_flare: { name: 'Golden Sun', description: 'Warm corona and amber plasma' },
  blue_giant: { name: 'Blue Giant', description: 'Bright blue-white core' },
  red_dwarf: { name: 'Red Dwarf', description: 'Soft ruby thermal glow' },
  pulsar: { name: 'Pulsar', description: 'Polar jets and energy rings' },
  emerald_nebula: { name: 'Emerald Nursery', description: 'Young star wrapped in ionized teal gas' },
  violet_hypergiant: { name: 'Violet Hypergiant', description: 'Massive purple star with stellar wind' },
  binary_sun: { name: 'Binary System', description: 'Twin gold and cyan stars exchanging plasma' },
  white_giant: { name: 'Alabaster Giant', description: 'Pure white supergiant with silky corona' },
  crimson_supergiant: { name: 'Crimson Supergiant', description: 'Boiling scarlet shell and dusty plumes' },
  terrestrial: { name: 'Terrestrial', description: 'Oceans, continents, and atmosphere' },
  ringed_gas: { name: 'Ringed', description: 'Planet with tilted rings' },
  gas_storm: { name: 'Gas Giant', description: 'Atmospheric bands and storm' },
  ice_world: { name: 'Ice World', description: 'Crystalline polar surface' },
  lava_world: { name: 'Lava World', description: 'Molten magma rivers cracking obsidian crust' },
  desert_dune: { name: 'Golden Dune', description: 'Ochre desert with deep canyon and dust haze' },
  oceanic_reef: { name: 'Emerald Ocean', description: 'Turquoise reefs, deep water, and cyclones' },
  amethyst_ringed: { name: 'Amethyst Ringed', description: 'Lavender giant with crystalline rings' },
  cyber_grid: { name: 'Ecumenopolis', description: 'Night-side golden city light networks' },
  cratered: { name: 'Cratered', description: 'Silver terrain with craters' },
  crescent: { name: 'Crescent', description: 'Lunar phase with side shadow' },
  volcanic: { name: 'Volcanic', description: 'Dark crust and magma veins' },
  icy_europa: { name: 'Glacial', description: 'Pale ice with fine fissures' },
  blood_moon: { name: 'Blood Moon', description: 'Deep crimson eclipse moon with copper rim' },
  titan_haze: { name: 'Titan Haze', description: 'Golden-amber haze over methane seas' },
  jade_moon: { name: 'Jade Mineral', description: 'Teal-green rocky surface with pale veins' },
  amethyst_crystal: { name: 'Amethyst', description: 'Violet crystalline moon with basin glints' },
  gold_relic: { name: 'Golden Relic', description: 'Aged bronze-gold with engraved rifts' },
  radiant: { name: 'Radiant', description: 'Crossed rays and star glow' },
  supernova: { name: 'Supernova', description: 'Expanding shockwave ring' },
  diamond: { name: 'Crystal', description: 'Luminous geometric facets' },
  north_star: { name: 'Polaris', description: 'Eight-pointed guiding star with halo' },
  nebula_bloom: { name: 'Nebula Bloom', description: 'Luminous core wrapped in plasma petals' },
  prism: { name: 'Prism', description: 'Faceted star with spectral refraction' },
  comet_spark: { name: 'Comet Spark', description: 'Swift star trailing a curved luminous tail' },
  halo_ring: { name: 'Ringed Star', description: 'Core suspended inside fine orbit rings' },
  constellation_node: { name: 'Constellation', description: 'Triple star cluster linked by light threads' },
  sirius_b: { name: 'Sirius B', description: 'Intense pearl-white core and cyan nebula' },
  crystallized: { name: 'Cosmic Diamond', description: 'Crystallized carbon-oxygen facets' },
  cool_amber: { name: 'Cooling', description: 'Warm champagne degenerate glow' },
  helix_veil: { name: 'Helix Veil', description: 'Turquoise and ruby planetary ring' },
  helium_pearl: { name: 'Helium Pearl', description: 'Iridescent rose and sky-blue shimmer' },
  rose_dwarf: { name: 'Rose Dwarf', description: 'Soft magenta-peach shell and bright core' },
  emerald_shell: { name: 'Pale Emerald', description: 'Double aqua-mint nebula shell' },
  accreting_wd: { name: 'Accreting Nova', description: 'Compact blue-gold inflow disk' },
  frost_ember: { name: 'Silver Frost', description: 'Ancient slate-silver dwarf with fine crystals' },
  magnetar: { name: 'Magnetar', description: 'Electric dipole field arcs and polar jets' },
  millisecond_pulsar: { name: 'Millisecond', description: 'Violet radiation cones and plasma arcs' },
  kilonova: { name: 'Kilonova', description: 'Golden merger shell and indigo corona' },
  crab_nebula: { name: 'Crab Pulsar', description: 'Concentric teal pulsar wind rings' },
  gamma_burst: { name: 'Gamma Burst', description: 'Intense crimson-white jets and halo' },
  emerald_x: { name: 'Emerald X-Ray', description: 'Compact teal accretion disk' },
  golden_dipole: { name: 'Golden Dipole', description: 'Amber dipole arcs and symmetric beams' },
  binary_pulsar: { name: 'Binary Pulsar', description: 'Dual core radiating spiral waves' },
  obsidian_star: { name: 'Strange Star', description: 'Dark crust split by electric cyan seams' },
  gargantua: { name: 'Gargantua', description: 'Lensed golden accretion disk and photon ring' },
  quasar: { name: 'Quasar', description: 'Blue-violet disk with relativistic jets' },
  sagittarius: { name: 'Sagittarius A*', description: 'Asymmetric golden plasma ring' },
  ton_618: { name: 'TON 618', description: 'White-gold disk and double violet Einstein ring' },
  void_eclipse: { name: 'Void Eclipse', description: 'Silent horizon with icy cyan photon ring' },
  cygnus_x1: { name: 'Cygnus X-1', description: 'Swirling emerald-blue accretion spiral' },
  m87: { name: 'M87*', description: 'Ember-orange ring with single relativistic jet' },
  hawking_halo: { name: 'Hawking Halo', description: 'Spectral blue-rose dashed evaporation rings' },
  binary_bh: { name: 'Binary', description: 'Twin shadows bound in tidal spiral arms' },
  classic: { name: 'Classic', description: 'Minimalist dark disc' },
};

export const SCORE_FONT_STYLE_EN: Record<string, string> = {
  ibm_plex_mono: 'Technical',
  space_grotesk: 'Space',
  orbitron: 'Sci-Fi',
  plus_jakarta: 'Clean',
  cinzel: 'Classic',
  bebas_neue: 'Compact',
};

