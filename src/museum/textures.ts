import * as THREE from 'three';

export interface MuseumTextureSet {
  travertineAlbedo: THREE.CanvasTexture;
  travertineBump: THREE.CanvasTexture;
  basaltAlbedo: THREE.CanvasTexture;
  basaltBump: THREE.CanvasTexture;
  brassAlbedo: THREE.CanvasTexture;
  brassRoughness: THREE.CanvasTexture;
  porcelainAlbedo: THREE.CanvasTexture;
  marbleAlbedo: THREE.CanvasTexture;
  marbleBump: THREE.CanvasTexture;
  mahoganyAlbedo: THREE.CanvasTexture;
  zodiacBand: THREE.CanvasTexture;
  lapisGlobe: THREE.CanvasTexture;
  clockDial: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  galleryFloor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dustParticle: THREE.CanvasTexture;
  thumbnails: Record<string, string>;
  dispose(): void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  options: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
    clamp?: boolean;
  } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.anisotropy = options.anisotropy ?? 4;
  tex.needsUpdate = true;
  return tex;
}

function createTravertine(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  const rand = seededRand(1042);
  ctx.fillStyle = '#c4b59f';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#999999';
  bctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const wave = Math.sin(y * 0.11) * 0.5 + Math.sin(y * 0.037) * 0.5;
    const tone = Math.round(188 + wave * 15 + (rand() - 0.5) * 10);
    ctx.fillStyle = `rgba(${tone}, ${tone - 12}, ${tone - 28}, 0.62)`;
    ctx.fillRect(0, y, size, 1);

    const bTone = Math.round(145 + wave * 25 + (rand() - 0.5) * 18);
    bctx.fillStyle = `rgb(${bTone}, ${bTone}, ${bTone})`;
    bctx.fillRect(0, y, size, 1);
  }

  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 10 + rand() * 44;
    const h = 1 + rand() * 2.5;
    ctx.fillStyle =
      rand() > 0.45 ? 'rgba(154,137,114,0.22)' : 'rgba(244,238,228,0.28)';
    ctx.fillRect(x, y, w, h);
    bctx.fillStyle = rand() > 0.5 ? 'rgba(92,92,92,0.45)' : 'rgba(198,198,198,0.3)';
    bctx.fillRect(x, y, w, h);
  }

  return {
    albedo: configureTexture(c, { srgb: true, anisotropy: maxAniso }),
    bump: configureTexture(b, { srgb: false, anisotropy: maxAniso }),
  };
}

function createBasalt(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;
  const rand = seededRand(2088);

  ctx.fillStyle = '#252629';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 2.8;
    const v = 28 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgba(${v}, ${v + 1}, ${v + 3}, 0.32)`;
    ctx.fillRect(x, y, r, r);

    const bv = 80 + Math.floor(rand() * 90);
    bctx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.4)`;
    bctx.fillRect(x, y, r, r);
  }

  return {
    albedo: configureTexture(c, { srgb: true, anisotropy: maxAniso }),
    bump: configureTexture(b, { srgb: false, anisotropy: maxAniso }),
  };
}

function createBrushedBrass(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rctx = r.getContext('2d')!;
  const rand = seededRand(3311);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#c89e52');
  grad.addColorStop(0.5, '#d9b56e');
  grad.addColorStop(1, '#b88d42');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#525252';
  rctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const delta = (rand() - 0.5) * 18;
    ctx.fillStyle =
      delta > 0 ? 'rgba(255,244,210,0.08)' : 'rgba(92,66,24,0.09)';
    ctx.fillRect(0, y, size, 1);

    const rv = Math.max(40, Math.min(125, Math.round(78 + delta * 1.8)));
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(0, y, size, 1);
  }

  return {
    albedo: configureTexture(c, { srgb: true, anisotropy: maxAniso }),
    roughness: configureTexture(r, { srgb: false, anisotropy: maxAniso }),
  };
}

