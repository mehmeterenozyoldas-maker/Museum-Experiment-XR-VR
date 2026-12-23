import * as THREE from 'three';
import type { MuseumTextureSet } from './textures';

export interface ExplodablePart {
  object: THREE.Object3D;
  restPos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  restRot?: THREE.Euler;
  explodeRot?: THREE.Euler;
}

export interface BuiltArtifact {
  id: string;
  root: THREE.Group;
  explodables: ExplodablePart[];
  update(elapsed: number, delta: number): void;
  dispose(): void;
}

function trackResources(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
) {
  return {
    geo<T extends THREE.BufferGeometry>(g: T): T {
      geometries.push(g);
      return g;
    },
    mat<T extends THREE.Material>(m: T): T {
      materials.push(m);
      return m;
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}

function enableShadows(group: THREE.Object3D) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
}

function addExplodable(
  list: ExplodablePart[],
  object: THREE.Object3D,
  explodeOffset: [number, number, number],
  explodeRot?: [number, number, number],
) {
  list.push({
    object,
    restPos: object.position.clone(),
    explodeOffset: new THREE.Vector3(...explodeOffset),
    restRot: explodeRot ? object.rotation.clone() : undefined,
    explodeRot: explodeRot ? new THREE.Euler(...explodeRot) : undefined,
  });
}

function createGearShape(
  teeth: number,
  innerRadius: number,
  outerRadius: number,
  boreRadius: number,
): THREE.Shape {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.48;
    const a3 = a0 + step * 0.72;
    const p0x = Math.cos(a0) * innerRadius;
    const p0y = Math.sin(a0) * innerRadius;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);
    shape.lineTo(Math.cos(a1) * outerRadius, Math.sin(a1) * outerRadius);
    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    shape.lineTo(Math.cos(a3) * innerRadius, Math.sin(a3) * innerRadius);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, boreRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  if (innerRadius > boreRadius * 2.1) {
    const spokeCount = 4;
    for (let s = 0; s < spokeCount; s++) {
      const a = (s / spokeCount) * Math.PI * 2 + 0.3;
      const cutout = new THREE.Path();
      const rMid = (innerRadius + boreRadius) * 0.5;
      cutout.absarc(
        Math.cos(a) * rMid,
        Math.sin(a) * rMid,
        (innerRadius - boreRadius) * 0.25,
        0,
        Math.PI * 2,
        true,
      );
      shape.holes.push(cutout);
    }
  }
  return shape;
}

