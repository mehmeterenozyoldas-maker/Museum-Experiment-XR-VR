import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as xb from 'xrblocks';
import {
  createArtifactMesh,
  type BuiltArtifact,
} from './artifacts';
import { MuseumAudio } from './audio';
import {
  getArtifactById,
  type CollectionId,
  type ExperienceMode,
  type LightingMood,
} from './catalog';
import {
  createGalleryArchitecture,
  type GalleryArchitecture,
} from './gallery';
import { createMuseumHud, type MuseumHud } from './hud';
import {
  PEDESTAL_TOP_Y,
  createMuseumPedestal,
  type MuseumPedestal,
} from './pedestal';
import {
  FAVORITES_STORAGE_KEY,
  clampExplode,
  clampScale,
  createInitialState,
  getDefaultLightingForMode,
  parseFavoritesJson,
  selectArtifact,
  selectCollection,
  serializeFavorites,
  stepArtifactId,
  toggleFavorite,
  type MuseumState,
} from './state';
import {
  createMuseumTextures,
  type MuseumTextureSet,
} from './textures';
import {
  createSpatialMuseumUI,
  type SpatialUIHandles,
} from './ui';

interface LightingPreset {
  bg: THREE.Color;
  fogDensity: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimIntensity: number;
  accentIntensity: number;
  oculusFactor: number;
}

const LIGHTING_PRESETS: Record<LightingMood, LightingPreset> = {
  daylight: {
    bg: new THREE.Color(0xcfc6b8),
    fogDensity: 0.032,
    keyColor: new THREE.Color(0xfff1dc),
    keyIntensity: 1.75,
    hemiSky: new THREE.Color(0xc0d4eb),
    hemiGround: new THREE.Color(0x5a4f42),
    hemiIntensity: 0.95,
    rimIntensity: 0.85,
    accentIntensity: 0.95,
    oculusFactor: 0.92,
  },
  evening: {
    bg: new THREE.Color(0x232a36),
    fogDensity: 0.048,
    keyColor: new THREE.Color(0xffcfa0),
    keyIntensity: 1.65,
    hemiSky: new THREE.Color(0x526b94),
    hemiGround: new THREE.Color(0x2c241d),
    hemiIntensity: 0.72,
    rimIntensity: 1.15,
    accentIntensity: 1.65,
    oculusFactor: 0.36,
  },
  spotlight: {
    bg: new THREE.Color(0x161412),
    fogDensity: 0.058,
    keyColor: new THREE.Color(0xffe7c2),
    keyIntensity: 2.25,
    hemiSky: new THREE.Color(0x3a4252),
    hemiGround: new THREE.Color(0x1f1914),
    hemiIntensity: 0.42,
    rimIntensity: 1.35,
    accentIntensity: 2.15,
    oculusFactor: 0.24,
  },
};

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function readSavedFavorites(): string[] {
  try {
    return parseFavoritesJson(localStorage.getItem(FAVORITES_STORAGE_KEY));
  } catch {
    return [];
  }
}

function saveFavorites(favorites: readonly string[]): void {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, serializeFavorites(favorites));
  } catch {
    // Ignore storage quota or sandbox restrictions gracefully.
  }
}

function readInitialModeFromUrl(): ExperienceMode {
  if (typeof window === 'undefined') return 'full';
  const param = new URLSearchParams(window.location.search).get('mode');
  if (param === 'home' || param === 'full' || param === 'gallery') return param;
  return 'full';
}

// Module-scope scratch math helpers (zero allocations in update loop)
const _tmpBg = new THREE.Color();
const _tmpFog = new THREE.FogExp2(0xdfd8cd, 0.042);

export class MuseumExperience extends xb.Script {
  private isSoftwareGl = false;
  private textures!: MuseumTextureSet;
  private audio = new MuseumAudio();
  private pedestal!: MuseumPedestal;
  private gallery!: GalleryArchitecture;
  private spatialUI!: SpatialUIHandles;
  private hud!: MuseumHud;

  private stageRoot = new THREE.Group();
  private artifactAnchor = new THREE.Group();
  private artifactSpinGroup = new THREE.Group();
  private activeArtifact: BuiltArtifact | null = null;

  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private accentLight!: THREE.PointLight;
  private envTexture: THREE.Texture | null = null;
  private dustPoints: THREE.Points | null = null;
  private dustMat: THREE.PointsMaterial | null = null;
  private dustGeo: THREE.BufferGeometry | null = null;