function createMingPorcelain(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#f3f1ea');
  bg.addColorStop(0.5, '#faf8f3');
  bg.addColorStop(1, '#ece9df');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cobalt = '#1f4587';
  const cobaltSoft = '#3b67a8';

  const drawBand = (y: number, thickness: number, color = cobalt) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, w, thickness);
  };

  // Top key-fret / lotus collar
  drawBand(28, 8);
  drawBand(42, 3, cobaltSoft);
  for (let x = 0; x < w; x += 32) {
    ctx.strokeStyle = cobalt;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 54);
    ctx.lineTo(x + 16, 94);
    ctx.lineTo(x + 32, 54);
    ctx.stroke();
    ctx.fillStyle = cobaltSoft;
    ctx.beginPath();
    ctx.arc(x + 16, 66, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  drawBand(104, 6);
  drawBand(116, 2.5, cobaltSoft);

  // Mid scrolling peony & cloud motifs
  for (let i = 0; i < 6; i++) {
    const cx = (i + 0.5) * (w / 6);
    const cy = 248 + (i % 2 === 0 ? -14 : 14);
    ctx.strokeStyle = cobalt;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.stroke();

    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      const px = cx + Math.cos(a) * 20;
      const py = cy + Math.sin(a) * 20;
      ctx.fillStyle = p % 2 === 0 ? cobalt : cobaltSoft;
      ctx.beginPath();
      ctx.ellipse(px, py, 10, 6, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f8f6ef';
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cobalt;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Connecting vine wave
    ctx.strokeStyle = cobaltSoft;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx + 34, cy);
    ctx.quadraticCurveTo(cx + 46, cy - 30, cx + w / 6 - 34, cy + (i % 2 === 0 ? 28 : -28));
    ctx.stroke();
  }

  // Lower lotus petal skirt
  drawBand(358, 6);
  drawBand(370, 3, cobaltSoft);
  for (let x = 0; x < w; x += 32) {
    ctx.strokeStyle = cobalt;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 2, 466);
    ctx.quadraticCurveTo(x + 16, 376, x + 30, 466);
    ctx.stroke();
    ctx.fillStyle = cobaltSoft;
    ctx.beginPath();
    ctx.arc(x + 16, 430, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  drawBand(472, 10);

  return configureTexture(c, { srgb: true, anisotropy: maxAniso });
}

function createCarraraMarble(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;
  const rand = seededRand(4419);

  ctx.fillStyle = '#eee9e0';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#a8a8a8';
  bctx.fillRect(0, 0, size, size);

  for (let v = 0; v < 22; v++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.strokeStyle =
      v % 3 === 0 ? 'rgba(130,126,120,0.28)' : 'rgba(166,162,155,0.2)';
    ctx.lineWidth = 0.8 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    bctx.strokeStyle = 'rgba(120,120,120,0.22)';
    bctx.lineWidth = ctx.lineWidth;
    bctx.beginPath();
    bctx.moveTo(x, y);
    for (let s = 0; s < 10; s++) {
      x += (rand() - 0.35) * 34;
      y += (rand() - 0.25) * 28;
      ctx.lineTo(x, y);
      bctx.lineTo(x, y);
    }
    ctx.stroke();
    bctx.stroke();
  }

  return {
    albedo: configureTexture(c, { srgb: true, anisotropy: maxAniso }),
    bump: configureTexture(b, { srgb: false, anisotropy: maxAniso }),
  };
}

function createMahogany(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(5091);

  ctx.fillStyle = '#4e271c';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const wave = Math.sin(y * 0.12) * 8 + (rand() - 0.5) * 10;
    const r = Math.min(120, Math.max(48, Math.round(80 + wave)));
    const g = Math.min(72, Math.max(24, Math.round(39 + wave * 0.5)));
    const b = Math.min(54, Math.max(18, Math.round(28 + wave * 0.35)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, 1);
  }
  return configureTexture(c, { srgb: true, anisotropy: maxAniso });
}

function createZodiacBand(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#b98f43';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#2d2316';
  ctx.fillRect(0, 14, w, h - 28);
  ctx.strokeStyle = '#e7c980';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 18, w, h - 36);

  // Degree tick marks
  for (let i = 0; i < 72; i++) {
    const x = (i / 72) * w;
    const major = i % 6 === 0;
    ctx.strokeStyle = major ? '#f0d692' : '#c69e54';
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, major ? 18 : 26);
    ctx.lineTo(x, major ? 46 : 38);
    ctx.moveTo(x, major ? h - 18 : h - 26);
    ctx.lineTo(x, major ? h - 46 : h - 38);
    ctx.stroke();
  }

  const labels = [
    'ARIES',
    'TAURUS',
    'GEMINI',
    'CANCER',
    'LEO',
    'VIRGO',
    'LIBRA',
    'SCORPIO',
    'SAGIT.',
    'CAPRI.',
    'AQUAR.',
    'PISCES',
  ];
  ctx.fillStyle = '#f2da9a';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  labels.forEach((label, idx) => {
    const x = ((idx + 0.5) / labels.length) * w;
    ctx.fillText(label, x, h / 2 + 1);
  });

  return configureTexture(c, { srgb: true, anisotropy: maxAniso });
}