/** 1. Celestial Armillary Sphere */
function buildArmillarySphere(
  textures: MuseumTextureSet,
  isSoftwareGl: boolean,
): BuiltArtifact {
  const root = new THREE.Group();
  root.name = 'artifact-armillary-sphere';
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const r = trackResources(geos, mats);
  const explodables: ExplodablePart[] = [];

  const brassMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.brassAlbedo,
      roughnessMap: textures.brassRoughness,
      metalness: 0.92,
      roughness: 0.26,
      clearcoat: 0.3,
    }),
  );
  const antiqueBrassMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xb0843e,
      metalness: 0.85,
      roughness: 0.42,
    }),
  );
  const walnutMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.mahoganyAlbedo,
      roughness: 0.62,
      metalness: 0.04,
    }),
  );
  const zodiacMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.zodiacBand,
      metalness: 0.65,
      roughness: 0.36,
      side: THREE.DoubleSide,
    }),
  );
  const lapisMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.lapisGlobe,
      roughness: 0.24,
      metalness: 0.14,
      clearcoat: 0.8,
      clearcoatRoughness: 0.14,
    }),
  );
  const sunMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xf4c869,
      emissive: 0x9c6514,
      emissiveIntensity: 0.55,
      metalness: 0.9,
      roughness: 0.2,
    }),
  );

  // Turned walnut base + brass foot collar (bottom-center at y = 0)
  const baseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.145, 0),
    new THREE.Vector2(0.145, 0.022),
    new THREE.Vector2(0.125, 0.036),
    new THREE.Vector2(0.112, 0.045),
    new THREE.Vector2(0.056, 0.072),
    new THREE.Vector2(0.032, 0.13),
    new THREE.Vector2(0.044, 0.148),
    new THREE.Vector2(0.024, 0.168),
    new THREE.Vector2(0, 0.168),
  ];
  const stand = new THREE.Mesh(
    r.geo(new THREE.LatheGeometry(baseProfile, 36)),
    walnutMat,
  );
  root.add(stand);

  const footRing = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.135, 0.008, 14, 42)),
    brassMat,
  );
  footRing.rotation.x = Math.PI / 2;
  footRing.position.y = 0.026;
  root.add(footRing);

  const cradleGroup = new THREE.Group();
  cradleGroup.position.y = 0.168;
  root.add(cradleGroup);

  const cradleCup = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.032, 0.02, 0.028, 24)),
    brassMat,
  );
  cradleCup.position.y = 0.014;
  cradleGroup.add(cradleCup);

  const centerY = 0.37;
  const sphereHub = new THREE.Group();
  sphereHub.position.y = centerY;
  root.add(sphereHub);

  // Meridian outer ring
  const meridianRing = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.195, 0.0095, 16, 64)),
    brassMat,
  );
  sphereHub.add(meridianRing);
  addExplodable(explodables, meridianRing, [0, 0.09, 0.08]);

  // Horizon ring (flat)
  const horizonRing = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.228, 0.228, 0.014, 56, 1, true)),
    zodiacMat,
  );
  horizonRing.position.y = 0;
  sphereHub.add(horizonRing);
  addExplodable(explodables, horizonRing, [0, -0.075, 0]);

  const horizonRim = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.228, 0.0055, 10, 56)),
    brassMat,
  );
  horizonRim.rotation.x = Math.PI / 2;
  horizonRim.position.y = 0.007;
  horizonRing.add(horizonRim);

  // Tilted zodiac ecliptic band
  const eclipticGroup = new THREE.Group();
  eclipticGroup.rotation.z = THREE.MathUtils.degToRad(23.5);
  sphereHub.add(eclipticGroup);

  const eclipticBand = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.172, 0.172, 0.034, 56, 1, true)),
    zodiacMat,
  );
  eclipticGroup.add(eclipticBand);
  addExplodable(explodables, eclipticGroup, [0.11, 0.06, 0]);

  const eclipticEdgeTop = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.172, 0.004, 10, 56)),
    brassMat,
  );
  eclipticEdgeTop.rotation.x = Math.PI / 2;
  eclipticEdgeTop.position.y = 0.017;
  eclipticBand.add(eclipticEdgeTop);

  // Equatorial & colure rings
  const equatorialRing = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.15, 0.006, 12, 48)),
    antiqueBrassMat,
  );
  equatorialRing.rotation.x = Math.PI / 2;
  sphereHub.add(equatorialRing);
  addExplodable(explodables, equatorialRing, [-0.09, 0.04, -0.06]);

  const colureRing = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.135, 0.005, 12, 48)),
    brassMat,
  );
  colureRing.rotation.y = Math.PI / 2;
  sphereHub.add(colureRing);
  addExplodable(explodables, colureRing, [0, 0.07, -0.1]);

  // Axis needle & finial
  const axisRod = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.45, 12)),
    brassMat,
  );
  axisRod.rotation.z = THREE.MathUtils.degToRad(23.5);
  sphereHub.add(axisRod);

  const finial = new THREE.Mesh(
    r.geo(new THREE.ConeGeometry(0.014, 0.042, 16)),
    brassMat,
  );
  finial.position.set(
    -Math.sin(THREE.MathUtils.degToRad(23.5)) * 0.23,
    Math.cos(THREE.MathUtils.degToRad(23.5)) * 0.23,
    0,
  );
  finial.rotation.z = THREE.MathUtils.degToRad(23.5);
  sphereHub.add(finial);
  addExplodable(explodables, finial, [0, 0.14, 0]);

  // Core terrestrial lapis globe
  const globe = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.064, 32, 24)),
    lapisMat,
  );
  globe.rotation.z = THREE.MathUtils.degToRad(23.5);
  sphereHub.add(globe);
  addExplodable(explodables, globe, [0, 0.03, 0.11]);

  // Orbiting sun satellite bead
  const orbitPivot = new THREE.Group();
  orbitPivot.rotation.z = THREE.MathUtils.degToRad(23.5);
  sphereHub.add(orbitPivot);
  const sunBead = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.015, isSoftwareGl ? 14 : 20, 14)),
    sunMat,
  );
  sunBead.position.set(0.118, 0, 0);
  orbitPivot.add(sunBead);

  enableShadows(root);

  return {
    id: 'armillary-sphere',
    root,
    explodables,
    update(elapsed, delta) {
      globe.rotation.y += delta * 0.25;
      orbitPivot.rotation.y = elapsed * 0.65;
      equatorialRing.rotation.z = Math.sin(elapsed * 0.35) * 0.08;
    },
    dispose() {
      r.dispose();
    },
  };
}

