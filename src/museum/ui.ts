import * as xb from 'xrblocks';
import {
  ARTIFACTS,
  COLLECTIONS,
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

export interface SpatialUICallbacks {
  onSelectMode(mode: ExperienceMode): void;
  onSelectCollection(collection: CollectionId): void;
  onSelectArtifact(artifactId: string): void;
  onStepArtifact(delta: number): void;
  onToggleFavorite(artifactId: string): void;
  onSetScale(value: number): void;
  onSetExplode(value: number): void;
  onSetAutoRotate(value: boolean): void;
  onSetLighting(mood: LightingMood): void;
  onResetPose(): void;
}

export interface SpatialUIHandles {
  catalogCard: xb.UICard;
  placardCard: xb.UICard;
  sync(state: MuseumState): void;
}

export function createSpatialMuseumUI(
  thumbnails: Record<string, string>,
  callbacks: SpatialUICallbacks,
): SpatialUIHandles {
  // Subtle museum palette for built-in spatial UI cards
  xb.ui.setTheme({
    ...xb.ui.theme,
    styles: {
      ...xb.ui.theme.styles,
      surface: {
        backgroundColor: 'rgba(18, 17, 16, 0.94)',
        borderColor: 'rgba(216, 181, 114, 0.48)',
        borderWidth: 1,
        borderRadius: 22,
      },
      button: {
        backgroundColor: 'rgba(64, 60, 54, 0.96)',
        color: '#f8f2e6',
        borderRadius: 12,
        padding: 10,
        ':hover': {
          backgroundColor: 'rgba(196, 152, 72, 0.95)',
          color: '#171511',
        },
      },
    },
  });

  // ---- 1. Home Space Catalog Card ----
  const filterButtons = new Map<CollectionId, xb.UIButton>();
  const filterRow = new xb.UIPanel({
    style: {
      width: '100%',
      flexDirection: 'row',
      gap: 6,
      justifyContent: 'center',
    },
    children: COLLECTIONS.map((col) => {
      const btn = new xb.UIButton({
        label: col.shortLabel,
        style: { fontSize: 13, padding: 8, flexGrow: 1 },
        onClick: () => callbacks.onSelectCollection(col.id),
      });
      filterButtons.set(col.id, btn);
      return btn;
    }),
  });

  const gridItemPanels = new Map<
    string,
    { panel: xb.UIPanel; button: xb.UIButton }
  >();
  const buildTile = (item: (typeof ARTIFACTS)[number]) => {
    const thumb = new xb.UIImage({
      src: thumbnails[item.id] ?? '',
      ariaLabel: item.title,
      style: {
        width: '100%',
        height: 68,
        objectFit: 'cover',
        borderRadius: 10,
      },
    });
    const btn = new xb.UIButton({
      label: 'View',
      style: { width: '100%', fontSize: 12, padding: 6 },
      onClick: () => {
        callbacks.onSelectArtifact(item.id);
        callbacks.onSelectMode('full');
      },
    });
    const tile = new xb.UIPanel({
      style: {
        width: 172,
        flexDirection: 'column',
        gap: 6,
        padding: 8,
        borderRadius: 14,
        backgroundColor: 'rgba(34, 33, 31, 0.92)',
        borderWidth: 1,
        borderColor: 'rgba(216, 181, 114, 0.18)',
      },
      children: [
        thumb,
        new xb.UIText({
          text: item.title,
          style: { fontSize: 13, fontWeight: 'bold', lineHeight: 1.2 },
        }),
        new xb.UIText({
          text: item.era,
          style: { fontSize: 11, opacity: 0.72 },
        }),
        btn,
      ],
    });
    gridItemPanels.set(item.id, { panel: tile, button: btn });
    return tile;
  };

  const catalogRow1 = new xb.UIPanel({
    style: {
      width: '100%',
      flexDirection: 'row',
      gap: 10,
      justifyContent: 'center',
    },
    children: ARTIFACTS.slice(0, 3).map(buildTile),
  });
  const catalogRow2 = new xb.UIPanel({
    style: {
      width: '100%',
      flexDirection: 'row',
      gap: 10,
      justifyContent: 'center',
    },
    children: ARTIFACTS.slice(3, 6).map(buildTile),
  });
  const catalogGrid = new xb.UIPanel({
    style: {
      width: '100%',
      flexDirection: 'column',
      gap: 10,
    },
    children: [catalogRow1, catalogRow2],
  });

  const catalogCard = new xb.UICard({
    size: { width: 0.88, height: 'auto' },
    manipulation: true,
    edge: true,
    style: {
      flexDirection: 'column',
      gap: 12,
      padding: 20,
    },
    children: [
      new xb.UIText({
        text: 'PERSONAL MUSEUM',
        style: {
          fontSize: 22,
          fontWeight: 'bold',
          textAlign: 'center',
          color: '#efe7d6',
        },
      }),
      new xb.UIText({
        text: 'Select a collection or open an exhibit at true scale.',
        style: {
          fontSize: 14,
          textAlign: 'center',
          opacity: 0.78,
          color: '#d4ccc0',
        },
      }),
      filterRow,
      catalogGrid,
      new xb.UIPanel({
        style: {
          width: '100%',
          flexDirection: 'row',
          gap: 10,
          justifyContent: 'center',
        },
        children: [
          new xb.UIButton({
            label: 'Enter Full Space',
            style: { flexGrow: 1, fontSize: 14 },
            onClick: () => callbacks.onSelectMode('full'),
          }),
          new xb.UIButton({
            label: 'Cinematic Gallery',
            style: { flexGrow: 1, fontSize: 14 },
            onClick: () => callbacks.onSelectMode('gallery'),
          }),
        ],
      }),
    ],
  });
  catalogCard.name = 'museum-home-catalog-card';
  catalogCard.position.set(-0.56, 1.38, -1.62);
  catalogCard.rotation.y = 0.24;

  // ---- 2. Traveling Artifact Inspection Card (Full Space & Gallery) ----
  const accessionText = new xb.UIText({
    text: '',
    style: { fontSize: 14, color: '#d8b572', fontWeight: 'bold' },
  });
  const titleText = new xb.UIText({
    text: '',
    style: {
      fontSize: 26,
      fontWeight: 'bold',
      color: '#f5efe4',
      lineHeight: 1.2,
    },
  });
  const metaText = new xb.UIText({
    text: '',
    style: { fontSize: 14, color: '#d1c8b9', lineHeight: 1.25 },
  });
  const descText = new xb.UIText({
    text: '',
    style: { fontSize: 15, color: '#eee8dd', lineHeight: 1.35 },
  });
  const indexText = new xb.UIText({
    text: '1 / 6',
    style: { fontSize: 13, color: '#d8b572', textAlign: 'center' },
  });
  const favBtn = new xb.UIButton({
    label: 'Save',
    style: { fontSize: 13, padding: 8 },
    onClick: () => {
      callbacks.onToggleFavorite(currentArtifactId);
    },
  });
  const dissectLabel = new xb.UIText({
    text: 'Dissect  0%',
    style: { fontSize: 12, color: '#dcd5c8' },
  });
  const dissectSlider = new xb.UISlider({
    ariaLabel: 'Dissect exhibit layers',
    min: EXPLODE_MIN,
    max: EXPLODE_MAX,
    step: 0.02,
    value: 0,
    style: { width: '100%', height: 28 },
    onInput: (val) => callbacks.onSetExplode(val),
  });
  const scaleLabel = new xb.UIText({
    text: 'Scale  1.00×',
    style: { fontSize: 12, color: '#dcd5c8' },
  });
  const scaleSlider = new xb.UISlider({
    ariaLabel: 'Exhibit scale',
    min: SCALE_MIN,
    max: SCALE_MAX,
    step: 0.05,
    value: 1,
    style: { width: '100%', height: 28 },
    onInput: (val) => callbacks.onSetScale(val),
  });
  const rotateToggle = new xb.UIToggle({
    ariaLabel: 'Auto-rotate exhibit',
    checked: true,
    onChange: (checked) => callbacks.onSetAutoRotate(checked),
  });

  let currentArtifactId = ARTIFACTS[0].id;

  const placardCard = new xb.UICard({
    size: { width: 0.56, height: 'auto' },
    manipulation: true,
    edge: true,
    style: {
      flexDirection: 'column',
      gap: 10,
      padding: 18,
    },
    children: [
      new xb.UIPanel({
        style: {
          width: '100%',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        },
        children: [accessionText, favBtn],
      }),
      titleText,
      metaText,
      descText,
      new xb.UIPanel({
        style: {
          width: '100%',
          flexDirection: 'row',
          gap: 8,
          alignItems: 'center',
          justifyContent: 'space-between',
        },
        children: [
          new xb.UIButton({
            label: 'Prev',
            style: { fontSize: 13, flexGrow: 1 },
            onClick: () => callbacks.onStepArtifact(-1),
          }),
          indexText,
          new xb.UIButton({
            label: 'Next',
            style: { fontSize: 13, flexGrow: 1 },
            onClick: () => callbacks.onStepArtifact(1),
          }),
        ],
      }),
      dissectLabel,
      dissectSlider,
      scaleLabel,
      scaleSlider,
      new xb.UIPanel({
        style: {
          width: '100%',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        },
        children: [
          new xb.UIText({
            text: 'Turntable Spin',
            style: { fontSize: 13, color: '#dcd5c8' },
          }),
          rotateToggle,
        ],
      }),
      new xb.UIPanel({
        style: { width: '100%', flexDirection: 'row', gap: 8 },
        children: [
          new xb.UIButton({
            label: 'Catalog',
            style: { fontSize: 12, flexGrow: 1 },
            onClick: () => callbacks.onSelectMode('home'),
          }),
          new xb.UIButton({
            label: 'Gallery',
            style: { fontSize: 12, flexGrow: 1 },
            onClick: () => callbacks.onSelectMode('gallery'),
          }),
          new xb.UIButton({
            label: 'Reset',
            style: { fontSize: 12, flexGrow: 1 },
            onClick: () => callbacks.onResetPose(),
          }),
        ],
      }),
    ],
  });
  placardCard.name = 'museum-artifact-placard-card';
  placardCard.position.set(0.86, 1.34, -1.52);
  placardCard.rotation.y = -0.34;

  const sync = (state: MuseumState) => {
    currentArtifactId = state.activeArtifactId;
    const artifact = getArtifactById(state.activeArtifactId);
    const isFav = state.favorites.includes(artifact.id);
    const visibleIds = new Set(
      filterArtifacts(state.collection).map((a) => a.id),
    );

    // Toggle world-space cards cleanly by mode
    catalogCard.visible = state.mode === 'home';
    placardCard.visible = state.mode !== 'home';

    for (const [colId, btn] of filterButtons.entries()) {
      const active = state.collection === colId;
      btn.style.backgroundColor = active
        ? 'rgba(196, 152, 72, 0.95)'
        : 'rgba(48, 46, 42, 0.9)';
      btn.style.color = active ? '#181612' : '#f2ebe0';
    }

    for (const [id, entry] of gridItemPanels.entries()) {
      entry.panel.visible = visibleIds.has(id);
      const selected = id === state.activeArtifactId;
      entry.panel.style.borderColor = selected
        ? 'rgba(222, 182, 104, 0.95)'
        : 'rgba(216, 181, 114, 0.18)';
      entry.button.label = selected ? 'Active' : 'Inspect';
    }

    accessionText.text = `${artifact.accession}  ·  ${artifact.era}`;
    titleText.text = artifact.title;
    metaText.text = `${artifact.origin}  |  ${artifact.dimensionsCm}`;
    descText.text =
      state.explode > 0.12 ? artifact.dissectNote : artifact.description;
    indexText.text = formatIndexLabel(state.activeArtifactId, state.collection);
    favBtn.label = isFav ? 'Saved' : 'Save';
    favBtn.style.backgroundColor = isFav
      ? 'rgba(196, 152, 72, 0.92)'
      : 'rgba(48, 46, 42, 0.9)';
    favBtn.style.color = isFav ? '#161412' : '#f2ebe0';

    dissectLabel.text = `Dissect  ${Math.round(state.explode * 100)}%`;
    if (Math.abs(dissectSlider.value - state.explode) > 0.005) {
      dissectSlider.value = state.explode;
    }
    scaleLabel.text = `Scale  ${state.scale.toFixed(2)}×`;
    if (Math.abs(scaleSlider.value - state.scale) > 0.005) {
      scaleSlider.value = state.scale;
    }
    rotateToggle.checked = state.autoRotate;
  };

  return { catalogCard, placardCard, sync };
}