function createLapisGlobe(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(6117);

  ctx.fillStyle = '#1b3a68';
  ctx.fillRect(0, 0, w, h);

  // Subtle gold-flecked lapis & stylized continent shapes
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle =
      rand() > 0.85 ? 'rgba(220,188,108,0.45)' : 'rgba(42,88,148,0.35)';
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 3, 2 + rand() * 3);
  }

  ctx.fillStyle = 'rgba(205, 168, 92, 0.72)';
  const blobs = [
    [110, 88, 48, 28],
    [152, 160, 26, 42],
    [282, 82, 62, 26],
    [296, 146, 36, 40],
    [396, 98, 52, 30],
    [422, 178, 28, 18],
  ];
  for (const [cx, cy, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rand() * 0.4 - 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gold graticule grid
  ctx.strokeStyle = 'rgba(240, 212, 138, 0.55)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 12; i++) {
    const x = (i / 12) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let j = 1; j < 6; j++) {
    const y = (j / 6) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  return configureTexture(c, { srgb: true, anisotropy: maxAniso });
}

function createClockDial(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Outer brass chapter ring
  ctx.strokeStyle = '#efe6d5';
  ctx.lineWidth = 52;
  ctx.beginPath();
  ctx.arc(cx, cy, 206, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#2a2420';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 180, 0, Math.PI * 2);
  ctx.stroke();

  // Minute ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r1 = isHour ? 216 : 222;
    const r2 = 231;
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = isHour ? 4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.stroke();
  }

  const romans = [
    'XII',
    'I',
    'II',
    'III',
    'IV',
    'V',
    'VI',
    'VII',
    'VIII',
    'IX',
    'X',
    'XI',
  ];
  ctx.fillStyle = '#1c1916';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  romans.forEach((num, idx) => {
    const a = (idx / 12) * Math.PI * 2 - Math.PI / 2;
    const rx = cx + Math.cos(a) * 198;
    const ry = cy + Math.sin(a) * 198;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(num, 0, 0);
    ctx.restore();
  });

  return configureTexture(c, {
    srgb: true,
    anisotropy: maxAniso,
    clamp: true,
  });
}

function createPlasterWall(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(7721);

  ctx.fillStyle = '#e7dfd2';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 222 + Math.floor((rand() - 0.5) * 18);
    ctx.fillStyle = `rgba(${v}, ${v - 7}, ${v - 18}, 0.25)`;
    ctx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }
  return configureTexture(c, {
    srgb: true,
    repeatX: 4,
    repeatY: 2,
    anisotropy: maxAniso,
  });
}

function createGalleryFloor(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(8831);

  ctx.fillStyle = '#cfc5b4';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let tx = 0; tx < tiles; tx++) {
    for (let ty = 0; ty < tiles; ty++) {
      const shade = 200 + Math.floor((rand() - 0.5) * 16);
      ctx.fillStyle = `rgb(${shade}, ${shade - 9}, ${shade - 22})`;
      ctx.fillRect(tx * step + 2, ty * step + 2, step - 4, step - 4);
      for (let k = 0; k < 40; k++) {
        ctx.fillStyle = 'rgba(255,250,242,0.12)';
        ctx.fillRect(
          tx * step + rand() * step,
          ty * step + rand() * step,
          8 + rand() * 24,
          1.5,
        );
      }
    }
  }
  ctx.strokeStyle = 'rgba(90, 80, 68, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  return configureTexture(c, {
    srgb: true,
    repeatX: 6,
    repeatY: 6,
    anisotropy: maxAniso,
  });
}

