import * as THREE from 'three';
import type { MuseumTextureSet } from './textures';

export interface GalleryArchitecture {
  root: THREE.Group;
  oculusGlow: THREE.Mesh;
  floorRing: THREE.Mesh;
  setAmbientFactor(factor: number): void;
  dispose(): void;
}

function createGalleryArtworkTexture(
  palette: [string, string, string],
  seed: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle architectural geometric relief study
  ctx.fillStyle = palette[1];
  if (seed % 2 === 0) {
    ctx.beginPath();
    ctx.arc(128, 138, 76, Math.PI, 0);
    ctx.lineTo(204, 260);
    ctx.lineTo(52, 260);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = palette[2];
    ctx.beginPath();
    ctx.arc(128, 148, 34, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(46, 56, 164, 208);
    ctx.fillStyle = palette[2];
    ctx.fillRect(72, 118, 112, 112);
    ctx.fillStyle = palette[0];
    ctx.beginPath();
    ctx.arc(128, 174, 38, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Architectural museum rotunda shown in Cinematic Gallery mode.
 * Built with travertine floors, fluted pilasters, coffered dome ceiling,
 * luminous oculus skylight, framed minimalist works, and stone benches.
 */
export function createGalleryArchitecture(
  textures: MuseumTextureSet,
): GalleryArchitecture {
  const root = new THREE.Group();
  root.name = 'cinematic-museum-gallery';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const ownedTex: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8cfc2,
      map: textures.galleryFloor,
      roughness: 0.72,
      metalness: 0.04,
      envMapIntensity: 0.45,
    }),
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8beb0,
      map: textures.plasterWall,
      roughness: 0.94,
      metalness: 0.01,
      envMapIntensity: 0.35,
      side: THREE.BackSide,
    }),
  );
  const columnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4cab9,
      map: textures.travertineAlbedo,
      bumpMap: textures.travertineBump,
      bumpScale: 0.01,
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.45,
    }),
  );
  const basaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b3a38,
      map: textures.basaltAlbedo,
      roughness: 0.78,
      metalness: 0.1,
      envMapIntensity: 0.4,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.brassAlbedo,
      roughnessMap: textures.brassRoughness,
      metalness: 0.9,
      roughness: 0.28,
    }),
  );
  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9d1c5,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.BackSide,
    }),
  );
  const oculusMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf4efe4,
    }),
  );

  // Rotunda floor (y = 0)
  const radius = 7.4;
  const floor = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(radius + 0.2, 64)),
    floorMat,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  // Inlaid brass compass rings on the floor
  const floorRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(1.42, 1.49, 64)),
    brassMat,
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.004;
  root.add(floorRing);

  const outerFloorRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(3.85, 3.92, 64)),
    brassMat,
  );
  outerFloorRing.rotation.x = -Math.PI / 2;
  outerFloorRing.position.y = 0.004;
  root.add(outerFloorRing);

  // Outer curved rotunda wall (height 5.6 m)
  const wallHeight = 5.6;
  const wall = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(radius, radius, wallHeight, 48, 1, true),
    ),
    wallMat,
  );
  wall.position.y = wallHeight / 2;
  root.add(wall);

  // Baseboard plinth ring around wall perimeter
  const baseboard = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(radius - 0.02, radius - 0.02, 0.22, 64, 1, true)),
    basaltMat,
  );
  baseboard.material = trackMat(basaltMat.clone());
  (baseboard.material as THREE.MeshStandardMaterial).side = THREE.BackSide;
  baseboard.position.y = 0.11;
  root.add(baseboard);

  // Upper cornice entablature ring
  const cornice = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(radius - 0.18, 0.22, 14, 64)),
    columnMat,
  );
  cornice.rotation.x = Math.PI / 2;
  cornice.position.y = wallHeight - 0.12;
  root.add(cornice);

  // 8 Fluted classical colonnade pillars around the gallery perimeter
  const columnCount = 8;
  const colRadius = 5.75;
  const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 4.9, 20));
  const capGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.24, 0.76));
  const colBaseGeo = trackGeo(new THREE.BoxGeometry(0.78, 0.26, 0.78));
  const colBrassGeo = trackGeo(new THREE.TorusGeometry(0.305, 0.018, 10, 28));

  for (let i = 0; i < columnCount; i++) {
    const a = (i / columnCount) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * colRadius;
    const z = Math.sin(a) * colRadius;

    const colGroup = new THREE.Group();
    colGroup.position.set(x, 0, z);
    colGroup.rotation.y = -a;

    const base = new THREE.Mesh(colBaseGeo, basaltMat);
    base.position.y = 0.13;
    const shaft = new THREE.Mesh(shaftGeo, columnMat);
    shaft.position.y = 2.71;
    const cap = new THREE.Mesh(capGeo, columnMat);
    cap.position.y = 5.28;
    const brassCollar = new THREE.Mesh(colBrassGeo, brassMat);
    brassCollar.rotation.x = Math.PI / 2;
    brassCollar.position.y = 5.05;

    colGroup.add(base, shaft, cap, brassCollar);
    root.add(colGroup);
  }

  // Coffered dome ceiling with luminous oculus opening
  const dome = new THREE.Mesh(
    trackGeo(
      new THREE.SphereGeometry(
        radius,
        40,
        18,
        0,
        Math.PI * 2,
        0.22,
        Math.PI * 0.42,
      ),
    ),
    ceilingMat,
  );
  dome.position.y = wallHeight - 1.9;
  root.add(dome);

  const oculusRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.75, 0.12, 12, 48)),
    brassMat,
  );
  oculusRim.rotation.x = Math.PI / 2;
  oculusRim.position.y = wallHeight + 2.6;
  root.add(oculusRim);

  const oculusGlow = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(1.72, 48)),
    oculusMat,
  );
  oculusGlow.rotation.x = Math.PI / 2;
  oculusGlow.position.y = wallHeight + 2.62;
  root.add(oculusGlow);

  // Framed minimalist architectural canvases mounted between columns
  const artPalettes: [string, string, string][] = [
    ['#e8dfd0', '#3d4a5c', '#c89b4b'],
    ['#dad3c5', '#8b5e3c', '#2b2d30'],
    ['#e2dcd1', '#2f6b69', '#d6b67c'],
    ['#dfd9cf', '#5a4332', '#b9935a'],
  ];
  const frameGeo = trackGeo(new THREE.BoxGeometry(1.64, 2.08, 0.08));
  const canvasGeo = trackGeo(new THREE.PlaneGeometry(1.42, 1.86));

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const dist = radius - 0.28;
    const artTex = createGalleryArtworkTexture(artPalettes[i], i);
    ownedTex.push(artTex);
    const artMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: artTex,
        roughness: 0.78,
        metalness: 0.02,
        envMapIntensity: 0.35,
      }),
    );

    const frameGroup = new THREE.Group();
    frameGroup.position.set(Math.cos(a) * dist, 2.55, Math.sin(a) * dist);
    frameGroup.lookAt(0, 2.55, 0);

    const frame = new THREE.Mesh(frameGeo, brassMat);
    const canvas = new THREE.Mesh(canvasGeo, artMat);
    canvas.position.z = 0.045;
    frameGroup.add(frame, canvas);
    root.add(frameGroup);
  }

  // Two sculptural honed-stone museum benches flanking the viewing zone
  const benchTopGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.12, 0.52));
  const benchLegGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.36, 0.44));
  const benchSeatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c5347,
      map: textures.mahoganyAlbedo,
      roughness: 0.68,
      metalness: 0.04,
      envMapIntensity: 0.35,
    }),
  );
  for (const side of [-1, 1]) {
    const bench = new THREE.Group();
    bench.position.set(side * 3.1, 0, -1.6);
    bench.rotation.y = side * -0.58;
    const top = new THREE.Mesh(benchTopGeo, benchSeatMat);
    top.position.y = 0.42;
    top.castShadow = true;
    top.receiveShadow = true;
    const legL = new THREE.Mesh(benchLegGeo, basaltMat);
    legL.position.set(-0.62, 0.18, 0);
    const legR = new THREE.Mesh(benchLegGeo, basaltMat);
    legR.position.set(0.62, 0.18, 0);
    bench.add(top, legL, legR);
    root.add(bench);
  }

  return {
    root,
    oculusGlow,
    floorRing,
    setAmbientFactor(factor: number) {
      const f = THREE.MathUtils.clamp(factor, 0.15, 1.0);
      oculusMat.color.setRGB(0.95 * f, 0.93 * f, 0.88 * f);
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of ownedTex) t.dispose();
    },
  };
}
