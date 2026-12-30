import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface ArtworkDefinition {
  name: string;
  file: string;
}

const ARTWORKS: ArtworkDefinition[] = [
  { name: 'Ram Mask', file: 'ram_mask_bolo.glb' },
  { name: 'Hussar Breastplate', file: 'breastplate_from_hussars_cuirass.glb' },
  { name: 'Prestige Stool', file: 'prestige_stool_kuo_fo.glb' },
  { name: 'Augustus Crossbow', file: 'crossbow_of_augustus_saxony.glb' },
];

const MODEL_BASE_URL = '/PersonalMuseum/app/src/main/assets/models/';
const TARGET_SIZE = 1.4;
const PEDESTAL_HEIGHT = 1.0;
const MIN_SCALE = 0.2;
const MAX_SCALE = 4;
const ROTATE_SPEED = 0.008;
const MAX_PITCH = 1.2;
const FRICTION = 4;
const MIN_VELOCITY = 0.05;

type Mode = 'rotate' | 'move';

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function mustGet<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing element #${id}`);
  }
  return element as T;
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf3ede0);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);
camera.position.set(0, 1.7, 4.2);
camera.lookAt(0, 1.2, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
mustGet<HTMLDivElement>('app').appendChild(renderer.domElement);
const canvas = renderer.domElement;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(3, 6, 4);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 20;
keyLight.shadow.camera.left = -4;
keyLight.shadow.camera.right = 4;
keyLight.shadow.camera.top = 4;
keyLight.shadow.camera.bottom = -4;
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0xfff2dd, 0.6);
fillLight.position.set(-4, 3, -3);
scene.add(fillLight);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(12, 64),
  new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.95 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(0.85, 0.95, PEDESTAL_HEIGHT, 48),
  new THREE.MeshStandardMaterial({ color: 0xf7f2e7, roughness: 0.6 }),
);
pedestal.position.y = PEDESTAL_HEIGHT / 2;
pedestal.castShadow = true;
pedestal.receiveShadow = true;
scene.add(pedestal);

const loader = new GLTFLoader();
const modelCache = new Map<string, THREE.Group>();

let artwork: THREE.Group | null = null;
let currentDefinition: ArtworkDefinition | null = null;
let homePosition = new THREE.Vector3();
const homeRotation = new THREE.Euler();
let loading = false;
let mode: Mode = 'rotate';

const pointers = new Map<number, { x: number; y: number }>();
let dragging = false;
let lastX = 0;
let lastY = 0;
let lastPinchDistance = 0;
let lastMoveTime = 0;
const angularVelocity = new THREE.Vector2();
const linearVelocity = new THREE.Vector3();

function setStatus(text: string): void {
  mustGet<HTMLDivElement>('status').textContent = text;
}

async function loadModel(definition: ArtworkDefinition): Promise<THREE.Group> {
  const cached = modelCache.get(definition.file);
  if (cached) {
    return cached;
  }
  const gltf = await loader.loadAsync(MODEL_BASE_URL + definition.file);
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const maxDimension = Math.max(size.x, size.y, size.z) || 1;
  model.scale.setScalar(TARGET_SIZE / maxDimension);
  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = scaledBox.getCenter(new THREE.Vector3());
  model.position.sub(center);
  model.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  modelCache.set(definition.file, model);
  return model;
}

async function showArtwork(definition: ArtworkDefinition): Promise<void> {
  if (loading) {
    return;
  }
  loading = true;
  setStatus(`Loading ${definition.name}…`);
  try {
    const model = await loadModel(definition);
    if (artwork) {
      scene.remove(artwork);
    }
    artwork = new THREE.Group();
    artwork.add(model);
    const box = new THREE.Box3().setFromObject(model);
    const height = box.getSize(new THREE.Vector3()).y;
    homePosition = new THREE.Vector3(0, PEDESTAL_HEIGHT + height / 2 + 0.02, 0);
    homeRotation.set(0, 0, 0);
    artwork.position.copy(homePosition);
    artwork.rotation.copy(homeRotation);
    artwork.scale.setScalar(1);
    scene.add(artwork);
    currentDefinition = definition;
    angularVelocity.set(0, 0);
    linearVelocity.set(0, 0, 0);
    setStatus('');
    updateSelectedButton();
  } catch (error) {
    console.error(error);
    setStatus(`Could not load ${definition.name}`);
  } finally {
    loading = false;
  }
}

function resetArtwork(): void {
  if (!artwork) {
    return;
  }
  artwork.position.copy(homePosition);
  artwork.rotation.copy(homeRotation);
  artwork.scale.setScalar(1);
  angularVelocity.set(0, 0);
  linearVelocity.set(0, 0, 0);
}

