import * as THREE from 'three';
import type { MuseumTextureSet } from './textures';

/** Height from floor (y = 0) to top surface of the museum pedestal plate. */
export const PEDESTAL_TOP_Y = 0.88;

export interface MuseumPedestal {
  root: THREE.Group;
  haloRing: THREE.Mesh;
  coveRing: THREE.Mesh;
  setHaloVisible(visible: boolean): void;
  setAccentColor(hex: string): void;
  update(elapsed: number): void;
  dispose(): void;
}

export function createMuseumPedestal(
  textures: MuseumTextureSet,
): MuseumPedestal {
  const root = new THREE.Group();
  root.name = 'museum-pedestal';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const basaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.basaltAlbedo,
      bumpMap: textures.basaltBump,
      bumpScale: 0.004,
      roughness: 0.72,
      metalness: 0.14,
    }),
  );
  const travertineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.travertineAlbedo,
      bumpMap: textures.travertineBump,
      bumpScale: 0.006,
      roughness: 0.8,
      metalness: 0.02,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.brassAlbedo,
      roughnessMap: textures.brassRoughness,
      metalness: 0.92,
      roughness: 0.25,
    }),
  );
  const velvetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d1c1b,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const coveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: 0xffd794,
      emissiveIntensity: 0.75,
      roughness: 0.35,
      metalness: 0.1,
    }),
  );
  const haloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xd4ae68,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const floorShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  const topShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );

  // Soft floor contact shadow disc
  const floorShadow = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.92, 48)),
    floorShadowMat,
  );
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.y = 0.006;
  root.add(floorShadow);

  // Stepped basalt plinth base (y = 0 to 0.09)
  const basePlate = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.07, 48)),
    basaltMat,
  );
  basePlate.position.y = 0.035;
  basePlate.receiveShadow = true;
  basePlate.castShadow = true;
  root.add(basePlate);

  const baseBrassTrim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.415, 0.008, 12, 56)),
    brassMat,
  );
  baseBrassTrim.rotation.x = Math.PI / 2;
  baseBrassTrim.position.y = 0.074;
  root.add(baseBrassTrim);

  // Main fluted travertine column (y = 0.07 to 0.79)
  const column = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.31, 0.34, 0.72, 24)),
    travertineMat,
  );
  column.position.y = 0.43;
  column.castShadow = true;
  column.receiveShadow = true;
  root.add(column);

  // Decorative recessed brass vertical ribs via InstancedMesh
  const ribCount = 12;
  const ribGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.64, 0.014));
  const ribs = new THREE.InstancedMesh(ribGeo, brassMat, ribCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ribCount; i++) {
    const a = (i / ribCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.322, 0.43, Math.sin(a) * 0.322);
    dummy.rotation.set(0, -a + Math.PI / 2, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    ribs.setMatrixAt(i, dummy.matrix);
  }
  ribs.instanceMatrix.needsUpdate = true;
  ribs.computeBoundingSphere();
  root.add(ribs);

  // Warm recessed LED cove ring under top cap
  const coveRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.335, 0.011, 12, 56)),
    coveMat,
  );
  coveRing.rotation.x = Math.PI / 2;
  coveRing.position.y = 0.792;
  root.add(coveRing);

  // Top stone collar (y = 0.79 to 0.855)
  const topCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.38, 0.36, 0.065, 48)),
    basaltMat,
  );
  topCap.position.y = 0.822;
  topCap.receiveShadow = true;
  topCap.castShadow = true;
  root.add(topCap);

  // Brushed brass perimeter rim around cushion plate
  const topRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.378, 0.009, 14, 56)),
    brassMat,
  );
  topRim.rotation.x = Math.PI / 2;
  topRim.position.y = 0.856;
  root.add(topRim);

  // Velvet cushion plate (top surface flush at PEDESTAL_TOP_Y = 0.88)
  const cushion = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.345, 0.352, 0.025, 48)),
    velvetMat,
  );
  cushion.position.y = PEDESTAL_TOP_Y - 0.0125;
  cushion.receiveShadow = true;
  root.add(cushion);

  // Soft radial contact shadow directly on the velvet plate under artifacts
  const topShadow = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.28, 36)),
    topShadowMat,
  );
  topShadow.rotation.x = -Math.PI / 2;
  topShadow.position.y = PEDESTAL_TOP_Y + 0.002;
  root.add(topShadow);

  // Delicate floating brass inspection reticle / halo around top edge
  const haloRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.395, 0.408, 64)),
    haloMat,
  );
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = PEDESTAL_TOP_Y + 0.018;
  root.add(haloRing);

  return {
    root,
    haloRing,
    coveRing,
    setHaloVisible(visible: boolean) {
      haloRing.visible = visible;
    },
    setAccentColor(hex: string) {
      haloMat.color.set(hex);
      coveMat.emissive.set(hex);
    },
    update(elapsed: number) {
      if (haloRing.visible) {
        haloMat.opacity = 0.36 + Math.sin(elapsed * 1.4) * 0.1;
        haloRing.position.y =
          PEDESTAL_TOP_Y + 0.018 + Math.sin(elapsed * 1.2) * 0.006;
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