/** 2. Imperial Ming Blue-and-White Amphora */
function buildMingAmphora(
  textures: MuseumTextureSet,
  _isSoftwareGl: boolean,
): BuiltArtifact {
  const root = new THREE.Group();
  root.name = 'artifact-ming-amphora';
  const r = trackResources([], []);
  const explodables: ExplodablePart[] = [];

  const porcelainMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.porcelainAlbedo,
      roughness: 0.14,
      metalness: 0.02,
      clearcoat: 0.96,
      clearcoatRoughness: 0.08,
    }),
  );
  const giltMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9b366,
      map: textures.brassAlbedo,
      roughnessMap: textures.brassRoughness,
      metalness: 0.94,
      roughness: 0.26,
    }),
  );
  const clayCoreMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xa45e42,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  // Gilt bronze foot ring sitting flush at y = 0
  const foot = new THREE.Mesh(
    r.geo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.098, 0),
          new THREE.Vector2(0.106, 0.016),
          new THREE.Vector2(0.088, 0.032),
          new THREE.Vector2(0.082, 0.044),
          new THREE.Vector2(0, 0.044),
        ],
        40,
      ),
    ),
    giltMat,
  );
  root.add(foot);
  addExplodable(explodables, foot, [0, -0.025, 0]);

  // Inner terracotta structural core (revealed on dissect!)
  const innerCore = new THREE.Mesh(
    r.geo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0.04),
          new THREE.Vector2(0.068, 0.06),
          new THREE.Vector2(0.095, 0.18),
          new THREE.Vector2(0.086, 0.28),
          new THREE.Vector2(0.038, 0.36),
          new THREE.Vector2(0.032, 0.43),
        ],
        28,
      ),
    ),
    clayCoreMat,
  );
  root.add(innerCore);
  addExplodable(explodables, innerCore, [0, 0.02, -0.08]);

  // Outer Ming glazed porcelain amphora body
  const vaseBody = new THREE.Mesh(
    r.geo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.072, 0.038),
          new THREE.Vector2(0.086, 0.07),
          new THREE.Vector2(0.132, 0.175),
          new THREE.Vector2(0.146, 0.245),
          new THREE.Vector2(0.128, 0.315),
          new THREE.Vector2(0.064, 0.372),
          new THREE.Vector2(0.048, 0.425),
          new THREE.Vector2(0.062, 0.468),
          new THREE.Vector2(0.074, 0.492),
          new THREE.Vector2(0.062, 0.496),
          new THREE.Vector2(0.042, 0.432),
        ],
        48,
      ),
    ),
    porcelainMat,
  );
  root.add(vaseBody);
  addExplodable(explodables, vaseBody, [0, 0.085, 0]);

  // Sculpted dragon-ear twin handles via TubeGeometry
  const makeHandle = (sign: number) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sign * 0.056, 0.435, 0),
      new THREE.Vector3(sign * 0.138, 0.448, 0),
      new THREE.Vector3(sign * 0.172, 0.36, 0),
      new THREE.Vector3(sign * 0.134, 0.285, 0),
    ]);
    const mesh = new THREE.Mesh(
      r.geo(new THREE.TubeGeometry(curve, 28, 0.014, 12, false)),
      giltMat,
    );
    const finial = new THREE.Mesh(
      r.geo(new THREE.SphereGeometry(0.019, 14, 12)),
      giltMat,
    );
    finial.position.set(sign * 0.146, 0.432, 0);
    mesh.add(finial);
    return mesh;
  };
  const leftHandle = makeHandle(-1);
  const rightHandle = makeHandle(1);
  root.add(leftHandle, rightHandle);
  addExplodable(explodables, leftHandle, [-0.11, 0.05, 0]);
  addExplodable(explodables, rightHandle, [0.11, 0.05, 0]);

  // Lip gilt collar
  const lipRing = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.072, 0.008, 12, 36)),
    giltMat,
  );
  lipRing.rotation.x = Math.PI / 2;
  lipRing.position.y = 0.494;
  root.add(lipRing);
  addExplodable(explodables, lipRing, [0, 0.18, 0]);

  enableShadows(root);

  return {
    id: 'ming-amphora',
    root,
    explodables,
    update() {},
    dispose() {
      r.dispose();
    },
  };
}