  private state: MuseumState = createInitialState(
    readSavedFavorites(),
    readInitialModeFromUrl(),
  );

  private currentExplode = 0;
  private currentScale = 1;
  private currentStageX = 0;
  private currentAmbientOculus = 1;
  private spawnProgress = 1;
  private elapsed = 0;
  private isUserManipulating = false;
  private inXRSession = false;

  init() {
    this.isSoftwareGl = detectSoftwareGl();

    // Configure XR Blocks renderer safely for crisp museum PBR tone mapping
    const rawRenderer = xb.core.renderer;
    let maxAniso = 2;
    if (rawRenderer instanceof THREE.WebGLRenderer) {
      rawRenderer.outputColorSpace = THREE.SRGBColorSpace;
      rawRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      rawRenderer.toneMappingExposure = 1.08;
      rawRenderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
      );
      rawRenderer.shadowMap.enabled = !this.isSoftwareGl;
      rawRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

      // Generate procedural RoomEnvironment reflections (mandatory for brushed brass & obsidian)
      const pmrem = new THREE.PMREMGenerator(rawRenderer);
      const roomEnv = new RoomEnvironment();
      this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
      xb.scene.environment = this.envTexture;
      xb.scene.environmentIntensity = 0.65;
      roomEnv.dispose();
      pmrem.dispose();

      if (!this.isSoftwareGl) {
        maxAniso = rawRenderer.capabilities.getMaxAnisotropy();
      }
    }

    // Initial background matched to active mood (fog applied only in Gallery mode)
    const initialPreset = LIGHTING_PRESETS[this.state.lighting];
    xb.scene.background = initialPreset.bg.clone();
    _tmpFog.color.copy(initialPreset.bg);
    _tmpFog.density = initialPreset.fogDensity;
    xb.scene.fog = this.state.mode === 'gallery' ? _tmpFog : null;

    this.textures = createMuseumTextures(maxAniso);

    // Build warm/cool 3-point museum lighting rig
    this.setupLighting(initialPreset);

    // Stage root holds pedestal + interactive exhibit grounded flush on room floor y = 0
    this.stageRoot.name = 'museum-stage';
    this.stageRoot.position.set(0, 0, -1.65);
    this.add(this.stageRoot);

    // Grounded museum pedestal
    this.pedestal = createMuseumPedestal(this.textures);
    this.stageRoot.add(this.pedestal.root);

    // Interactive exhibit manipulation anchor perched flush on PEDESTAL_TOP_Y
    this.artifactAnchor.name = 'interactive-artifact-anchor';
    this.artifactAnchor.position.set(0, PEDESTAL_TOP_Y, 0);
    this.artifactAnchor.xb = {
      manipulation: {
        actions: {
          translate: true,
          rotate: { axis: 'y' },
          scale: { minScale: 0.5, maxScale: 1.9 },
        },
      },
    };
    this.artifactAnchor.add(this.artifactSpinGroup);
    this.stageRoot.add(this.artifactAnchor);

    // Cinematic Gallery rotunda centered around the pedestal
    this.gallery = createGalleryArchitecture(this.textures);
    this.gallery.root.position.set(0, 0, -1.65);
    this.add(this.gallery.root);

    // Soft floating gallery dust motes inside spotlight column
    this.setupDustMotes();

    // Build XR Blocks world-space spatial UI cards
    const callbacks = {
      onSelectMode: (mode: ExperienceMode) => this.handleSelectMode(mode),
      onSelectCollection: (col: CollectionId) =>
        this.handleSelectCollection(col),
      onSelectArtifact: (id: string) => this.handleSelectArtifact(id),
      onStepArtifact: (delta: number) => this.handleStepArtifact(delta),
      onToggleFavorite: (id: string) => this.handleToggleFavorite(id),
      onSetScale: (v: number) => this.handleSetScale(v),
      onSetExplode: (v: number) => this.handleSetExplode(v),
      onSetAutoRotate: (v: boolean) => this.handleSetAutoRotate(v),
      onSetShowHalo: (v: boolean) => this.handleSetShowHalo(v),
      onSetLighting: (mood: LightingMood) => this.handleSetLighting(mood),
      onSetMuted: (m: boolean) => this.handleSetMuted(m),
      onSetDockCollapsed: (c: boolean) => this.handleSetDockCollapsed(c),
      onResetPose: () => this.handleResetPose(),
    };

