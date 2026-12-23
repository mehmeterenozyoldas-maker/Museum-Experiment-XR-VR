export type CollectionId =
  | 'all'
  | 'antiquity'
  | 'science'
  | 'ceramics'
  | 'celestial';

export type ExperienceMode = 'home' | 'full' | 'gallery';

export type LightingMood = 'daylight' | 'evening' | 'spotlight';

export interface CollectionDef {
  id: CollectionId;
  label: string;
  shortLabel: string;
}

export interface ArtifactSpec {
  id: string;
  accession: string;
  title: string;
  subtitle: string;
  collection: Exclude<CollectionId, 'all'>;
  era: string;
  origin: string;
  materialSummary: string;
  dimensionsCm: string;
  description: string;
  curatorNote: string;
  dissectNote: string;
  accentHex: string;
  thumbnailBg: string;
  /** Default uniform scale factor on the pedestal */
  defaultScale: number;
  /** Optional subtle vertical hover offset for floating objects */
  floatAmplitude: number;
  /** Target rotation speed when auto-rotate is enabled (rad/s) */
  turntableSpeed: number;
}

export const COLLECTIONS: readonly CollectionDef[] = [
  { id: 'all', label: 'All Exhibits', shortLabel: 'All' },
  { id: 'celestial', label: 'Celestial', shortLabel: 'Celestial' },
  { id: 'ceramics', label: 'Ceramics', shortLabel: 'Ceramics' },
  { id: 'antiquity', label: 'Antiquity', shortLabel: 'Antiquity' },
  { id: 'science', label: 'Horology & Science', shortLabel: 'Science' },
] as const;

export const EXPERIENCE_MODES: readonly {
  id: ExperienceMode;
  label: string;
  summary: string;
  shortcut: string;
}[] = [
  {
    id: 'home',
    label: 'Home Space',
    summary: 'Catalog panel and preview ring',
    shortcut: '1',
  },
  {
    id: 'full',
    label: 'Full Space',
    summary: 'True-scale pedestal inspection',
    shortcut: '2',
  },
  {
    id: 'gallery',
    label: 'Gallery',
    summary: 'Cinematic museum rotunda',
    shortcut: '3',
  },
] as const;

export const LIGHTING_MOODS: readonly {
  id: LightingMood;
  label: string;
  swatch: string;
}[] = [
  { id: 'daylight', label: 'Daylight', swatch: '#ebe4d8' },
  { id: 'evening', label: 'Evening', swatch: '#324056' },
  { id: 'spotlight', label: 'Spotlight', swatch: '#1d1916' },
] as const;