/** 3. Laurel Laureate Bust (Carrara Marble) */
function buildCorinthianBust(
  textures: MuseumTextureSet,
  _isSoftwareGl: boolean,
): BuiltArtifact {
  const root = new THREE.Group();
  root.name = 'artifact-corinthian-bust';
  const r = trackResources([], []);
  const explodables: ExplodablePart[] = [];

  const marbleMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.marbleAlbedo,
      bumpMap: textures.marbleBump,
      bumpScale: 0.006,
      roughness: 0.48,
      metalness: 0.02,
      clearcoat: 0.18,
    }),
  );
  const bronzeMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0x3b352e,
      metalness: 0.78,
      roughness: 0.38,
    }),
  );
  const goldMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe3bf6d,
      metalness: 0.94,
      roughness: 0.22,
      clearcoat: 0.25,
    }),
  );

  // Dark bronze square plinth sitting at y = 0
  const plinth = new THREE.Mesh(
    r.geo(new THREE.BoxGeometry(0.185, 0.044, 0.185)),
    bronzeMat,
  );
  plinth.position.y = 0.022;
  root.add(plinth);

  // Fluted marble socle waist
  const socle = new THREE.Mesh(
    r.geo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.082, 0.044),
          new THREE.Vector2(0.088, 0.06),
          new THREE.Vector2(0.052, 0.095),
          new THREE.Vector2(0.044, 0.135),
          new THREE.Vector2(0.068, 0.155),
          new THREE.Vector2(0.062, 0.172),
        ],
        32,
      ),
    ),
    marbleMat,
  );
  root.add(socle);
  addExplodable(explodables, socle, [0, -0.02, 0]);

  const goldCollar = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.052, 0.007, 12, 32)),
    goldMat,
  );
  goldCollar.rotation.x = Math.PI / 2;
  goldCollar.position.y = 0.155;
  root.add(goldCollar);

  // Sculpted toga shoulders & chest
  const chestGroup = new THREE.Group();
  chestGroup.position.y = 0.255;
  root.add(chestGroup);
  const shoulders = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.14, 28, 22)),
    marbleMat,
  );
  shoulders.scale.set(1.24, 0.72, 0.68);
  chestGroup.add(shoulders);

  // Draped toga sash
  const sash = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.125, 0.026, 14, 32, Math.PI * 1.15)),
    marbleMat,
  );
  sash.rotation.set(Math.PI * 0.22, -Math.PI * 0.12, Math.PI * 0.62);
  sash.position.set(0.01, -0.01, 0.018);
  chestGroup.add(sash);
  const clasp = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.02, 0.02, 0.014, 18)),
    goldMat,
  );
  clasp.rotation.x = Math.PI / 2 - 0.3;
  clasp.position.set(0.088, 0.052, 0.068);
  chestGroup.add(clasp);
  addExplodable(explodables, chestGroup, [0, 0.03, 0.02]);

  // Neck & sculpted classical head
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.37;
  root.add(headGroup);

  const neck = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.044, 0.056, 0.095, 22)),
    marbleMat,
  );
  neck.position.y = -0.025;
  headGroup.add(neck);

  const cranium = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.088, 30, 26)),
    marbleMat,
  );
  cranium.scale.set(0.86, 1.12, 0.96);
  cranium.position.y = 0.072;
  headGroup.add(cranium);

  const nose = new THREE.Mesh(
    r.geo(new THREE.ConeGeometry(0.014, 0.046, 12)),
    marbleMat,
  );
  nose.rotation.x = Math.PI / 2.3;
  nose.position.set(0, 0.068, 0.082);
  headGroup.add(nose);

  const brow = new THREE.Mesh(
    r.geo(new THREE.BoxGeometry(0.086, 0.014, 0.022)),
    marbleMat,
  );
  brow.position.set(0, 0.098, 0.068);
  headGroup.add(brow);

  const jaw = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.058, 20, 16)),
    marbleMat,
  );
  jaw.scale.set(0.9, 0.72, 0.85);
  jaw.position.set(0, 0.018, 0.018);
  headGroup.add(jaw);

  // Sculpted curls crown
  const hairCap = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.092, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    marbleMat,
  );
  hairCap.scale.set(0.88, 1.04, 0.98);
  hairCap.position.set(0, 0.082, -0.008);
  headGroup.add(hairCap);
  addExplodable(explodables, headGroup, [0, 0.11, 0]);

  // Hammered gold laurel wreath crown (separate explodable layer!)
  const wreathGroup = new THREE.Group();
  wreathGroup.position.set(0, 0.478, 0);
  wreathGroup.rotation.x = -0.22;
  root.add(wreathGroup);

  const wreathBand = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.083, 0.0055, 10, 32)),
    goldMat,
  );
  wreathBand.rotation.x = Math.PI / 2;
  wreathGroup.add(wreathBand);

  const leafGeo = r.geo(new THREE.SphereGeometry(0.014, 10, 8));
  leafGeo.scale(0.55, 1.6, 0.25);
  const leafCount = 14;
  for (let i = 0; i < leafCount; i++) {
    const a = (i / leafCount) * Math.PI * 2;
    const leaf = new THREE.Mesh(leafGeo, goldMat);
    leaf.position.set(Math.cos(a) * 0.085, 0.008, Math.sin(a) * 0.085);
    leaf.rotation.y = -a + Math.PI / 2;
    leaf.rotation.z = Math.sin(a) * 0.45;
    wreathGroup.add(leaf);
  }
  addExplodable(explodables, wreathGroup, [0, 0.21, 0.02]);

  enableShadows(root);

  return {
    id: 'corinthian-bust',
    root,
    explodables,
    update() {},
    dispose() {
      r.dispose();
    },
  };
}

