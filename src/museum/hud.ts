import {
  COLLECTIONS,
  EXPERIENCE_MODES,
  LIGHTING_MOODS,
  getArtifactById,
  type CollectionId,
  type ExperienceMode,
  type LightingMood,
} from './catalog';
import {
  EXPLODE_MAX,
  EXPLODE_MIN,
  SCALE_MAX,
  SCALE_MIN,
  filterArtifacts,
  formatIndexLabel,
  type MuseumState,
} from './state';

export interface HudCallbacks {
  onSelectMode(mode: ExperienceMode): void;
  onSelectCollection(collection: CollectionId): void;
  onSelectArtifact(artifactId: string): void;
  onStepArtifact(delta: number): void;
  onToggleFavorite(artifactId: string): void;
  onSetScale(value: number): void;
  onSetExplode(value: number): void;
  onSetAutoRotate(value: boolean): void;
  onSetShowHalo(value: boolean): void;
  onSetLighting(mood: LightingMood): void;
  onSetMuted(muted: boolean): void;
  onSetDockCollapsed(collapsed: boolean): void;
  onResetPose(): void;
}

export interface MuseumHud {
  sync(state: MuseumState): void;
  dispose(): void;
}

/**
 * Accessible, zero-backdrop-filter museum HUD overlay with a unified
 * collapsible bottom dock so the 3D scene center remains 100% unobstructed.
 */