    this.spatialUI = createSpatialMuseumUI(this.textures.thumbnails, callbacks);
    this.add(this.spatialUI.catalogCard);
    this.add(this.spatialUI.placardCard);

    // Build accessible DOM overlay & collapsible bottom control dock
    this.hud = createMuseumHud(this.textures.thumbnails, callbacks);

    // Mount initial exhibit and sync UI
    this.mountArtifact(this.state.activeArtifactId);
    this.applyModeVisibility();
    this.syncAllUI();
  }

  private setupLighting(preset: LightingPreset) {
    this.hemiLight = new THREE.HemisphereLight(
      preset.hemiSky,
      preset.hemiGround,
      preset.hemiIntensity,
    );
    this.hemiLight.position.set(0, 8, 0);
    this.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(
      preset.keyColor,
      preset.keyIntensity,
    );
    this.keyLight.position.set(2.8, 5.2, 2.2);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.near = 0.5;
      this.keyLight.shadow.camera.far = 16;
      this.keyLight.shadow.camera.left = -2.4;
      this.keyLight.shadow.camera.right = 2.4;
      this.keyLight.shadow.camera.top = 2.8;
      this.keyLight.shadow.camera.bottom = -1.6;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xb8d1ef, preset.rimIntensity);
    this.rimLight.position.set(-3.2, 3.0, -4.4);
    this.add(this.rimLight);

    this.accentLight = new THREE.PointLight(
      0xffd699,
      preset.accentIntensity,
      5.2,
      2,
    );
    this.accentLight.position.set(0, PEDESTAL_TOP_Y + 0.95, 0.35);
    this.stageRoot.add(this.accentLight);
  }

  private setupDustMotes() {
    const count = 48;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 * 5;
      const radius = 0.45 + ((i * 37) % 100) / 48;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 0.65 + ((i * 53) % 100) / 38;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(positions, 3),
    );
    this.dustMat = new THREE.PointsMaterial({
      color: 0xf8e5bc,
      map: this.textures.dustParticle,
      size: 0.045,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.dustPoints.name = 'gallery-dust-motes';
    this.stageRoot.add(this.dustPoints);
  }

  private mountArtifact(id: string) {
    if (this.activeArtifact) {
      this.artifactSpinGroup.remove(this.activeArtifact.root);
      this.activeArtifact.dispose();
      this.activeArtifact = null;
    }
    const spec = getArtifactById(id);
    const built = createArtifactMesh(id, this.textures, this.isSoftwareGl);
    this.activeArtifact = built;
    this.artifactSpinGroup.add(built.root);

    // Reset anchor pose to flush pedestal top
    this.artifactAnchor.position.set(0, PEDESTAL_TOP_Y, 0);
    this.artifactAnchor.rotation.set(0, 0, 0);
    this.artifactSpinGroup.rotation.set(0, 0, 0);
    this.currentScale = spec.defaultScale;
    this.currentExplode = 0;
    this.spawnProgress = 0.0;
    this.artifactAnchor.scale.setScalar(spec.defaultScale * 0.86);

    this.pedestal.setAccentColor(spec.accentHex);
  }

  private applyModeVisibility() {
    const isGallery = this.state.mode === 'gallery';

    this.gallery.root.visible = isGallery;
    xb.scene.fog = isGallery ? _tmpFog : null;
    this.pedestal.setHaloVisible(this.state.showHalo);
    if (this.dustPoints) {
      this.dustPoints.visible = isGallery;
    }
  }

  private syncAllUI() {
    this.spatialUI.sync(this.state);
    this.hud.sync(this.state);
  }

  // ---- Domain Actions ----
  private handleSelectMode(mode: ExperienceMode) {
    if (this.state.mode === mode) return;
    const nextLighting =
      mode === 'gallery'
        ? getDefaultLightingForMode(mode)
        : this.state.mode === 'gallery'
          ? 'daylight'
          : this.state.lighting;
    this.state = {
      ...this.state,
      mode,
      lighting: nextLighting,
    };
    this.audio.playModeTransition(mode === 'gallery');
    this.applyModeVisibility();
    // Apply lighting mood immediately when entering/leaving Cinematic Gallery
    this.applyLightingInstant(LIGHTING_PRESETS[this.state.lighting]);
    this.syncAllUI();
  }

  private applyLightingInstant(preset: LightingPreset) {
    if (xb.scene.background instanceof THREE.Color) {
      xb.scene.background.copy(preset.bg);
    }
    _tmpFog.color.copy(preset.bg);
    _tmpFog.density = preset.fogDensity;
    this.keyLight.color.copy(preset.keyColor);
    this.keyLight.intensity = preset.keyIntensity;
    this.hemiLight.color.copy(preset.hemiSky);
    this.hemiLight.groundColor.copy(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;
    this.rimLight.intensity = preset.rimIntensity;
    this.accentLight.intensity = preset.accentIntensity;
    this.currentAmbientOculus = preset.oculusFactor;
    this.gallery.setAmbientFactor(preset.oculusFactor);
  }

  private handleSelectCollection(collection: CollectionId) {
    const prevId = this.state.activeArtifactId;
    this.state = selectCollection(this.state, collection);
    this.audio.playSoftTick();
    if (this.state.activeArtifactId !== prevId) {
      this.mountArtifact(this.state.activeArtifactId);
    }
    this.syncAllUI();
  }

  private handleSelectArtifact(artifactId: string) {
    if (artifactId === this.state.activeArtifactId) return;
    this.state = selectArtifact(this.state, artifactId);
    this.audio.playArtifactChime();
    this.mountArtifact(this.state.activeArtifactId);
    this.syncAllUI();
  }

  private handleStepArtifact(delta: number) {
    const nextId = stepArtifactId(
      this.state.activeArtifactId,
      delta,
      this.state.collection,
    );
    this.handleSelectArtifact(nextId);
  }

  private handleToggleFavorite(artifactId: string) {
    const favorites = toggleFavorite(this.state.favorites, artifactId);
    this.state = { ...this.state, favorites };
    saveFavorites(favorites);
    this.audio.playSoftTick();
    this.syncAllUI();
  }

  private handleSetScale(value: number) {
    this.state = { ...this.state, scale: clampScale(value) };
    this.syncAllUI();
  }

  private handleSetExplode(value: number) {
    this.state = { ...this.state, explode: clampExplode(value) };
    this.syncAllUI();
  }

  private handleSetAutoRotate(value: boolean) {
    this.state = { ...this.state, autoRotate: value };
    this.audio.playSoftTick();
    this.syncAllUI();
  }

  private handleSetShowHalo(value: boolean) {
    this.state = { ...this.state, showHalo: value };
    this.pedestal.setHaloVisible(value);
    this.audio.playSoftTick();
    this.syncAllUI();
  }

  private handleSetLighting(mood: LightingMood) {
    this.state = { ...this.state, lighting: mood };
    this.audio.playSoftTick();
    this.syncAllUI();
  }

  private handleSetMuted(muted: boolean) {
    this.state = { ...this.state, muted };
    this.audio.setMuted(muted);
    if (!muted) this.audio.playSoftTick();
    this.syncAllUI();
  }

  private handleSetDockCollapsed(collapsed: boolean) {
    this.state = { ...this.state, dockCollapsed: collapsed };
    this.syncAllUI();
  }

  private handleResetPose() {
    const spec = getArtifactById(this.state.activeArtifactId);
    this.state = {
      ...this.state,
      scale: spec.defaultScale,
      explode: 0,
      autoRotate: true,
    };
    this.artifactAnchor.position.set(0, PEDESTAL_TOP_Y, 0);
    this.artifactAnchor.rotation.set(0, 0, 0);
    this.artifactSpinGroup.rotation.set(0, 0, 0);
    this.audio.playResetThud();
    this.syncAllUI();
  }

  // ---- XR Lifecycle & Interaction Hooks ----
  onXRSessionStarted() {
    this.inXRSession = true;
    this.applyModeVisibility();
  }

  onXRSessionEnded() {
    this.inXRSession = false;
    this.applyModeVisibility();
  }

  onObjectManipulate(event: xb.ManipulationEvent) {
    if (event.target !== this.artifactAnchor) return;
    if (event.phase === 'start') {
      this.isUserManipulating = true;
    } else if (event.phase === 'update') {
      const clamped = clampScale(this.artifactAnchor.scale.x);
      if (Math.abs(clamped - this.state.scale) > 0.02) {
        this.state = { ...this.state, scale: clamped };
        this.currentScale = clamped;
        this.syncAllUI();
      }
    } else if (event.phase === 'end' || event.phase === 'cancel') {
      this.isUserManipulating = false;
      this.state = {
        ...this.state,
        scale: clampScale(this.artifactAnchor.scale.x),
      };
      this.currentScale = this.state.scale;
      this.syncAllUI();
    }
  }

  onObjectSelectStart(event: xb.SelectEvent) {
    if (event.target === this.artifactAnchor) {
      event.stopGlobalPropagation();
    }
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    this.elapsed += dt;

    // 1. Smoothly shift stage right in Home Space so catalog sits cleanly beside artifact
    const targetStageX = this.state.mode === 'home' ? 0.42 : 0.0;
    this.currentStageX = THREE.MathUtils.damp(
      this.currentStageX,
      targetStageX,
      5.5,
      dt,
    );
    this.stageRoot.position.x = this.currentStageX;

    // 2. Smoothly interpolate lighting mood & horizon-matched fog
    const preset = LIGHTING_PRESETS[this.state.lighting];
    const dampLambda = 4.2;
    const t = 1 - Math.exp(-dampLambda * dt);

    if (xb.scene.background instanceof THREE.Color) {
      _tmpBg.copy(xb.scene.background).lerp(preset.bg, t);
      xb.scene.background.copy(_tmpBg);
      _tmpFog.color.copy(_tmpBg);
    }
    _tmpFog.density = THREE.MathUtils.damp(
      _tmpFog.density,
      preset.fogDensity,
      dampLambda,
      dt,
    );
    this.keyLight.color.lerp(preset.keyColor, t);
    this.keyLight.intensity = THREE.MathUtils.damp(
      this.keyLight.intensity,
      preset.keyIntensity,
      dampLambda,
      dt,
    );
    this.hemiLight.color.lerp(preset.hemiSky, t);
    this.hemiLight.groundColor.lerp(preset.hemiGround, t);
    this.hemiLight.intensity = THREE.MathUtils.damp(
      this.hemiLight.intensity,
      preset.hemiIntensity,
      dampLambda,
      dt,
    );
    this.rimLight.intensity = THREE.MathUtils.damp(
      this.rimLight.intensity,
      preset.rimIntensity,
      dampLambda,
      dt,
    );
    this.accentLight.intensity = THREE.MathUtils.damp(
      this.accentLight.intensity,
      preset.accentIntensity,
      dampLambda,
      dt,
    );
    this.currentAmbientOculus = THREE.MathUtils.damp(
      this.currentAmbientOculus,
      preset.oculusFactor,
      dampLambda,
      dt,
    );
    this.gallery.setAmbientFactor(this.currentAmbientOculus);

    // 3. Pedestal halo pulse
    this.pedestal.update(this.elapsed);

    // 4. Artifact entrance spring, turntable spin, hover, scale & Dissect interpolation
    if (this.activeArtifact) {
      const spec = getArtifactById(this.activeArtifact.id);
      this.spawnProgress = THREE.MathUtils.damp(this.spawnProgress, 1, 7.5, dt);

      if (!this.isUserManipulating) {
        this.currentScale = THREE.MathUtils.damp(
          this.currentScale,
          this.state.scale,
          8.0,
          dt,
        );
        const entrance = 0.86 + this.spawnProgress * 0.14;
        this.artifactAnchor.scale.setScalar(this.currentScale * entrance);

        if (this.state.autoRotate) {
          this.artifactSpinGroup.rotation.y += spec.turntableSpeed * dt;
        }
      }

      // Delicate vertical float for contemporary hovering sculpture
      if (spec.floatAmplitude > 0) {
        this.activeArtifact.root.position.y =
          Math.sin(this.elapsed * 1.4) * spec.floatAmplitude;
      }

      // Smoothly expand / collapse dissectable parts
      this.currentExplode = THREE.MathUtils.damp(
        this.currentExplode,
        this.state.explode,
        7.0,
        dt,
      );
      for (const part of this.activeArtifact.explodables) {
        part.object.position
          .copy(part.restPos)
          .addScaledVector(part.explodeOffset, this.currentExplode);
      }

      this.activeArtifact.update(this.elapsed, dt);
    }

    // 5. Slow atmospheric rotation of gallery dust motes
    if (this.dustPoints && this.dustPoints.visible) {
      this.dustPoints.rotation.y = this.elapsed * 0.04;
    }
  }

  dispose() {
    if (this.activeArtifact) {
      this.activeArtifact.dispose();
      this.activeArtifact = null;
    }
    this.pedestal.dispose();
    this.gallery.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.hud.dispose();
    this.dustGeo?.dispose();
    this.dustMat?.dispose();
    if (this.envTexture) {
      this.envTexture.dispose();
      xb.scene.environment = null;
      this.envTexture = null;
    }
    xb.scene.fog = null;
  }
}