/** 4. Marine Chronometer Orrery */
function buildMarineChronometer(
  textures: MuseumTextureSet,
  isSoftwareGl: boolean,
): BuiltArtifact {
  const root = new THREE.Group();
  root.name = 'artifact-marine-chronometer';
  const r = trackResources([], []);
  const explodables: ExplodablePart[] = [];

  const mahoganyMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.mahoganyAlbedo,
      roughness: 0.42,
      metalness: 0.05,
    }),
  );
  const brassMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.brassAlbedo,
      roughnessMap: textures.brassRoughness,
      metalness: 0.94,
      roughness: 0.22,
    }),
  );
  const steelBlueMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x22437d,
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.6,
    }),
  );
  const rubyMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xb81f43,
      roughness: 0.12,
      metalness: 0.15,
      emissive: 0x3b0512,
      emissiveIntensity: 0.3,
    }),
  );
  const dialMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.clockDial,
      transparent: true,
      roughness: 0.35,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
  );
  const glassMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xeaf4ff,
      metalness: 0,
      roughness: 0.06,
      transparent: true,
      opacity: isSoftwareGl ? 0.28 : 0.22,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      ior: 1.52,
    }),
  );

  // Octagonal mahogany base sitting at y = 0
  const base = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.165, 0.185, 0.072, 8)),
    mahoganyMat,
  );
  base.position.y = 0.036;
  root.add(base);

  const bezel = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.152, 0.014, 14, 48)),
    brassMat,
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.y = 0.074;
  root.add(bezel);

  // Side winding crown knob
  const crown = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 18)),
    brassMat,
  );
  crown.rotation.z = Math.PI / 2;
  crown.position.set(0.178, 0.04, 0);
  root.add(crown);

  // Tilted chronometer cradle for dramatic inspection silhouette
  const cradle = new THREE.Group();
  cradle.position.y = 0.14;
  cradle.rotation.x = -0.32;
  root.add(cradle);

  // Pillar struts
  const plateLower = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.132, 0.138, 0.014, 42)),
    brassMat,
  );
  cradle.add(plateLower);

  // Animated gear train
  const mainGearShape = createGearShape(20, 0.068, 0.082, 0.016);
  const mainGearGeo = r.geo(
    new THREE.ExtrudeGeometry(mainGearShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelSize: 0.0015,
      bevelThickness: 0.0015,
      bevelSegments: 2,
    }),
  );
  const mainGear = new THREE.Mesh(mainGearGeo, brassMat);
  mainGear.rotation.x = -Math.PI / 2;
  mainGear.position.set(-0.01, 0.024, 0.01);
  cradle.add(mainGear);
  addExplodable(explodables, mainGear, [0, 0.055, 0]);

  const pinGearShape = createGearShape(12, 0.036, 0.046, 0.01);
  const pinGearGeo = r.geo(
    new THREE.ExtrudeGeometry(pinGearShape, {
      depth: 0.009,
      bevelEnabled: true,
      bevelSize: 0.0012,
      bevelThickness: 0.0012,
      bevelSegments: 2,
    }),
  );
  const pinGear = new THREE.Mesh(pinGearGeo, steelBlueMat);
  pinGear.rotation.x = -Math.PI / 2;
  pinGear.position.set(0.056, 0.042, -0.028);
  cradle.add(pinGear);
  addExplodable(explodables, pinGear, [0.06, 0.11, -0.02]);

  // Jeweled ruby bearing cap
  const ruby = new THREE.Mesh(
    r.geo(new THREE.OctahedronGeometry(0.014, 1)),
    rubyMat,
  );
  ruby.position.set(0, 0.064, 0);
  cradle.add(ruby);

  // Skeleton chapter ring dial
  const dialPlane = new THREE.Mesh(
    r.geo(new THREE.CircleGeometry(0.136, 48)),
    dialMat,
  );
  dialPlane.rotation.x = -Math.PI / 2;
  dialPlane.position.y = 0.072;
  cradle.add(dialPlane);
  addExplodable(explodables, dialPlane, [0, 0.14, 0]);

  // Sweeping blued-steel hands
  const handsGroup = new THREE.Group();
  handsGroup.position.y = 0.082;
  cradle.add(handsGroup);
  const hourHand = new THREE.Mesh(
    r.geo(new THREE.BoxGeometry(0.009, 0.004, 0.066)),
    steelBlueMat,
  );
  hourHand.position.z = -0.024;
  const hourPivot = new THREE.Group();
  hourPivot.rotation.y = 0.9;
  hourPivot.add(hourHand);
  const minuteHand = new THREE.Mesh(
    r.geo(new THREE.BoxGeometry(0.006, 0.004, 0.098)),
    steelBlueMat,
  );
  minuteHand.position.z = -0.04;
  const minutePivot = new THREE.Group();
  minutePivot.add(minuteHand);
  handsGroup.add(hourPivot, minutePivot);
  addExplodable(explodables, handsGroup, [0, 0.185, 0]);

  // Outer brass ring housing
  const casingRing = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.14, 0.01, 14, 48)),
    brassMat,
  );
  casingRing.rotation.x = Math.PI / 2;
  casingRing.position.y = 0.074;
  cradle.add(casingRing);

  // Sapphire crystal dome
  const dome = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.144, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2)),
    glassMat,
  );
  dome.renderOrder = 5;
  dome.position.y = 0.074;
  cradle.add(dome);
  addExplodable(explodables, dome, [0, 0.27, 0]);

  enableShadows(root);
  dome.castShadow = false;

  return {
    id: 'marine-chronometer',
    root,
    explodables,
    update(elapsed, delta) {
      mainGear.rotation.z -= delta * 0.45;
      pinGear.rotation.z += delta * 0.78;
      minutePivot.rotation.y = -elapsed * 0.42;
      hourPivot.rotation.y = 0.9 - elapsed * 0.035;
    },
    dispose() {
      r.dispose();
    },
  };
}