function pinchDistance(): number {
  const points = [...pointers.values()];
  if (points.length < 2) {
    return 0;
  }
  return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
}

canvas.addEventListener('pointerdown', (event) => {
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  angularVelocity.set(0, 0);
  linearVelocity.set(0, 0, 0);
  if (pointers.size === 1) {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    lastMoveTime = performance.now();
  } else if (pointers.size === 2) {
    dragging = false;
    lastPinchDistance = pinchDistance();
  }
});

canvas.addEventListener('pointermove', (event) => {
  if (!pointers.has(event.pointerId)) {
    return;
  }
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

  if (pointers.size >= 2) {
    const distance = pinchDistance();
    if (lastPinchDistance > 0 && artwork) {
      const next = clamp(
        artwork.scale.x * (distance / lastPinchDistance),
        MIN_SCALE,
        MAX_SCALE,
      );
      artwork.scale.setScalar(next);
    }
    lastPinchDistance = distance;
    return;
  }

  if (!dragging || !artwork || pointers.size !== 1) {
    return;
  }

  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;
  lastX = event.clientX;
  lastY = event.clientY;
  const now = performance.now();
  const dt = Math.max((now - lastMoveTime) / 1000, 0.001);
  lastMoveTime = now;

  if (mode === 'rotate') {
    const dyaw = dx * ROTATE_SPEED;
    const dpitch = dy * ROTATE_SPEED;
    artwork.rotation.y += dyaw;
    artwork.rotation.x = clamp(artwork.rotation.x + dpitch, -MAX_PITCH, MAX_PITCH);
    angularVelocity.set(dpitch / dt, dyaw / dt);
  } else {
    const distance = camera.position.distanceTo(artwork.position);
    const worldPerPixel =
      (2 *
        distance *
        Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) /
      canvas.clientHeight;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
    const delta = new THREE.Vector3()
      .addScaledVector(right, dx * worldPerPixel)
      .addScaledVector(up, -dy * worldPerPixel);
    artwork.position.add(delta);
    linearVelocity.copy(delta).divideScalar(dt);
  }
});

function endPointer(event: PointerEvent): void {
  pointers.delete(event.pointerId);
  if (pointers.size < 2) {
    lastPinchDistance = 0;
  }
  if (pointers.size === 0) {
    dragging = false;
  } else if (pointers.size === 1) {
    const remaining = [...pointers.values()][0];
    lastX = remaining.x;
    lastY = remaining.y;
    dragging = true;
    lastMoveTime = performance.now();
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    if (!artwork) {
      return;
    }
    const next = clamp(
      artwork.scale.x * Math.exp(-event.deltaY * 0.001),
      MIN_SCALE,
      MAX_SCALE,
    );
    artwork.scale.setScalar(next);
  },
  { passive: false },
);

const modeButton = mustGet<HTMLButtonElement>('mode-button');
modeButton.addEventListener('click', () => {
  mode = mode === 'rotate' ? 'move' : 'rotate';
  modeButton.textContent = `Mode: ${mode === 'rotate' ? 'Rotate' : 'Move'}`;
  modeButton.classList.toggle('active', mode === 'move');
  dragging = false;
  angularVelocity.set(0, 0);
  linearVelocity.set(0, 0, 0);
});

mustGet<HTMLButtonElement>('reset-button').addEventListener('click', resetArtwork);

const modelList = mustGet<HTMLDivElement>('model-list');
for (const definition of ARTWORKS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = definition.name;
  button.className = 'model-button';
  button.addEventListener('click', () => {
    void showArtwork(definition);
  });
  modelList.appendChild(button);
}

function updateSelectedButton(): void {
  [...modelList.children].forEach((child, index) => {
    child.classList.toggle('selected', ARTWORKS[index] === currentDefinition);
  });
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const damping = Math.max(0, 1 - FRICTION * dt);

  if (!dragging && artwork) {
    if (mode === 'rotate') {
      if (
        Math.abs(angularVelocity.x) > MIN_VELOCITY ||
        Math.abs(angularVelocity.y) > MIN_VELOCITY
      ) {
        artwork.rotation.y += angularVelocity.y * dt;
        artwork.rotation.x = clamp(
          artwork.rotation.x + angularVelocity.x * dt,
          -MAX_PITCH,
          MAX_PITCH,
        );
        angularVelocity.multiplyScalar(damping);
      } else {
        angularVelocity.set(0, 0);
      }
    } else if (linearVelocity.length() > MIN_VELOCITY) {
      artwork.position.addScaledVector(linearVelocity, dt);
      linearVelocity.multiplyScalar(damping);
    } else {
      linearVelocity.set(0, 0, 0);
    }
  }

  renderer.render(scene, camera);
});

void showArtwork(ARTWORKS[0]);
