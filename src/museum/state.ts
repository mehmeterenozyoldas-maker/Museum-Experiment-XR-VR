import {
  ARTIFACTS,
  type ArtifactSpec,
  type CollectionId,
  type ExperienceMode,
  type LightingMood,
} from './catalog';

export const FAVORITES_STORAGE_KEY = 'personal-museum-xr.favorites.v1';

export const SCALE_MIN = 0.5;
export const SCALE_MAX = 1.9;
export const EXPLODE_MIN = 0;
export const EXPLODE_MAX = 1;

export interface MuseumState {
  mode: ExperienceMode;
  collection: CollectionId;
  activeArtifactId: string;
  lighting: LightingMood;
  scale: number;
  explode: number;
  autoRotate: boolean;
  showHalo: boolean;
  muted: boolean;
  dockCollapsed: boolean;
  favorites: string[];
}

export function createInitialState(
  savedFavorites: string[] = [],
  initialMode: ExperienceMode = 'full',
): MuseumState {
  return {
    mode: initialMode,
    collection: 'all',
    activeArtifactId: ARTIFACTS[0].id,
    lighting: 'daylight',
    scale: ARTIFACTS[0].defaultScale,
    explode: 0,
    autoRotate: true,
    showHalo: true,
    muted: false,
    dockCollapsed: false,
    favorites: sanitizeFavorites(savedFavorites),
  };
}

export function sanitizeFavorites(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const validIds = new Set(ARTIFACTS.map((a) => a.id));
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && validIds.has(item) && !seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

export function parseFavoritesJson(raw: string | null): string[] {
  if (!raw) return [];
  try {
    return sanitizeFavorites(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function serializeFavorites(favorites: readonly string[]): string {
  return JSON.stringify(sanitizeFavorites([...favorites]));
}

export function filterArtifacts(
  collection: CollectionId,
  artifacts: readonly ArtifactSpec[] = ARTIFACTS,
): ArtifactSpec[] {
  if (collection === 'all') return [...artifacts];
  return artifacts.filter((item) => item.collection === collection);
}

export function stepArtifactId(
  currentId: string,
  delta: number,
  collection: CollectionId,
  artifacts: readonly ArtifactSpec[] = ARTIFACTS,
): string {
  const list = filterArtifacts(collection, artifacts);
  if (list.length === 0) return artifacts[0].id;
  const index = list.findIndex((item) => item.id === currentId);
  if (index === -1) return list[0].id;
  const nextIndex = ((index + delta) % list.length + list.length) % list.length;
  return list[nextIndex].id;
}

export function clampScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round(value * 100) / 100));
}

export function clampExplode(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(
    EXPLODE_MAX,
    Math.max(EXPLODE_MIN, Math.round(value * 100) / 100),
  );
}

export function toggleFavorite(
  favorites: readonly string[],
  artifactId: string,
): string[] {
  const validIds = new Set(ARTIFACTS.map((a) => a.id));
  if (!validIds.has(artifactId)) return [...favorites];
  if (favorites.includes(artifactId)) {
    return favorites.filter((id) => id !== artifactId);
  }
  return [...favorites, artifactId];
}

export function selectCollection(
  state: MuseumState,
  collection: CollectionId,
): MuseumState {
  const list = filterArtifacts(collection);
  const stillVisible = list.some((item) => item.id === state.activeArtifactId);
  const nextArtifact = stillVisible
    ? state.activeArtifactId
    : (list[0]?.id ?? ARTIFACTS[0].id);
  return {
    ...state,
    collection,
    activeArtifactId: nextArtifact,
    explode: stillVisible ? state.explode : 0,
  };
}

export function selectArtifact(
  state: MuseumState,
  artifactId: string,
): MuseumState {
  const found = ARTIFACTS.find((a) => a.id === artifactId);
  if (!found) return state;
  return {
    ...state,
    activeArtifactId: found.id,
    scale: found.defaultScale,
    explode: 0,
  };
}

export function formatIndexLabel(
  artifactId: string,
  collection: CollectionId,
): string {
  const list = filterArtifacts(collection);
  const idx = list.findIndex((item) => item.id === artifactId);
  const displayIdx = idx === -1 ? 1 : idx + 1;
  return `${displayIdx} / ${Math.max(1, list.length)}`;
}

export function getDefaultLightingForMode(mode: ExperienceMode): LightingMood {
  if (mode === 'gallery') return 'spotlight';
  if (mode === 'home') return 'daylight';
  return 'daylight';
}