/** 5. Obsidian Solar Reliquary */
function buildScarabReliquary(
  textures: MuseumTextureSet,
  _isSoftwareGl: boolean,
): BuiltArtifact {
  const root = new THREE.Group();
  root.name = 'artifact-scarab-reliquary';
  const r = trackResources([], []);
  const explodables: ExplodablePart[] = [];

  const stoneMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.travertineAlbedo,
      bumpMap: textures.travertineBump,
      bumpScale: 0.005,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  const obsidianMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x16181c,
      roughness: 0.08,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  const goldMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdcb563,
      map: textures.brassAlbedo,
      roughnessMap: textures.brassRoughness,
      metalness: 0.94,
      roughness: 0.22,
    }),
  );
  const turquoiseMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x268c87,
      roughness: 0.22,
      metalness: 0.12,
      emissive: 0x0a2e2c,
      emissiveIntensity: 0.35,
      clearcoat: 0.7,
    }),
  );

  // Stepped shrine base (y = 0)
  const step1 = new THREE.Mesh(
    r.geo(new THREE.BoxGeometry(0.28, 0.034, 0.22)),
    stoneMat,
  );
  step1.position.y = 0.017;
  const step2 = new THREE.Mesh(
    r.geo(new THREE.BoxGeometry(0.23, 0.034, 0.175)),
    obsidianMat,
  );
  step2.position.y = 0.051;
  root.add(step1, step2);

  // Four lotus gold columns
  const pillarsGroup = new THREE.Group();
  root.add(pillarsGroup);
  const pillarGeo = r.geo(new THREE.CylinderGeometry(0.012, 0.016, 0.22, 16));
  const capGeo = r.geo(new THREE.ConeGeometry(0.022, 0.026, 8));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(pillarGeo, goldMat);
      col.position.set(sx * 0.088, 0.178, sz * 0.062);
      const cap = new THREE.Mesh(capGeo, turquoiseMat);
      cap.position.set(sx * 0.088, 0.296, sz * 0.062);
      pillarsGroup.add(col, cap);
    }
  }
  addExplodable(explodables, pillarsGroup, [0, 0.06, 0]);

  // Suspended crystal prism core
  const prism = new THREE.Mesh(
    r.geo(new THREE.OctahedronGeometry(0.068, 0)),
    turquoiseMat,
  );
  prism.scale.set(0.86, 1.38, 0.86);
  prism.position.y = 0.19;
  root.add(prism);
  addExplodable(explodables, prism, [0, 0.14, 0.08]);

  const prismHalo = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.086, 0.005, 10, 36)),
    goldMat,
  );
  prismHalo.rotation.x = Math.PI / 2;
  prism.add(prismHalo);

  // Canopy cornice
  const canopyGroup = new THREE.Group();
  canopyGroup.position.y = 0.318;
  root.add(canopyGroup);
  const cornice = new THREE.Mesh(
    r.geo(new THREE.BoxGeometry(0.24, 0.032, 0.18)),
    obsidianMat,
  );
  canopyGroup.add(cornice);

  // Winged solar crest (beveled ExtrudeGeometry)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(0.19, 0.072);
  wingShape.quadraticCurveTo(0.13, 0.01, 0.04, -0.018);
  wingShape.lineTo(-0.04, -0.018);
  wingShape.quadraticCurveTo(-0.13, 0.01, -0.19, 0.072);
  wingShape.closePath();

  const wings = new THREE.Mesh(
    r.geo(
      new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelSize: 0.002,
        bevelThickness: 0.002,
        bevelSegments: 2,
      }),
    ),
    goldMat,
  );
  wings.position.set(0, 0.056, -0.006);
  canopyGroup.add(wings);

  const solarDisc = new THREE.Mesh(
    r.geo(new THREE.SphereGeometry(0.038, 24, 20)),
    goldMat,
  );
  solarDisc.scale.set(1, 1, 0.55);
  solarDisc.position.set(0, 0.078, 0.008);
  canopyGroup.add(solarDisc);
  addExplodable(explodables, canopyGroup, [0, 0.22, 0]);

  enableShadows(root);

  return {
    id: 'scarab-reliquary',
    root,
    explodables,
    update(elapsed, delta) {
      prism.rotation.y += delta * 0.7;
      prism.position.y = 0.19 + Math.sin(elapsed * 1.4) * 0.012;
      prismHalo.rotation.z = Math.sin(elapsed * 0.8) * 0.25;
    },
    dispose() {
      r.dispose();
    },
  };
}