export const ARTIFACTS: readonly ArtifactSpec[] = [
  {
    id: 'armillary-sphere',
    accession: 'PM-1684-01',
    title: 'Celestial Armillary Sphere',
    subtitle: 'Engraved Brass Meridian Instrument',
    collection: 'celestial',
    era: '1684 CE',
    origin: 'Greenwich Workshop, England',
    materialSummary: 'Brushed brass, lapis lazuli, turned walnut',
    dimensionsCm: '38 × 38 × 56 cm',
    description:
      'Nested meridian, equatorial, and zodiac ecliptic bands frame a tilted terrestrial globe to trace solar altitude across the seasons.',
    curatorNote:
      'Drag the sphere directly to tilt its rings, or slide Dissect to separate each orbital circle along its axis.',
    dissectNote: 'Concentric ecliptic, meridian, and colure rings separated',
    accentHex: '#c89b4b',
    thumbnailBg: '#1c2026',
    defaultScale: 1.22,
    floatAmplitude: 0.0,
    turntableSpeed: 0.24,
  },
  {
    id: 'ming-amphora',
    accession: 'PM-1426-04',
    title: 'Imperial Blue-and-White Amphora',
    subtitle: 'Double-Handled Porcelain Vessel',
    collection: 'ceramics',
    era: 'c. 1426 CE',
    origin: 'Jingdezhen Imperial Kilns',
    materialSummary: 'Glazed kaolin porcelain, cobalt oxide, gilt bronze',
    dimensionsCm: '31 × 26 × 52 cm',
    description:
      'High-fired porcelain balanced by sculpted dragon-ear handles, hand-painted lotus scrolls, and a stepped gilt-bronze foot ring.',
    curatorNote:
      'Notice the clearcoat ceramic reflection against the satin-matte gilt mounting collar under warm gallery light.',
    dissectNote: 'Glaze collar, inner terracotta core, and handles lifted',
    accentHex: '#3f6ea6',
    thumbnailBg: '#1d242e',
    defaultScale: 1.18,
    floatAmplitude: 0.0,
    turntableSpeed: 0.2,
  },
  {
    id: 'corinthian-bust',
    accession: 'PM-0120-07',
    title: 'Laurel Laureate Bust',
    subtitle: 'Carved Carrara Marble Portrait',
    collection: 'antiquity',
    era: 'c. 120 CE',
    origin: 'Roman Imperial Atelier',
    materialSummary: 'Carrara marble, hammered gold leaf, dark bronze',
    dimensionsCm: '34 × 24 × 58 cm',
    description:
      'A classical portrait bust resting on a fluted socle base, crowned with a hammered gilt laurel wreath framing draped toga shoulders.',
    curatorNote:
      'Switch between Daylight and Spotlight to study how raking shadows reveal the sculpted brow, drapery folds, and gilded wreath.',
    dissectNote: 'Wreath crown, mantle drapery, and socle layers separated',
    accentHex: '#c9a66b',
    thumbnailBg: '#23201d',
    defaultScale: 1.18,
    floatAmplitude: 0.0,
    turntableSpeed: 0.16,
  },
  {
    id: 'marine-chronometer',
    accession: 'PM-1792-11',
    title: 'Marine Chronometer Orrery',
    subtitle: 'Skeletonized Brass Timepiece',
    collection: 'science',
    era: '1792 CE',
    origin: 'Clerkenwell Maritime Guild',
    materialSummary: 'Anodized brass, blued steel, sapphire dome, mahogany',
    dimensionsCm: '34 × 34 × 40 cm',
    description:
      'Precision escapement exposed beneath a domed crystal cover, revealing intersecting brass gear trains, ruby bearings, and blued hands.',
    curatorNote:
      'Its gear train ticks continuously in real time; open Dissect to lift the crystal dome and inspect the stacked movement plates.',
    dissectNote: 'Crystal dome, chapter ring, hands, and gear plates expanded',
    accentHex: '#b88346',
    thumbnailBg: '#1e1c1a',
    defaultScale: 1.25,
    floatAmplitude: 0.0,
    turntableSpeed: 0.18,
  },
  {
    id: 'scarab-reliquary',
    accession: 'PM-1325-02',
    title: 'Obsidian Solar Reliquary',
    subtitle: 'Winged Sanctuary Shrine',
    collection: 'antiquity',
    era: 'c. 1325 BCE',
    origin: 'Upper Nile Ceremonial Treasury',
    materialSummary: 'Volcanic obsidian, beaten gold, turquoise lapis, crystal',
    dimensionsCm: '40 × 30 × 44 cm',
    description:
      'A stepped sanctuary crowned by fluted lotus pillars and a gilded winged solar emblem protecting a suspended quartz prism core.',
    curatorNote:
      'Contrast between mirror-dark obsidian facets and brushed gold accents creates vivid specular sweeps during rotation.',
    dissectNote: 'Lotus canopy, winged crest, and prism core elevated',
    accentHex: '#2f8f8c',
    thumbnailBg: '#182022',
    defaultScale: 1.22,
    floatAmplitude: 0.0,
    turntableSpeed: 0.22,
  },
  {
    id: 'mobius-sculpture',
    accession: 'PM-2024-09',
    title: 'Harmonic Möbius Study',
    subtitle: 'Contemporary Twisted Form',
    collection: 'ceramics',
    era: '2024 CE',
    origin: 'Studio Zurich Commission',
    materialSummary: 'Slip-cast matte ceramic, champagne aluminum, basalt',
    dimensionsCm: '36 × 36 × 48 cm',
    description:
      'A continuous half-twist loop balanced with counter-weighted brass nodes above a recessed dark basalt horizon ring.',
    curatorNote:
      'Designed for spatial inspection—orbit around or grab it to watch the inner and outer ribbon surfaces trade places seamlessly.',
    dissectNote: 'Counter-balance spheres, cradle arcs, and core ribbon split',
    accentHex: '#d4a373',
    thumbnailBg: '#1f1d1b',
    defaultScale: 1.2,
    floatAmplitude: 0.015,
    turntableSpeed: 0.28,
  },
] as const;

export function getArtifactById(id: string): ArtifactSpec {
  return ARTIFACTS.find((item) => item.id === id) ?? ARTIFACTS[0];
}