export function createMuseumHud(
  thumbnails: Record<string, string>,
  callbacks: HudCallbacks,
): MuseumHud {
  const root = document.createElement('div');
  root.className = 'pm-hud-root';
  root.setAttribute('aria-label', 'Personal Museum controls');

  // Top-left minimal museum badge
  const badge = document.createElement('header');
  badge.className = 'pm-badge';
  const badgeTitle = document.createElement('h2');
  badgeTitle.className = 'pm-badge-title';
  badgeTitle.textContent = 'Personal Museum';
  const badgeMeta = document.createElement('p');
  badgeMeta.className = 'pm-badge-meta';
  badge.append(badgeTitle, badgeMeta);

  // Home Space accessible catalog overlay (clean left panel when mode === 'home')
  const catalogOverlay = document.createElement('aside');
  catalogOverlay.className = 'pm-catalog-panel';
  catalogOverlay.setAttribute('aria-label', 'Exhibit catalog');

  const catalogHeader = document.createElement('div');
  catalogHeader.className = 'pm-catalog-header';
  const catalogHeading = document.createElement('h3');
  catalogHeading.textContent = 'Curated Collection';
  const catalogCount = document.createElement('span');
  catalogCount.className = 'pm-catalog-count';
  catalogHeader.append(catalogHeading, catalogCount);

  const filterBar = document.createElement('div');
  filterBar.className = 'pm-filter-bar';
  filterBar.setAttribute('role', 'tablist');
  filterBar.setAttribute('aria-label', 'Filter collection');

  const filterButtons = new Map<CollectionId, HTMLButtonElement>();
  for (const col of COLLECTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pm-filter-btn';
    btn.setAttribute('role', 'tab');
    btn.textContent = col.shortLabel;
    btn.addEventListener('click', () => callbacks.onSelectCollection(col.id));
    filterButtons.set(col.id, btn);
    filterBar.append(btn);
  }

  const catalogGrid = document.createElement('div');
  catalogGrid.className = 'pm-catalog-grid';

  catalogOverlay.append(catalogHeader, filterBar, catalogGrid);

  // Bottom dock wrapper with collapse toggle tab
  const dockWrap = document.createElement('div');
  dockWrap.className = 'pm-dock-wrap';

  const collapseBtn = document.createElement('button');
  collapseBtn.type = 'button';
  collapseBtn.className = 'pm-dock-toggle';
  collapseBtn.setAttribute('aria-expanded', 'true');
  collapseBtn.textContent = '▾ Hide Controls';

  const dock = document.createElement('nav');
  dock.className = 'pm-dock';
  dock.setAttribute('aria-label', 'Museum toolbar');

  // Row 1: Modes + Carousel + Favorite + Audio
  const topRow = document.createElement('div');
  topRow.className = 'pm-dock-row';

  const modeGroup = document.createElement('div');
  modeGroup.className = 'pm-btn-group';
  modeGroup.setAttribute('role', 'group');
  modeGroup.setAttribute('aria-label', 'Viewing mode');
  const modeButtons = new Map<ExperienceMode, HTMLButtonElement>();
  for (const m of EXPERIENCE_MODES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pm-tab-btn';
    btn.textContent = m.label;
    btn.title = `${m.summary} (${m.shortcut})`;
    btn.addEventListener('click', () => callbacks.onSelectMode(m.id));
    modeButtons.set(m.id, btn);
    modeGroup.append(btn);
  }

  const carouselGroup = document.createElement('div');
  carouselGroup.className = 'pm-carousel-group';
  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'pm-icon-btn';
  prevBtn.setAttribute('aria-label', 'Previous exhibit');
  prevBtn.textContent = '‹';
  prevBtn.addEventListener('click', () => callbacks.onStepArtifact(-1));

  const exhibitLabel = document.createElement('span');
  exhibitLabel.className = 'pm-exhibit-name';

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'pm-icon-btn';
  nextBtn.setAttribute('aria-label', 'Next exhibit');
  nextBtn.textContent = '›';
  nextBtn.addEventListener('click', () => callbacks.onStepArtifact(1));

  carouselGroup.append(prevBtn, exhibitLabel, nextBtn);

  const actionGroup = document.createElement('div');
  actionGroup.className = 'pm-btn-group';
  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'pm-action-btn';
  favBtn.addEventListener('click', () =>
    callbacks.onToggleFavorite(activeArtifactId),
  );

  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.className = 'pm-action-btn';
  muteBtn.addEventListener('click', () => callbacks.onSetMuted(!currentMuted));

  actionGroup.append(favBtn, muteBtn);
  topRow.append(modeGroup, carouselGroup, actionGroup);

  // Row 2: Manipulation & Lighting controls
  const bottomRow = document.createElement('div');
  bottomRow.className = 'pm-dock-row pm-dock-controls';

  const dissectWrap = document.createElement('label');
  dissectWrap.className = 'pm-slider-wrap';
  const dissectText = document.createElement('span');
  dissectText.textContent = 'Dissect';
  const dissectInput = document.createElement('input');
  dissectInput.type = 'range';
  dissectInput.min = String(EXPLODE_MIN);
  dissectInput.max = String(EXPLODE_MAX);
  dissectInput.step = '0.02';
  dissectInput.setAttribute('aria-label', 'Dissect artifact layers');
  dissectInput.addEventListener('input', () =>
    callbacks.onSetExplode(Number(dissectInput.value)),
  );
  const dissectVal = document.createElement('span');
  dissectVal.className = 'pm-slider-val';
  dissectWrap.append(dissectText, dissectInput, dissectVal);

  const scaleWrap = document.createElement('label');
  scaleWrap.className = 'pm-slider-wrap';
  const scaleText = document.createElement('span');
  scaleText.textContent = 'Scale';
  const scaleInput = document.createElement('input');
  scaleInput.type = 'range';
  scaleInput.min = String(SCALE_MIN);
  scaleInput.max = String(SCALE_MAX);
  scaleInput.step = '0.05';
  scaleInput.setAttribute('aria-label', 'Scale artifact');
  scaleInput.addEventListener('input', () =>
    callbacks.onSetScale(Number(scaleInput.value)),
  );
  const scaleVal = document.createElement('span');
  scaleVal.className = 'pm-slider-val';
  scaleWrap.append(scaleText, scaleInput, scaleVal);

  const spinBtn = document.createElement('button');
  spinBtn.type = 'button';
  spinBtn.className = 'pm-chip-btn';
  spinBtn.addEventListener('click', () =>
    callbacks.onSetAutoRotate(!currentAutoRotate),
  );

  const haloBtn = document.createElement('button');
  haloBtn.type = 'button';
  haloBtn.className = 'pm-chip-btn';
  haloBtn.addEventListener('click', () =>
    callbacks.onSetShowHalo(!currentShowHalo),
  );

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'pm-chip-btn';
  resetBtn.textContent = 'Reset';
  resetBtn.addEventListener('click', () => callbacks.onResetPose());

  const lightGroup = document.createElement('div');
  lightGroup.className = 'pm-light-group';
  lightGroup.setAttribute('role', 'group');
  lightGroup.setAttribute('aria-label', 'Lighting mood');
  const lightButtons = new Map<LightingMood, HTMLButtonElement>();
  for (const mood of LIGHTING_MOODS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pm-light-btn';
    btn.title = `${mood.label} lighting`;
    btn.setAttribute('aria-label', `${mood.label} lighting`);
    const swatch = document.createElement('span');
    swatch.className = 'pm-swatch';
    swatch.style.backgroundColor = mood.swatch;
    const lbl = document.createElement('span');
    lbl.textContent = mood.label;
    btn.append(swatch, lbl);
    btn.addEventListener('click', () => callbacks.onSetLighting(mood.id));
    lightButtons.set(mood.id, btn);
    lightGroup.append(btn);
  }

  bottomRow.append(
    dissectWrap,
    scaleWrap,
    spinBtn,
    haloBtn,
    resetBtn,
    lightGroup,
  );
  dock.append(topRow, bottomRow);
  dockWrap.append(collapseBtn, dock);
  root.append(badge, catalogOverlay, dockWrap);
  document.body.append(root);

  let activeArtifactId = '';
  let currentMuted = false;
  let currentAutoRotate = true;
  let currentShowHalo = true;
  let currentCollapsed = false;
  let lastRenderedCollection: CollectionId | null = null;
  let lastFavKey = '';

  collapseBtn.addEventListener('click', () =>
    callbacks.onSetDockCollapsed(!currentCollapsed),
  );

  const onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === '1') callbacks.onSelectMode('home');
    else if (e.key === '2') callbacks.onSelectMode('full');
    else if (e.key === '3') callbacks.onSelectMode('gallery');
    else if (e.key === 'ArrowLeft') callbacks.onStepArtifact(-1);
    else if (e.key === 'ArrowRight') callbacks.onStepArtifact(1);
    else if (e.key === 'r' || e.key === 'R') callbacks.onResetPose();
    else if (e.key === 'h' || e.key === 'H')
      callbacks.onSetDockCollapsed(!currentCollapsed);
    else if (e.key === 'f' || e.key === 'F')
      callbacks.onToggleFavorite(activeArtifactId);
  };
  window.addEventListener('keydown', onKeyDown);

  const renderCatalogGrid = (state: MuseumState) => {
    const items = filterArtifacts(state.collection);
    catalogCount.textContent = `${items.length} ${items.length === 1 ? 'exhibit' : 'exhibits'}`;
    catalogGrid.innerHTML = '';
    for (const item of items) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'pm-grid-card';
      if (item.id === state.activeArtifactId) {
        card.classList.add('is-active');
      }
      card.setAttribute(
        'aria-label',
        `Inspect ${item.title} (${item.era})`,
      );

      const img = document.createElement('img');
      img.src = thumbnails[item.id] ?? '';
      img.alt = item.title;
      img.referrerPolicy = 'no-referrer';
      img.className = 'pm-grid-thumb';

      const info = document.createElement('div');
      info.className = 'pm-grid-info';
      const title = document.createElement('span');
      title.className = 'pm-grid-title';
      title.textContent = item.title;
      const meta = document.createElement('span');
      meta.className = 'pm-grid-meta';
      const isFav = state.favorites.includes(item.id);
      meta.textContent = `${item.era}${isFav ? ' · Saved' : ''}`;
      info.append(title, meta);

      card.append(img, info);
      card.addEventListener('click', () => {
        callbacks.onSelectArtifact(item.id);
        callbacks.onSelectMode('full');
      });
      catalogGrid.append(card);
    }
  };

  const sync = (state: MuseumState) => {
    const artifact = getArtifactById(state.activeArtifactId);
    activeArtifactId = artifact.id;
    currentMuted = state.muted;
    currentAutoRotate = state.autoRotate;
    currentShowHalo = state.showHalo;
    currentCollapsed = state.dockCollapsed;

    // Expose accessible verification state attributes on <body>
    document.body.dataset.mode = state.mode;
    document.body.dataset.artifact = state.activeArtifactId;
    document.body.dataset.collection = state.collection;
    document.body.dataset.lighting = state.lighting;
    document.body.dataset.scale = state.scale.toFixed(2);
    document.body.dataset.explode = state.explode.toFixed(2);
    document.body.dataset.favorites = String(state.favorites.length);

    badgeMeta.textContent = `${artifact.accession} · ${formatIndexLabel(state.activeArtifactId, state.collection)} · ${artifact.era}`;
    exhibitLabel.textContent = artifact.title;

    for (const [mId, btn] of modeButtons.entries()) {
      const active = state.mode === mId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    for (const [cId, btn] of filterButtons.entries()) {
      const active = state.collection === cId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    }

    for (const [lId, btn] of lightButtons.entries()) {
      const active = state.lighting === lId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    const isFav = state.favorites.includes(artifact.id);
    favBtn.textContent = isFav ? '★ Saved' : '☆ Save';
    favBtn.classList.toggle('is-active', isFav);
    favBtn.setAttribute('aria-pressed', String(isFav));

    muteBtn.textContent = state.muted ? 'Muted' : 'Audio On';
    muteBtn.classList.toggle('is-muted', state.muted);
    muteBtn.setAttribute('aria-pressed', String(!state.muted));

    dissectInput.value = String(state.explode);
    dissectVal.textContent = `${Math.round(state.explode * 100)}%`;

    scaleInput.value = String(state.scale);
    scaleVal.textContent = `${state.scale.toFixed(2)}×`;

    spinBtn.textContent = state.autoRotate ? 'Spin: On' : 'Spin: Off';
    spinBtn.classList.toggle('is-active', state.autoRotate);
    spinBtn.setAttribute('aria-pressed', String(state.autoRotate));

    haloBtn.textContent = state.showHalo ? 'Halo: On' : 'Halo: Off';
    haloBtn.classList.toggle('is-active', state.showHalo);
    haloBtn.setAttribute('aria-pressed', String(state.showHalo));

    dockWrap.classList.toggle('is-collapsed', state.dockCollapsed);
    collapseBtn.setAttribute('aria-expanded', String(!state.dockCollapsed));
    collapseBtn.textContent = state.dockCollapsed
      ? '▴ Show Controls'
      : '▾ Hide Controls';

    catalogOverlay.classList.toggle('is-visible', state.mode === 'home');

    const favKey = `${state.activeArtifactId}|${state.favorites.join(',')}`;
    if (
      state.mode === 'home' ||
      lastRenderedCollection !== state.collection ||
      lastFavKey !== favKey
    ) {
      renderCatalogGrid(state);
      lastRenderedCollection = state.collection;
      lastFavKey = favKey;
    }
  };

  return {
    sync,
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      root.remove();
    },
  };
}