/** 6. Harmonic Möbius Study */
function buildMobiusSculpture(
  textures: MuseumTextureSet,
  _isSoftwareGl: boolean,
): BuiltArtifact {
  const root = new THREE.Group();
  root.name = 'artifact-mobius-sculpture';
  const r = trackResources([], []);
  const explodables: ExplodablePart[] = [];

  const basaltMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.basaltAlbedo,
      bumpMap: textures.basaltBump,
      bumpScale: 0.004,
      roughness: 0.72,
      metalness: 0.12,
    }),
  );
  const ceramicMat = r.mat(
    new THREE.MeshStandardMaterial({
      color: 0xeee8dd,
      roughness: 0.56,
      metalness: 0.04,
    }),
  );
  const champagneMat = r.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xddc08c,
      roughness: 0.2,
      metalness: 0.92,
      clearcoat: 0.5,
    }),
  );

  // Basalt disc base (y = 0)
  const base = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.148, 0.158, 0.042, 48)),
    basaltMat,
  );
  base.position.y = 0.021;
  root.add(base);

  const supportRing = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.11, 0.006, 12, 42)),
    champagneMat,
  );
  supportRing.rotation.x = Math.PI / 2;
  supportRing.position.y = 0.044;
  root.add(supportRing);

  const stem = new THREE.Mesh(
    r.geo(new THREE.CylinderGeometry(0.01, 0.016, 0.11, 16)),
    champagneMat,
  );
  stem.position.y = 0.096;
  root.add(stem);

  // Custom parametric figure-eight / trefoil ribbon tube
  const pts: THREE.Vector3[] = [];
  const segs = 96;
  for (let i = 0; i <= segs; i++) {
    const t = (i / segs) * Math.PI * 2;
    const x = (Math.sin(t) + 2 * Math.sin(2 * t)) * 0.056;
    const y = (Math.cos(t) - 2 * Math.cos(2 * t)) * 0.056;
    const z = -Math.sin(3 * t) * 0.058;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);

  const sculptureHub = new THREE.Group();
  sculptureHub.position.y = 0.295;
  root.add(sculptureHub);

  const trefoilMain = new THREE.Mesh(
    r.geo(new THREE.TubeGeometry(curve, 120, 0.022, 16, true)),
    champagneMat,
  );
  sculptureHub.add(trefoilMain);
  addExplodable(explodables, trefoilMain, [0, 0.05, 0.05]);

  // Intertwined matte ceramic counter-loop
  const ceramicLoop = new THREE.Mesh(
    r.geo(new THREE.TorusGeometry(0.132, 0.012, 14, 56)),
    ceramicMat,
  );
  ceramicLoop.rotation.set(Math.PI / 3, Math.PI / 5, 0);
  sculptureHub.add(ceramicLoop);
  addExplodable(explodables, ceramicLoop, [0.09, 0.08, -0.05]);

  // Counter-balance brass nodes
  const orbPivot = new THREE.Group();
  sculptureHub.add(orbPivot);
  const orbGeo = r.geo(new THREE.SphereGeometry(0.022, 20, 16));
  const orbA = new THREE.Mesh(orbGeo, champagneMat);
  orbA.position.set(0.132, 0.02, 0.02);
  const orbB = new THREE.Mesh(r.geo(new THREE.SphereGeometry(0.016, 18, 14)), ceramicMat);
  orbB.position.set(-0.132, -0.02, -0.02);
  orbPivot.add(orbA, orbB);
  addExplodable(explodables, orbPivot, [-0.08, 0.12, 0.08]);

  enableShadows(root);

  return {
    id: 'mobius-sculpture',
    root,
    explodables,
    update(elapsed, delta) {
      sculptureHub.rotation.y += delta * 0.22;
      ceramicLoop.rotation.z = elapsed * 0.3;
      orbPivot.rotation.z = -elapsed * 0.55;
      orbPivot.rotation.x = Math.sin(elapsed * 0.45) * 0.22;
    },
    dispose() {
      r.dispose();
    },
  };
}

export function createArtifactMesh(
  id: string,
  textures: MuseumTextureSet,
  isSoftwareGl: boolean,
): BuiltArtifact {
  switch (id) {
    case 'armillary-sphere':
      return buildArmillarySphere(textures, isSoftwareGl);
    case 'ming-amphora':
      return buildMingAmphora(textures, isSoftwareGl);
    case 'corinthian-bust':
      return buildCorinthianBust(textures, isSoftwareGl);
    case 'marine-chronometer':
      return buildMarineChronometer(textures, isSoftwareGl);
    case 'scarab-reliquary':
      return buildScarabReliquary(textures, isSoftwareGl);
    case 'mobius-sculpture':
      return buildMobiusSculpture(textures, isSoftwareGl);
    default:
      return buildArmillarySphere(textures, isSoftwareGl);
  }
}