function createContactShadow(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    12,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, 'rgba(12, 10, 8, 0.52)');
  grad.addColorStop(0.55, 'rgba(12, 10, 8, 0.22)');
  grad.addColorStop(1, 'rgba(12, 10, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configureTexture(c, { srgb: true, clamp: true });
}

function makeThumbDataUrl(svgBody: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160" width="240" height="160">
    <defs>
      <radialGradient id="g" cx="50%" cy="42%" r="65%">
        <stop offset="0%" stop-color="#3c3730" stop-opacity="0.7"/>
        <stop offset="100%" stop-color="${bg}" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect width="240" height="160" fill="url(#g)"/>
    ${svgBody}
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function createThumbnails(): Record<string, string> {
  return {
    'armillary-sphere': makeThumbDataUrl(
      `<circle cx="120" cy="70" r="44" fill="none" stroke="#d9b266" stroke-width="5"/>
       <ellipse cx="120" cy="70" rx="44" ry="16" transform="rotate(-24 120 70)" fill="none" stroke="#f0d394" stroke-width="4"/>
       <ellipse cx="120" cy="70" rx="22" ry="44" transform="rotate(14 120 70)" fill="none" stroke="#b98f43" stroke-width="3.5"/>
       <circle cx="120" cy="70" r="14" fill="#234d82" stroke="#e4c274" stroke-width="2"/>
       <path d="M104 128 L136 128 L128 114 L112 114 Z" fill="#c89e52"/>
       <rect x="94" y="128" width="52" height="10" rx="3" fill="#4f3326"/>`,
      '#1a1e24',
    ),
    'ming-amphora': makeThumbDataUrl(
      `<path d="M98 30 C112 30 128 30 142 30 L135 50 C162 66 156 106 138 128 L102 128 C84 106 78 66 105 50 Z" fill="#f4f1ea" stroke="#1f4587" stroke-width="3"/>
       <path d="M90 78 Q120 68 150 78" fill="none" stroke="#1f4587" stroke-width="6"/>
       <path d="M93 98 Q120 110 147 98" fill="none" stroke="#3b67a8" stroke-width="5"/>
       <path d="M104 42 C78 36 74 72 90 80" fill="none" stroke="#d9b266" stroke-width="4.5"/>
       <path d="M136 42 C162 36 166 72 150 80" fill="none" stroke="#d9b266" stroke-width="4.5"/>
       <rect x="96" y="128" width="48" height="8" rx="2" fill="#c89e52"/>`,
      '#1b222c',
    ),
    'corinthian-bust': makeThumbDataUrl(
      `<path d="M92 128 L148 128 L136 106 L104 106 Z" fill="#2d2b28"/>
       <path d="M76 110 C84 82 156 82 164 110 Z" fill="#ebe5db" stroke="#c8c0b4" stroke-width="2"/>
       <ellipse cx="120" cy="64" rx="22" ry="27" fill="#f0eae0"/>
       <path d="M98 54 Q120 34 142 54" fill="none" stroke="#d6ae5e" stroke-width="5"/>
       <circle cx="102" cy="48" r="4" fill="#e5c579"/>
       <circle cx="138" cy="48" r="4" fill="#e5c579"/>
       <circle cx="120" cy="39" r="4.5" fill="#e5c579"/>`,
      '#221f1c',
    ),
    'marine-chronometer': makeThumbDataUrl(
      `<rect x="78" y="114" width="84" height="22" rx="4" fill="#5b2c20" stroke="#c99f54" stroke-width="2"/>
       <path d="M80 112 A40 40 0 0 1 160 112" fill="rgba(180,210,235,0.2)" stroke="#e0ecf5" stroke-width="2.5"/>
       <circle cx="120" cy="84" r="32" fill="#f0e7d6" stroke="#c89e52" stroke-width="5"/>
       <circle cx="120" cy="84" r="14" fill="none" stroke="#a67c37" stroke-width="3"/>
       <line x1="120" y1="84" x2="120" y2="62" stroke="#1e3c72" stroke-width="3.5" stroke-linecap="round"/>
       <line x1="120" y1="84" x2="138" y2="90" stroke="#1e3c72" stroke-width="3" stroke-linecap="round"/>`,
      '#1e1c1a',
    ),
    'scarab-reliquary': makeThumbDataUrl(
      `<rect x="72" y="122" width="96" height="12" rx="2" fill="#c9bfa9"/>
       <rect x="86" y="110" width="68" height="12" rx="2" fill="#23252a"/>
       <rect x="92" y="66" width="8" height="44" fill="#d4aa58"/>
       <rect x="140" y="66" width="8" height="44" fill="#d4aa58"/>
       <polygon points="120,56 138,84 120,108 102,84" fill="#2e9b96" stroke="#f0d592" stroke-width="2.5"/>
       <path d="M58 58 Q120 26 182 58 Q120 48 58 58 Z" fill="#d4aa58"/>
       <circle cx="120" cy="40" r="10" fill="#f2d68a"/>`,
      '#172022',
    ),
    'mobius-sculpture': makeThumbDataUrl(
      `<ellipse cx="120" cy="126" rx="46" ry="10" fill="#292a2e" stroke="#666970" stroke-width="2"/>
       <path d="M68 74 C82 28 158 28 172 74 C158 118 82 118 68 74 Z" fill="none" stroke="#e4c287" stroke-width="10"/>
       <path d="M74 74 C96 108 144 40 166 74" fill="none" stroke="#eae5dc" stroke-width="8"/>
       <circle cx="144" cy="52" r="7" fill="#c89e52"/>
       <circle cx="96" cy="96" r="5" fill="#d8cfc0"/>`,
      '#1e1c1a',
    ),
  };
}

function createDustParticle(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    2,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, 'rgba(255, 240, 200, 0.95)');
  grad.addColorStop(0.4, 'rgba(244, 214, 152, 0.45)');
  grad.addColorStop(1, 'rgba(244, 214, 152, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configureTexture(c, { srgb: true, clamp: true });
}

export function createMuseumTextures(maxAnisotropy = 4): MuseumTextureSet {
  const clampedAniso = Math.max(1, Math.min(8, maxAnisotropy));
  const travertine = createTravertine(clampedAniso);
  const basalt = createBasalt(clampedAniso);
  const brass = createBrushedBrass(clampedAniso);
  const porcelainAlbedo = createMingPorcelain(clampedAniso);
  const marble = createCarraraMarble(clampedAniso);
  const mahoganyAlbedo = createMahogany(clampedAniso);
  const zodiacBand = createZodiacBand(clampedAniso);
  const lapisGlobe = createLapisGlobe(clampedAniso);
  const clockDial = createClockDial(clampedAniso);
  const plasterWall = createPlasterWall(clampedAniso);
  const galleryFloor = createGalleryFloor(clampedAniso);
  const contactShadow = createContactShadow();
  const dustParticle = createDustParticle();
  const thumbnails = createThumbnails();

  const all: THREE.Texture[] = [
    travertine.albedo,
    travertine.bump,
    basalt.albedo,
    basalt.bump,
    brass.albedo,
    brass.roughness,
    porcelainAlbedo,
    marble.albedo,
    marble.bump,
    mahoganyAlbedo,
    zodiacBand,
    lapisGlobe,
    clockDial,
    plasterWall,
    galleryFloor,
    contactShadow,
    dustParticle,
  ];

  return {
    travertineAlbedo: travertine.albedo,
    travertineBump: travertine.bump,
    basaltAlbedo: basalt.albedo,
    basaltBump: basalt.bump,
    brassAlbedo: brass.albedo,
    brassRoughness: brass.roughness,
    porcelainAlbedo,
    marbleAlbedo: marble.albedo,
    marbleBump: marble.bump,
    mahoganyAlbedo,
    zodiacBand,
    lapisGlobe,
    clockDial,
    plasterWall,
    galleryFloor,
    contactShadow,
    dustParticle,
    thumbnails,
    dispose() {
      for (const tex of all) tex.dispose();
    },
  };
}
