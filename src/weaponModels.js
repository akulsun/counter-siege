import * as THREE from 'three';

// =========================================================================
// PROCEDURAL ENVIRONMENT MAP, TEXTURES & PBR MATERIALS (ZERO EXTERNAL ASSETS)
// =========================================================================

function createNoise(ctx, width, height, count, intensity = 20) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  for (let i = 0; i < count; i++) {
    const x = (Math.random() * width) | 0;
    const y = (Math.random() * height) | 0;
    const idx = (y * width + x) * 4;
    const delta = ((Math.random() - 0.5) * intensity) | 0;
    data[idx] = Math.max(0, Math.min(255, data[idx] + delta));
    data[idx + 1] = Math.max(0, Math.min(255, data[idx + 1] + delta));
    data[idx + 2] = Math.max(0, Math.min(255, data[idx + 2] + delta));
  }
  ctx.putImageData(imgData, 0, 0);
}

function createStudioEnvMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Desert sky-to-sandstone equirectangular reflection gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0.0, '#6e9ed1');
  skyGrad.addColorStop(0.32, '#c8dff2');
  skyGrad.addColorStop(0.48, '#f8eed8');
  skyGrad.addColorStop(0.51, '#d1b58a');
  skyGrad.addColorStop(0.75, '#7e684c');
  skyGrad.addColorStop(1.0, '#362e24');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 512, 256);

  // Overhead sun specular hotspot for metallic highlights
  const sunGrad = ctx.createRadialGradient(340, 56, 4, 340, 56, 72);
  sunGrad.addColorStop(0.0, 'rgba(255, 252, 235, 0.95)');
  sunGrad.addColorStop(0.35, 'rgba(255, 235, 195, 0.45)');
  sunGrad.addColorStop(1.0, 'rgba(255, 235, 195, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(250, 0, 180, 140);

  // Soft studio rim strip on opposite flank so dark steel bevels pop
  const rimGrad = ctx.createRadialGradient(110, 96, 8, 110, 96, 90);
  rimGrad.addColorStop(0.0, 'rgba(215, 232, 255, 0.55)');
  rimGrad.addColorStop(1.0, 'rgba(215, 232, 255, 0)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(20, 10, 180, 180);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRepeatTexture(canvas, rx = 1, ry = 1, isColor = true) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(rx, ry);
  texture.anisotropy = 4;
  if (isColor) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSteelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2b2f36';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle anisotropic oil/bluing sheen bands
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, 'rgba(90, 110, 140, 0.08)');
  grad.addColorStop(0.5, 'rgba(20, 22, 26, 0.08)');
  grad.addColorStop(1, 'rgba(110, 125, 145, 0.07)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Fine horizontal CNC brushed machining lines
  ctx.lineWidth = 1;
  for (let i = 0; i < 650; i++) {
    const y = Math.random() * 512;
    const len = 30 + Math.random() * 220;
    const x = Math.random() * (512 - len);
    ctx.strokeStyle = Math.random() > 0.48 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(0, 0, 0, 0.085)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }

  createNoise(ctx, 512, 512, 5500, 16);
  return makeRepeatTexture(canvas, 1, 1, true);
}

function createDarkSteelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#181a1e';
  ctx.fillRect(0, 0, 512, 512);

  // Fine parkerized bead-blasted texture
  for (let i = 0; i < 240; i++) {
    const y = Math.random() * 512;
    const len = 25 + Math.random() * 140;
    const x = Math.random() * (512 - len);
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255, 255, 255, 0.022)' : 'rgba(0, 0, 0, 0.05)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }

  createNoise(ctx, 512, 512, 8500, 20);
  return makeRepeatTexture(canvas, 1, 1, true);
}

function createPolymerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1b1d21';
  ctx.fillRect(0, 0, 512, 512);

  // Crisp tactical stipple / diamond checkering
  const step = 8;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const isAlt = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = isAlt ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.12)';
      ctx.beginPath();
      ctx.moveTo(x + step / 2, y + 1);
      ctx.lineTo(x + step - 1, y + step / 2);
      ctx.lineTo(x + step / 2, y + step - 1);
      ctx.lineTo(x + 1, y + step / 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  createNoise(ctx, 512, 512, 6500, 14);
  return makeRepeatTexture(canvas, 2, 2, true);
}

function createKnurledTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#24272d';
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal knurling hatch
  ctx.lineWidth = 2;
  const step = 10;
  for (let i = -256; i < 512; i += step) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(i + 2, 0);
    ctx.lineTo(i + 258, 256);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 256, 0);
    ctx.stroke();
  }

  return makeRepeatTexture(canvas, 3, 2, true);
}

function createG10Texture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1b2024';
  ctx.fillRect(0, 0, 256, 256);

  // Layered machined G10 composite contours
  for (let i = 0; i < 18; i++) {
    const y = (i / 18) * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(54, 66, 74, 0.45)' : 'rgba(12, 15, 18, 0.5)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 16) {
      ctx.lineTo(x, y + Math.sin((x / 256) * Math.PI * 2 + i * 0.4) * 6);
    }
    ctx.lineTo(256, y + 8);
    ctx.lineTo(0, y + 8);
    ctx.closePath();
    ctx.fill();
  }

  createNoise(ctx, 256, 256, 2500, 12);
  return makeRepeatTexture(canvas, 1, 1, true);
}

function createRussianWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#7e3b17';
  ctx.fillRect(0, 0, 512, 512);

  // Laminated birch/beech plywood grain layers
  for (let i = 0; i < 54; i++) {
    const yBase = (i / 54) * 512;
    const bandHeight = 5 + Math.random() * 10;
    const tone = Math.random();
    ctx.fillStyle = tone > 0.62
      ? 'rgba(58, 22, 6, 0.38)'
      : (tone > 0.3 ? 'rgba(164, 84, 32, 0.30)' : 'rgba(38, 12, 4, 0.44)');
    ctx.beginPath();
    ctx.moveTo(0, yBase);
    for (let x = 0; x <= 512; x += 24) {
      const wave = Math.sin((x / 512) * Math.PI * 3 + i * 0.75) * 7;
      ctx.lineTo(x, yBase + wave);
    }
    for (let x = 512; x >= 0; x -= 24) {
      const wave = Math.sin((x / 512) * Math.PI * 3 + i * 0.75) * 7;
      ctx.lineTo(x, yBase + wave + bandHeight);
    }
    ctx.closePath();
    ctx.fill();
  }

  ctx.lineWidth = 1;
  for (let j = 0; j < 420; j++) {
    const y = Math.random() * 512;
    const x = Math.random() * 300;
    const len = 70 + Math.random() * 220;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(42, 16, 5, 0.22)' : 'rgba(192, 102, 46, 0.18)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (Math.random() - 0.5) * 4);
    ctx.stroke();
  }

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.05)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.06)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  return makeRepeatTexture(canvas, 1, 1, true);
}

function createWalnutTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#402516';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 36; i++) {
    const y = (i / 36) * 512;
    ctx.strokeStyle = 'rgba(26, 13, 6, 0.38)';
    ctx.lineWidth = 3 + Math.random() * 5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 6);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(18, 9, 4, 0.36)';
  ctx.lineWidth = 1.2;
  const cStep = 10;
  for (let d = -512; d < 1024; d += cStep) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + 512, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(d, 512);
    ctx.lineTo(d + 512, 0);
    ctx.stroke();
  }

  return makeRepeatTexture(canvas, 1, 1, true);
}

function createAwpGreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#384934';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(78, 98, 72, 0.16)' : 'rgba(28, 36, 26, 0.22)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(18, 24, 16, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  return makeRepeatTexture(canvas, 1, 1, true);
}

function createChromeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#cfd5da';
  ctx.fillRect(0, 0, 512, 512);

  ctx.lineWidth = 1;
  for (let i = 0; i < 950; i++) {
    const y = Math.random() * 512;
    const len = 60 + Math.random() * 250;
    const x = Math.random() * (512 - len);
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.08)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }

  return makeRepeatTexture(canvas, 1, 1, true);
}

function createScopeReticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Sapphire / violet multi-coated lens reflection
  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
  grad.addColorStop(0, '#091826');
  grad.addColorStop(0.6, '#122b44');
  grad.addColorStop(0.86, '#231c4a');
  grad.addColorStop(1.0, '#070a0f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle curved lens reflection glint
  ctx.fillStyle = 'rgba(130, 210, 255, 0.16)';
  ctx.beginPath();
  ctx.ellipse(185, 175, 78, 32, -0.55, 0, Math.PI * 2);
  ctx.fill();

  // Outer crosshair thick bars
  ctx.strokeStyle = '#040608';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 256); ctx.lineTo(160, 256); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(352, 256); ctx.lineTo(512, 256); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(256, 0); ctx.lineTo(256, 160); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(256, 352); ctx.lineTo(256, 512); ctx.stroke();

  // Fine inner crosshair lines
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(160, 256); ctx.lineTo(352, 256); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(256, 160); ctx.lineTo(256, 352); ctx.stroke();

  // Mil-dots
  ctx.fillStyle = '#040608';
  [-64, -48, -32, -16, 16, 32, 48, 64].forEach((d) => {
    ctx.beginPath();
    ctx.arc(256 + d, 256, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(256, 256 + d, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Rangefinder circles
  ctx.strokeStyle = 'rgba(5, 7, 10, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(256, 256, 96, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(256, 256, 180, 0, Math.PI * 2); ctx.stroke();

  // Illuminated red center dot
  ctx.fillStyle = '#ff2a14';
  ctx.beginPath();
  ctx.arc(256, 256, 3.2, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

let _sharedGunTextures = null;
function getGunTextures() {
  if (!_sharedGunTextures) {
    _sharedGunTextures = {
      envMap: createStudioEnvMap(),
      steel: createSteelTexture(),
      darkSteel: createDarkSteelTexture(),
      polymer: createPolymerTexture(),
      knurled: createKnurledTexture(),
      g10: createG10Texture(),
      russianWood: createRussianWoodTexture(),
      walnut: createWalnutTexture(),
      awpGreen: createAwpGreenTexture(),
      chrome: createChromeTexture(),
      scopeReticle: createScopeReticleTexture()
    };
  }
  return _sharedGunTextures;
}

export function createWeaponMaterials() {
  const tex = getGunTextures();
  const env = tex.envMap;

  const mats = {
    steel: new THREE.MeshStandardMaterial({
      map: tex.steel,
      bumpMap: tex.steel,
      bumpScale: 0.0009,
      roughness: 0.32,
      metalness: 0.86,
      envMap: env,
      envMapIntensity: 1.1
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      map: tex.darkSteel,
      bumpMap: tex.darkSteel,
      bumpScale: 0.0007,
      roughness: 0.44,
      metalness: 0.78,
      envMap: env,
      envMapIntensity: 0.95
    }),
    knurledSteel: new THREE.MeshStandardMaterial({
      map: tex.knurled,
      bumpMap: tex.knurled,
      bumpScale: 0.0022,
      roughness: 0.42,
      metalness: 0.82,
      envMap: env,
      envMapIntensity: 1.0
    }),
    brushedChrome: new THREE.MeshStandardMaterial({
      map: tex.chrome,
      bumpMap: tex.chrome,
      bumpScale: 0.0004,
      roughness: 0.16,
      metalness: 0.96,
      envMap: env,
      envMapIntensity: 1.35
    }),
    titaniumDark: new THREE.MeshStandardMaterial({
      color: 0x2b3038,
      bumpMap: tex.steel,
      bumpScale: 0.0006,
      roughness: 0.28,
      metalness: 0.88,
      envMap: env,
      envMapIntensity: 1.15
    }),
    polymer: new THREE.MeshStandardMaterial({
      map: tex.polymer,
      bumpMap: tex.polymer,
      bumpScale: 0.0014,
      roughness: 0.72,
      metalness: 0.10,
      envMap: env,
      envMapIntensity: 0.45
    }),
    g10: new THREE.MeshStandardMaterial({
      map: tex.g10,
      bumpMap: tex.g10,
      bumpScale: 0.0016,
      roughness: 0.62,
      metalness: 0.12,
      envMap: env,
      envMapIntensity: 0.55
    }),
    russianWood: new THREE.MeshStandardMaterial({
      map: tex.russianWood,
      bumpMap: tex.russianWood,
      bumpScale: 0.0012,
      roughness: 0.36,
      metalness: 0.04,
      envMap: env,
      envMapIntensity: 0.65
    }),
    walnut: new THREE.MeshStandardMaterial({
      map: tex.walnut,
      bumpMap: tex.walnut,
      bumpScale: 0.0015,
      roughness: 0.44,
      metalness: 0.05,
      envMap: env,
      envMapIntensity: 0.55
    }),
    awpGreen: new THREE.MeshStandardMaterial({
      map: tex.awpGreen,
      bumpMap: tex.awpGreen,
      bumpScale: 0.0008,
      roughness: 0.50,
      metalness: 0.18,
      envMap: env,
      envMapIntensity: 0.6
    }),
    scopeGlass: new THREE.MeshStandardMaterial({
      map: tex.scopeReticle,
      roughness: 0.05,
      metalness: 0.90,
      transparent: true,
      opacity: 0.94,
      envMap: env,
      envMapIntensity: 1.6
    }),
    boreDark: new THREE.MeshStandardMaterial({
      color: 0x060708,
      roughness: 0.92,
      metalness: 0.1,
      side: THREE.DoubleSide
    }),
    shellRed: new THREE.MeshStandardMaterial({
      color: 0xa81c18,
      roughness: 0.48,
      metalness: 0.08,
      envMap: env,
      envMapIntensity: 0.5
    }),
    tritiumGreen: new THREE.MeshStandardMaterial({
      color: 0x39ff14,
      emissive: 0x24aa0d,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.1
    }),
    sightRed: new THREE.MeshStandardMaterial({
      color: 0xff3b14,
      emissive: 0xdd2200,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.1
    }),
    sightWhite: new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      emissive: 0x444a52,
      emissiveIntensity: 0.3,
      roughness: 0.22,
      metalness: 0.1
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xd9b343,
      roughness: 0.20,
      metalness: 0.92,
      envMap: env,
      envMapIntensity: 1.3
    }),
    rubberPad: new THREE.MeshStandardMaterial({
      color: 0x141517,
      roughness: 0.88,
      metalness: 0.04,
      envMap: env,
      envMapIntensity: 0.3
    }),
    bakelite: new THREE.MeshStandardMaterial({
      color: 0x9b441d,
      bumpMap: tex.polymer,
      bumpScale: 0.0005,
      roughness: 0.38,
      metalness: 0.08,
      envMap: env,
      envMapIntensity: 0.7
    })
  };

  // Relief variants with polygonOffset to avoid Z-fighting on overlapping surface plates
  const makeRelief = (baseMat) => {
    const clone = baseMat.clone();
    clone.polygonOffset = true;
    clone.polygonOffsetFactor = -1.0;
    clone.polygonOffsetUnits = -1.0;
    return clone;
  };
  mats.steelRelief = makeRelief(mats.steel);
  mats.darkSteelRelief = makeRelief(mats.darkSteel);
  mats.chromeRelief = makeRelief(mats.brushedChrome);

  // Backwards-compatible aliases
  mats.gunMetal = mats.steel;
  mats.gunDark = mats.darkSteel;
  mats.gunWood = mats.russianWood;
  mats.gunGreen = mats.awpGreen;
  mats.chrome = mats.brushedChrome;
  mats.gold = new THREE.MeshStandardMaterial({
    color: 0xc9a236,
    metalness: 0.90,
    roughness: 0.22,
    envMap: env,
    envMapIntensity: 1.3
  });

  return mats;
}

// =========================================================================
// REUSABLE SCULPTED GEOMETRY HELPERS
// =========================================================================

function rescaleUVs(geo, scale = 4.0) {
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * scale);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Builds an extruded mesh from a 2D (z, y) side profile.
 * After centering along local Z and rotating Y by -90 deg:
 *   shape.x -> gun +Z (rear/stock is +, muzzle is -)
 *   shape.y -> gun +Y (up)
 *   depth   -> gun X width (symmetric around X = 0)
 */
function createSideExtrude(points, width, mat, options = {}) {
  const bevelThickness = options.bevelThickness !== undefined ? options.bevelThickness : 0.002;
  const bevelSize = options.bevelSize !== undefined ? options.bevelSize : 0.0015;
  const bevelSegments = options.bevelSegments !== undefined ? options.bevelSegments : 2;
  const bevelEnabled = bevelThickness > 0 || bevelSize > 0;
  const depth = Math.max(0.001, width - (bevelEnabled ? bevelThickness * 2 : 0));

  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  if (options.holes && options.holes.length > 0) {
    for (const holePts of options.holes) {
      const hole = new THREE.Path();
      hole.moveTo(holePts[0][0], holePts[0][1]);
      for (let i = 1; i < holePts.length; i++) {
        hole.lineTo(holePts[i][0], holePts[i][1]);
      }
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: options.curveSegments || 8
  });

  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  rescaleUVs(geo, options.uvScale !== undefined ? options.uvScale : 4.2);
  geo.computeVertexNormals();

  return new THREE.Mesh(geo, mat);
}

/**
 * Creates a hollow open trigger guard loop from outer and inner (z, y) profiles.
 */
function createOpenTriggerGuard(outerPts, innerPts, width, mat) {
  return createSideExtrude(outerPts, width, mat, {
    holes: [innerPts],
    bevelThickness: 0.0012,
    bevelSize: 0.001
  });
}

/**
 * Creates a contoured curved trigger shoe from a (z, y) profile.
 */
function createCurvedTrigger(zCenter, yTop, height, width, mat) {
  const pts = [
    [zCenter - 0.003, yTop],
    [zCenter + 0.004, yTop],
    [zCenter + 0.001, yTop - height * 0.45],
    [zCenter + 0.006, yTop - height * 0.88],
    [zCenter + 0.003, yTop - height],
    [zCenter - 0.004, yTop - height * 0.78],
    [zCenter - 0.005, yTop - height * 0.35]
  ];
  return createSideExtrude(pts, width, mat, {
    bevelThickness: 0.0008,
    bevelSize: 0.0006
  });
}

/**
 * Creates a MIL-STD-1913 Picatinny rail centered at (0, y, zCenter) along Z.
 */
function createPicatinnyRail(length, width, y, zCenter, baseMat, toothMat) {
  const group = new THREE.Group();
  const baseH = 0.0055;
  const base = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, baseH, length), baseMat);
  base.position.set(0, y, zCenter);
  group.add(base);

  const pitch = 0.010;
  const count = Math.max(2, Math.floor((length - 0.006) / pitch));
  const startZ = zCenter - ((count - 1) * pitch) / 2;
  const toothGeo = new THREE.BoxGeometry(width, 0.0042, 0.0054);

  for (let i = 0; i < count; i++) {
    const tooth = new THREE.Mesh(toothGeo, toothMat);
    tooth.position.set(0, y + 0.0045, startZ + i * pitch);
    group.add(tooth);
  }
  return group;
}

/**
 * Creates a recessed barrel muzzle crown + dark inner bore at (x, y, z).
 */
function addMuzzleCrown(group, x, y, z, outerR, boreR, depth, barrelMat, boreMat) {
  const crown = new THREE.Mesh(
    new THREE.RingGeometry(boreR, outerR, 18),
    barrelMat
  );
  crown.rotation.y = Math.PI;
  crown.position.set(x, y, z - 0.0006);

  const bore = new THREE.Mesh(
    new THREE.CylinderGeometry(boreR, boreR, depth, 14),
    boreMat
  );
  bore.rotation.x = Math.PI / 2;
  bore.position.set(x, y, z + depth * 0.45);
  group.add(crown, bore);
}

/**
 * Adds a metallic pin, rivet, or hex bolt head along X, Y, or Z axis.
 */
function addFastener(group, x, y, z, radius, length, axis, mat, sides = 6) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, sides),
    mat
  );
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  else if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

/**
 * Creates a cylindrical barrel/tube aligned along Z.
 */
function makeBarrelTube(rFront, rRear, length, radialSegs, mat, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rFront, rRear, length, radialSegs),
    mat
  );
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(0, y, z);
  return mesh;
}

// =========================================================================
// THIRD-PERSON RIFLE FOR BOTS & REMOTE PLAYERS
// =========================================================================

export function buildThirdPersonRifle() {
  const m = createWeaponMaterials();
  const rifle = new THREE.Group();

  // Contoured stamped steel receiver
  const receiver = createSideExtrude([
    [-0.14, -0.028],
    [0.14, -0.028],
    [0.15, 0.026],
    [0.12, 0.036],
    [-0.10, 0.036],
    [-0.14, 0.024]
  ], 0.046, m.steel, { bevelThickness: 0.002, bevelSize: 0.0015 });
  rifle.add(receiver);

  // Ribbed top dust cover
  const cover = new THREE.Mesh(
    new THREE.CylinderGeometry(0.021, 0.021, 0.22, 14, 1, false, 0, Math.PI),
    m.steelRelief
  );
  cover.rotation.x = Math.PI / 2;
  cover.position.set(0, 0.030, 0.02);
  rifle.add(cover);

  // Barrel + Gas tube + Gas block
  const barrel = makeBarrelTube(0.010, 0.012, 0.30, 14, m.darkSteel, 0.014, -0.29);
  const gasTube = makeBarrelTube(0.009, 0.009, 0.16, 12, m.steel, 0.034, -0.22);
  const gasBlock = createSideExtrude([
    [-0.34, 0.004], [-0.30, 0.004], [-0.31, 0.044], [-0.335, 0.044]
  ], 0.024, m.steel, { bevelThickness: 0.0015, bevelSize: 0.001 });
  rifle.add(barrel, gasTube, gasBlock);

  // Slanted muzzle brake
  const brake = makeBarrelTube(0.015, 0.014, 0.044, 14, m.steel, 0.014, -0.455);
  const frontSight = createSideExtrude([
    [-0.425, 0.014], [-0.40, 0.014], [-0.405, 0.056], [-0.42, 0.056]
  ], 0.018, m.steel, { bevelThickness: 0.001, bevelSize: 0.001 });
  rifle.add(brake, frontSight);

  // Sculpted wood handguard
  const handguard = createSideExtrude([
    [-0.30, -0.018], [-0.145, -0.024], [-0.145, 0.034], [-0.30, 0.026]
  ], 0.048, m.russianWood, { bevelThickness: 0.004, bevelSize: 0.002 });
  rifle.add(handguard);

  // Tapered AK buttstock + steel buttplate
  const stock = createSideExtrude([
    [0.145, -0.024],
    [0.37, -0.088],
    [0.37, 0.016],
    [0.145, 0.024]
  ], 0.042, m.russianWood, { bevelThickness: 0.004, bevelSize: 0.002 });
  const buttplate = createSideExtrude([
    [0.368, -0.090], [0.382, -0.092], [0.382, 0.018], [0.368, 0.018]
  ], 0.044, m.darkSteel, { bevelThickness: 0.0015, bevelSize: 0.001 });
  rifle.add(stock, buttplate);

  // Pistol grip
  const grip = createSideExtrude([
    [0.085, -0.025], [0.125, -0.025], [0.165, -0.132], [0.118, -0.138]
  ], 0.032, m.russianWood, { bevelThickness: 0.004, bevelSize: 0.002 });
  rifle.add(grip);

  // Smooth curved banana magazine
  const mag = createSideExtrude([
    [-0.068, -0.020],
    [-0.006, -0.020],
    [-0.028, -0.100],
    [-0.072, -0.180],
    [-0.132, -0.156],
    [-0.086, -0.092]
  ], 0.032, m.darkSteel, { bevelThickness: 0.0025, bevelSize: 0.0015 });
  rifle.add(mag);

  return rifle;
}

// =========================================================================
// 1. AK-47 ASSAULT RIFLE VIEWMODEL
// =========================================================================

export function buildAK47(m) {
  const gun = new THREE.Group();
  gun.rotation.set(0.02, -0.02, -0.015);

  // 1. Stamped Steel Lower Receiver (tapered profile with front trunnion & slant rear)
  const receiver = createSideExtrude([
    [-0.125, -0.030],
    [0.145, -0.030],
    [0.152, 0.022],
    [0.138, 0.032],
    [-0.115, 0.032],
    [-0.125, 0.020]
  ], 0.045, m.steel, { bevelThickness: 0.0022, bevelSize: 0.0015 });
  gun.add(receiver);

  // Stamped Magwell Dimples & Trunnion Rivets on both flanks
  const dimple = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.016, 0.042), m.darkSteelRelief);
  dimple.position.set(0, -0.012, -0.038);
  gun.add(dimple);

  // Side optic dovetail mount rail (Left flank)
  const dovetail = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.016, 0.11), m.darkSteelRelief);
  dovetail.position.set(-0.0245, 0.008, 0.035);
  gun.add(dovetail);

  // Authentic AKM/AK-47 receiver rivet pins
  [-0.095, -0.075, 0.025, 0.068, 0.118].forEach((zPin, idx) => {
    const yPin = idx === 2 ? -0.014 : 0.012;
    addFastener(gun, 0, yPin, zPin, 0.0028, 0.048, 'x', m.steelRelief, 10);
  });

  // 2. Curved Ribbed Top Dust Cover
  const dustCover = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.232, 18, 1, false, 0, Math.PI),
    m.steel
  );
  dustCover.rotation.x = Math.PI / 2;
  dustCover.position.set(0, 0.030, 0.022);
  gun.add(dustCover);

  // 4 Stamped reinforcement ribs along dust cover
  [-0.055, -0.008, 0.038, 0.084].forEach((zOff) => {
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0234, 0.0234, 0.008, 18, 1, false, 0, Math.PI),
      m.steelRelief
    );
    rib.rotation.x = Math.PI / 2;
    rib.position.set(0, 0.030, 0.022 + zOff);
    gun.add(rib);
  });

  // Rear dust cover release button
  const releaseBtn = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.014, 0.016), m.darkSteelRelief);
  releaseBtn.position.set(0, 0.032, 0.142);
  gun.add(releaseBtn);

  // 3. Ejection Port & Animated Bolt Carrier Group
  const ejectPort = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.022, 0.078), m.boreDark);
  ejectPort.position.set(0.022, 0.018, -0.022);
  gun.add(ejectPort);

  const boltGroup = new THREE.Group();
  const boltCarrier = createSideExtrude([
    [-0.056, 0.010], [0.016, 0.010], [0.016, 0.028], [-0.056, 0.026]
  ], 0.016, m.brushedChrome, { bevelThickness: 0.0015, bevelSize: 0.001 });
  boltCarrier.position.set(0.015, 0, 0);

  // Sculpted hooked charging handle
  const handleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0048, 0.030, 10), m.brushedChrome);
  handleNeck.rotation.z = Math.PI / 2;
  handleNeck.position.set(0.034, 0.021, -0.014);
  const handleBlade = createSideExtrude([
    [-0.022, 0.015], [-0.006, 0.015], [-0.003, 0.027], [-0.019, 0.027]
  ], 0.011, m.brushedChrome, { bevelThickness: 0.002, bevelSize: 0.001 });
  handleBlade.position.set(0.050, 0, 0);
  boltGroup.add(boltCarrier, handleNeck, handleBlade);
  gun.add(boltGroup);

  // Stamped Fire Selector Lever (Right flank)
  const selector = createSideExtrude([
    [-0.008, 0.002], [0.088, 0.014], [0.088, 0.022], [-0.008, 0.010]
  ], 0.003, m.steelRelief, { bevelThickness: 0.0006, bevelSize: 0.0006 });
  selector.position.set(0.024, 0, 0);
  const selectorTab = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.007, 0.014), m.steelRelief);
  selectorTab.position.set(0.026, 0.006, -0.004);
  gun.add(selector, selectorTab);

  // 4. Rear Sight Block & Tangent Graduated Leaf Sight
  const rearSightBlock = createSideExtrude([
    [-0.165, 0.006], [-0.110, 0.006], [-0.110, 0.042], [-0.130, 0.042], [-0.165, 0.030]
  ], 0.040, m.steel, { bevelThickness: 0.002, bevelSize: 0.001 });
  const sightLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.005, 0.044), m.darkSteelRelief);
  sightLeaf.position.set(0, 0.044, -0.134);
  sightLeaf.rotation.x = -0.06;
  const sightSlider = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, 0.008), m.knurledSteel);
  sightSlider.position.set(0, 0.046, -0.124);
  gun.add(rearSightBlock, sightLeaf, sightSlider);

  // 5. Russian Laminate Wood Handguards (Sculpted with palm swells & vents)
  const lowerHandguard = createSideExtrude([
    [-0.325, -0.016],
    [-0.148, -0.026],
    [-0.148, 0.022],
    [-0.215, 0.024],
    [-0.325, 0.016]
  ], 0.048, m.russianWood, { bevelThickness: 0.006, bevelSize: 0.002 });

  const palmSwells = createSideExtrude([
    [-0.295, -0.012], [-0.175, -0.018], [-0.175, 0.014], [-0.295, 0.010]
  ], 0.056, m.russianWood, { bevelThickness: 0.006, bevelSize: 0.002 });

  const upperHandguard = createSideExtrude([
    [-0.310, 0.025], [-0.165, 0.026], [-0.165, 0.050], [-0.310, 0.046]
  ], 0.038, m.russianWood, { bevelThickness: 0.005, bevelSize: 0.002 });

  // Steel handguard ferrules/retaining caps & sling loop
  const capRear = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.048, 0.012), m.darkSteel);
  capRear.position.set(0, 0.0, -0.150);
  const capFront = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.042, 0.014), m.darkSteel);
  capFront.position.set(0, 0.002, -0.328);
  const frontSlingLoop = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.002, 6, 12), m.steel);
  frontSlingLoop.position.set(-0.028, 0.0, -0.328);
  frontSlingLoop.rotation.y = Math.PI / 2;
  gun.add(lowerHandguard, palmSwells, upperHandguard, capRear, capFront, frontSlingLoop);

  // Steel Gas Tube & Angled Gas Block
  const gasTube = makeBarrelTube(0.011, 0.011, 0.175, 14, m.steel, 0.036, -0.242);
  const gasBlock = createSideExtrude([
    [-0.365, 0.004], [-0.328, 0.004], [-0.336, 0.048], [-0.358, 0.048]
  ], 0.028, m.steel, { bevelThickness: 0.002, bevelSize: 0.001 });
  gun.add(gasTube, gasBlock);

  // 6. Barrel, Cleaning Rod, Front Sight Assembly & Slanted AKM Compensator
  const barrel = makeBarrelTube(0.011, 0.0125, 0.25, 16, m.darkSteel, 0.012, -0.42);
  const cleaningRod = makeBarrelTube(0.0032, 0.0032, 0.24, 8, m.steel, -0.014, -0.36);
  const rodLug = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.018), m.steel);
  rodLug.position.set(0, -0.004, -0.44);
  gun.add(barrel, cleaningRod, rodLug);

  // Front sight base + protective winged ears + glowing tritium post
  const frontSightBase = createSideExtrude([
    [-0.505, 0.002], [-0.472, 0.002], [-0.482, 0.056], [-0.502, 0.056]
  ], 0.024, m.steel, { bevelThickness: 0.0015, bevelSize: 0.001 });
  const sightDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.028, 10), m.darkSteel);
  sightDrum.rotation.z = Math.PI / 2;
  sightDrum.position.set(0, 0.040, -0.492);
  const sightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0028, 0.014, 8), m.steel);
  sightPost.position.set(0, 0.054, -0.492);
  const tritiumDot = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 8), m.tritiumGreen);
  tritiumDot.position.set(0, 0.061, -0.492);
  const hoodL = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.022, 0.016), m.steelRelief);
  hoodL.position.set(-0.010, 0.054, -0.492);
  const hoodR = hoodL.clone();
  hoodR.position.x = 0.010;
  gun.add(frontSightBase, sightDrum, sightPost, tritiumDot, hoodL, hoodR);

  // Slanted AKM Muzzle Compensator + Recessed Bore
  const brakeBody = makeBarrelTube(0.0145, 0.0145, 0.042, 16, m.steel, 0.012, -0.526);
  const brakeCollar = makeBarrelTube(0.016, 0.016, 0.010, 16, m.darkSteel, 0.012, -0.510);
  const brakeCut = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.018, 14), m.steel);
  brakeCut.rotation.x = Math.PI / 2 + 0.42;
  brakeCut.position.set(0, 0.011, -0.545);
  gun.add(brakeBody, brakeCollar, brakeCut);
  addMuzzleCrown(gun, 0, 0.012, -0.553, 0.0135, 0.0065, 0.035, m.steel, m.boreDark);

  // 7. Smooth Curved 30-Round Magazine (Animated sub-group)
  const magGroup = new THREE.Group();
  const magBody = createSideExtrude([
    [-0.072, -0.024],
    [-0.006, -0.024],
    [-0.022, -0.088],
    [-0.050, -0.148],
    [-0.088, -0.200],
    [-0.148, -0.172],
    [-0.106, -0.122],
    [-0.082, -0.072]
  ], 0.033, m.steel, { bevelThickness: 0.0025, bevelSize: 0.0015 });

  // Stamped spine & flank reinforcing ribs along curve
  const magSpine = createSideExtrude([
    [-0.010, -0.026],
    [0.001, -0.026],
    [-0.016, -0.090],
    [-0.044, -0.150],
    [-0.084, -0.203],
    [-0.094, -0.197],
    [-0.054, -0.144],
    [-0.026, -0.084]
  ], 0.016, m.darkSteelRelief, { bevelThickness: 0.001, bevelSize: 0.001 });

  [-0.068, -0.106, -0.144].forEach((yR, i) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.0055, 0.052), m.steelRelief);
    rib.position.set(0, yR, -0.044 - i * 0.024);
    rib.rotation.x = -0.22 - i * 0.15;
    magGroup.add(rib);
  });

  const magFloor = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.010, 0.072), m.darkSteel);
  magFloor.position.set(0, -0.188, -0.118);
  magFloor.rotation.x = -0.50;
  magGroup.add(magBody, magSpine, magFloor);

  // Mag release paddle behind magwell
  const magCatch = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.024, 0.012), m.darkSteel);
  magCatch.position.set(0, -0.036, 0.004);
  magCatch.rotation.x = 0.2;
  gun.add(magGroup, magCatch);

  // 8. Contoured Checkered Wood Pistol Grip
  const grip = createSideExtrude([
    [0.086, -0.026],
    [0.128, -0.026],
    [0.168, -0.132],
    [0.162, -0.146],
    [0.118, -0.148],
    [0.114, -0.125],
    [0.096, -0.062]
  ], 0.033, m.russianWood, { bevelThickness: 0.005, bevelSize: 0.002 });
  const gripFerrule = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.048), m.steel);
  gripFerrule.position.set(0, -0.030, 0.108);
  gripFerrule.rotation.x = 0.25;
  const gripCap = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.009, 0.048), m.darkSteel);
  gripCap.position.set(0, -0.148, 0.142);
  gripCap.rotation.x = 0.25;
  gun.add(grip, gripFerrule, gripCap);

  // 9. Tapered Russian Laminate Buttstock, Sling Loop & Ribbed Steel Buttplate
  const stock = createSideExtrude([
    [0.144, -0.026],
    [0.370, -0.092],
    [0.374, -0.072],
    [0.372, 0.016],
    [0.144, 0.024]
  ], 0.042, m.russianWood, { bevelThickness: 0.005, bevelSize: 0.002 });
  const buttplate = createSideExtrude([
    [0.368, -0.094], [0.382, -0.096], [0.384, 0.018], [0.370, 0.018]
  ], 0.044, m.darkSteel, { bevelThickness: 0.002, bevelSize: 0.001 });
  const rearSlingSwivel = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.002, 6, 12), m.steel);
  rearSlingSwivel.position.set(0, -0.088, 0.315);
  rearSlingSwivel.rotation.y = Math.PI / 2;
  gun.add(stock, buttplate, rearSlingSwivel);

  // 10. Open Trigger Guard & Curved Steel Trigger
  const triggerGuard = createOpenTriggerGuard(
    [[0.008, -0.028], [0.078, -0.028], [0.070, -0.064], [0.018, -0.064]],
    [[0.016, -0.032], [0.068, -0.032], [0.062, -0.056], [0.024, -0.056]],
    0.014,
    m.darkSteel
  );
  const trigger = createCurvedTrigger(0.046, -0.028, 0.026, 0.006, m.steel);
  gun.add(triggerGuard, trigger);

  gun.userData.anim = {
    type: 'ak47',
    boltGroup,
    magGroup,
    boltBasePos: boltGroup.position.clone(),
    magBasePos: magGroup.position.clone(),
    kick: 0
  };

  return gun;
}

// =========================================================================
// 2. AWP SNIPER RIFLE VIEWMODEL
// =========================================================================

export function buildAWP(m) {
  const gun = new THREE.Group();
  gun.rotation.set(0.015, -0.015, -0.01);

  // 1. OD Green Arctic Warfare Sculpted Thumbhole Chassis (Single continuous chassis + thumbhole cutout)
  const chassis = createSideExtrude([
    [-0.370, -0.036],
    [-0.120, -0.042],
    [0.080, -0.042],
    [0.105, -0.088],
    [0.145, -0.092],
    [0.355, -0.082],
    [0.355, 0.036],
    [0.135, 0.032],
    [0.080, 0.018],
    [-0.120, 0.020],
    [-0.370, 0.014]
  ], 0.052, m.awpGreen, {
    bevelThickness: 0.004,
    bevelSize: 0.0025,
    holes: [
      // Authentic AWP Thumbhole Stock Cutout
      [
        [0.150, -0.056],
        [0.245, -0.056],
        [0.245, -0.004],
        [0.165, -0.002],
        [0.135, -0.026]
      ]
    ]
  });
  gun.add(chassis);

  // Forend side ventilation relief slots
  [-0.18, -0.24, -0.30].forEach((zSlot) => {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.011, 0.030), m.darkSteelRelief);
    slot.position.set(0, -0.012, zSlot);
    gun.add(slot);
  });

  // Raised Adjustable Polymer Cheek Rest & Mounting Screws
  const cheekRest = createSideExtrude([
    [0.180, 0.032], [0.310, 0.032], [0.305, 0.058], [0.188, 0.056]
  ], 0.046, m.polymer, { bevelThickness: 0.004, bevelSize: 0.002 });
  addFastener(gun, 0, 0.044, 0.215, 0.0035, 0.048, 'x', m.steel, 6);
  addFastener(gun, 0, 0.044, 0.280, 0.0035, 0.048, 'x', m.steel, 6);

  // Buttpad Spacer & Ribbed Rubber Buttpad
  const spacer = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.118, 0.007), m.sightWhite);
  spacer.position.set(0, -0.023, 0.360);
  const buttpad = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.122, 0.030), m.rubberPad);
  buttpad.position.set(0, -0.023, 0.378);
  gun.add(cheekRest, spacer, buttpad);

  // Chassis side assembly bolts
  [-0.08, -0.02, 0.05].forEach((zBolt) => {
    addFastener(gun, 0, -0.018, zBolt, 0.004, 0.056, 'x', m.darkSteel, 6);
  });

  // 2. Cylindrical Action Receiver, Ejection Port & Animated Bolt
  const receiver = makeBarrelTube(0.024, 0.024, 0.255, 20, m.darkSteel, 0.026, 0.008);
  const portCut = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.085), m.boreDark);
  portCut.position.set(0.016, 0.029, -0.012);
  gun.add(receiver, portCut);

  // Picatinny Scope Rail with milled cross-slots
  gun.add(createPicatinnyRail(0.21, 0.024, 0.050, -0.01, m.darkSteel, m.darkSteelRelief));

  // Animated Bolt Assembly (Chrome body + swept handle + polymer knob)
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0, 0.026, 0.025);
  const boltBody = makeBarrelTube(0.0155, 0.0155, 0.20, 14, m.brushedChrome, 0, 0);
  const boltShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.036, 14), m.darkSteel);
  boltShroud.rotation.x = Math.PI / 2;
  boltShroud.position.set(0, 0, 0.11);
  const boltArm = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.0055, 0.054, 10), m.brushedChrome);
  boltArm.position.set(0.040, -0.002, 0.055);
  boltArm.rotation.z = -0.58;
  boltArm.rotation.y = 0.22;
  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 14, 14), m.polymer);
  boltKnob.position.set(0.062, -0.018, 0.066);
  boltGroup.add(boltBody, boltShroud, boltArm, boltKnob);
  gun.add(boltGroup);

  // 3. Free-Floating Heavy Fluted Match Barrel & Dual-Baffle Muzzle Brake
  const barrel = makeBarrelTube(0.015, 0.0185, 0.455, 20, m.darkSteel, 0.026, -0.455);
  gun.add(barrel);

  // 6 True Radial Barrel Fluting Grooves
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const flute = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.37, 8),
      m.titaniumDark
    );
    flute.rotation.x = Math.PI / 2;
    flute.position.set(
      Math.cos(angle) * 0.0158,
      0.026 + Math.sin(angle) * 0.0158,
      -0.445
    );
    gun.add(flute);
  }

  // Dual-Chamber Tactical Muzzle Brake with real open side vents
  const brakeRear = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.022), m.steel);
  brakeRear.position.set(0, 0.026, -0.685);
  const brakeMid = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.012), m.steel);
  brakeMid.position.set(0, 0.026, -0.718);
  const brakeFront = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.018), m.steel);
  brakeFront.position.set(0, 0.026, -0.750);
  const brakeTopRail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.007, 0.082), m.steel);
  brakeTopRail.position.set(0, 0.041, -0.718);
  const brakeBotRail = brakeTopRail.clone();
  brakeBotRail.position.y = 0.011;
  const brakeCore = makeBarrelTube(0.012, 0.012, 0.078, 12, m.darkSteel, 0.026, -0.718);
  gun.add(brakeRear, brakeMid, brakeFront, brakeTopRail, brakeBotRail, brakeCore);
  addMuzzleCrown(gun, 0, 0.026, -0.760, 0.014, 0.0075, 0.04, m.steel, m.boreDark);

  // 4. High-Magnification Precision Rifle Scope (Schmidt & Bender PM II Style)
  const scopeY = 0.088;
  const scopeTube = makeBarrelTube(0.0175, 0.0175, 0.28, 20, m.darkSteel, scopeY, -0.04);
  const objBell = makeBarrelTube(0.0285, 0.0185, 0.085, 22, m.darkSteel, scopeY, -0.22);
  const sunshade = makeBarrelTube(0.0292, 0.0292, 0.032, 22, m.titaniumDark, scopeY, -0.275);
  const frontLens = new THREE.Mesh(new THREE.CircleGeometry(0.0265, 20), m.scopeGlass);
  frontLens.position.set(0, scopeY, -0.262);
  frontLens.rotation.y = Math.PI;

  const ocularBell = makeBarrelTube(0.0185, 0.0235, 0.065, 20, m.darkSteel, scopeY, 0.132);
  const zoomRing = makeBarrelTube(0.0245, 0.0245, 0.016, 20, m.knurledSteel, scopeY, 0.104);
  const throwLever = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.014, 0.008), m.steel);
  throwLever.position.set(-0.024, scopeY + 0.018, 0.104);
  throwLever.rotation.z = 0.65;
  const eyeRing = makeBarrelTube(0.0248, 0.0248, 0.018, 20, m.rubberPad, scopeY, 0.168);
  const rearLens = new THREE.Mesh(new THREE.CircleGeometry(0.0215, 20), m.scopeGlass);
  rearLens.position.set(0, scopeY, 0.160);

  // Knurled Elevation, Windage & Parallax Turrets + White Cap Rings
  const turretBox = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.042), m.darkSteel);
  turretBox.position.set(0, scopeY, -0.04);
  const elevTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.018, 16), m.knurledSteel);
  elevTurret.position.set(0, scopeY + 0.026, -0.04);
  const elevCap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.004, 16), m.darkSteel);
  elevCap.position.set(0, scopeY + 0.036, -0.04);

  const windTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.017, 16), m.knurledSteel);
  windTurret.rotation.z = Math.PI / 2;
  windTurret.position.set(0.026, scopeY, -0.04);

  const parTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.015, 16), m.knurledSteel);
  parTurret.rotation.z = Math.PI / 2;
  parTurret.position.set(-0.025, scopeY, -0.04);

  // Heavy Precision Scope Rings with Cross-Bolts
  [0.042, -0.118].forEach((zRing) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.024, 16), m.titaniumDark);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, scopeY, zRing);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.028, 0.024), m.darkSteel);
    base.position.set(0, 0.068, zRing);
    addFastener(gun, 0, scopeY, zRing, 0.0032, 0.050, 'x', m.steel, 6);
    addFastener(gun, 0, 0.062, zRing, 0.0035, 0.038, 'x', m.steel, 6);
    gun.add(ring, base);
  });

  gun.add(
    scopeTube, objBell, sunshade, frontLens, ocularBell, zoomRing, throwLever,
    eyeRing, rearLens, turretBox, elevTurret, elevCap, windTurret, parTurret
  );

  // 5. Detachable .338 Lapua Box Magazine (Animated sub-group)
  const magGroup = new THREE.Group();
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.092, 0.088), m.darkSteel);
  mag.position.set(0, -0.072, -0.02);
  mag.rotation.x = -0.05;
  const magRib = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.070, 0.014), m.steelRelief);
  magRib.position.set(0, -0.072, -0.02);
  magRib.rotation.x = -0.05;
  const magFloor = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.011, 0.094), m.steel);
  magFloor.position.set(0, -0.119, -0.022);
  magFloor.rotation.x = -0.05;
  magGroup.add(mag, magRib, magFloor);
  gun.add(magGroup);

  // 6. Stowed Harris Bipod with Spring Coils & Ribbed Feet
  const bipodBlock = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.022, 0.038), m.darkSteel);
  bipodBlock.position.set(0, -0.048, -0.325);
  gun.add(bipodBlock);
  [-1, 1].forEach((side) => {
    const leg = makeBarrelTube(0.0055, 0.0055, 0.165, 10, m.steel, -0.032, -0.245);
    leg.position.x = side * 0.031;
    const foot = makeBarrelTube(0.009, 0.008, 0.024, 10, m.rubberPad, -0.032, -0.162);
    foot.position.x = side * 0.031;
    const spring = makeBarrelTube(0.004, 0.004, 0.055, 8, m.knurledSteel, -0.044, -0.285);
    spring.position.x = side * 0.016;
    gun.add(leg, foot, spring);
  });

  // 7. Open Match Trigger Guard & Blade Trigger
  const triggerGuard = createOpenTriggerGuard(
    [[0.010, -0.038], [0.088, -0.038], [0.080, -0.076], [0.020, -0.076]],
    [[0.018, -0.042], [0.078, -0.042], [0.072, -0.068], [0.026, -0.068]],
    0.016,
    m.darkSteel
  );
  const trigger = createCurvedTrigger(0.052, -0.038, 0.026, 0.0055, m.steel);
  gun.add(triggerGuard, trigger);

  gun.userData.anim = {
    type: 'awp',
    boltGroup,
    magGroup,
    boltBasePos: boltGroup.position.clone(),
    magBasePos: magGroup.position.clone(),
    kick: 0
  };

  return gun;
}

// =========================================================================
// 3. TACTICAL COMBAT SHOTGUN VIEWMODEL
// =========================================================================

export function buildShotgun(m) {
  const gun = new THREE.Group();
  gun.rotation.set(0.015, -0.02, -0.015);

  // 1. Milled Steel Receiver (Contoured top & beveled rear)
  const receiver = createSideExtrude([
    [-0.125, -0.036],
    [0.145, -0.036],
    [0.162, 0.018],
    [0.140, 0.048],
    [-0.120, 0.048],
    [-0.125, 0.036]
  ], 0.050, m.darkSteel, { bevelThickness: 0.003, bevelSize: 0.002 });
  gun.add(receiver);

  // Trigger assembly pins
  addFastener(gun, 0, -0.014, 0.055, 0.003, 0.054, 'x', m.steel, 10);
  addFastener(gun, 0, -0.014, 0.092, 0.003, 0.054, 'x', m.steel, 10);

  // Ejection Port & Exposed Animated Chrome Bolt
  const ejectPort = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.028, 0.094), m.boreDark);
  ejectPort.position.set(0.024, 0.018, -0.018);
  gun.add(ejectPort);

  const boltGroup = new THREE.Group();
  const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.088), m.brushedChrome);
  bolt.position.set(0.016, 0.018, -0.018);
  const boltHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.024, 10), m.steel);
  boltHandle.rotation.z = Math.PI / 2;
  boltHandle.position.set(0.030, 0.016, -0.042);
  boltGroup.add(bolt, boltHandle);
  gun.add(boltGroup);

  // Side-Saddle 4-Shell Carrier on Left Receiver Flank (Iconic tactical detail!)
  const saddlePlate = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.034, 0.118), m.polymer);
  saddlePlate.position.set(-0.027, 0.006, 0.005);
  gun.add(saddlePlate);
  for (let s = 0; s < 4; s++) {
    const zShell = -0.036 + s * 0.027;
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.042, 12), m.shellRed);
    hull.position.set(-0.034, 0.008, zShell);
    const brassHead = new THREE.Mesh(new THREE.CylinderGeometry(0.0088, 0.0088, 0.014, 12), m.brass);
    brassHead.position.set(-0.034, -0.018, zShell);
    gun.add(hull, brassHead);
  }

  // Underside Chrome Shell Lifter & Chambered Brass Shell Rim
  const lifter = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.068), m.brushedChrome);
  lifter.position.set(0, -0.037, -0.020);
  const shellRim = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.018, 12), m.brass);
  shellRim.rotation.x = Math.PI / 2;
  shellRim.position.set(0, -0.032, -0.050);
  gun.add(lifter, shellRim);

  // 2. Heavy 12-Gauge Barrel & True Ventilated Top Rib with Spaced Pillars
  const barrel = makeBarrelTube(0.0165, 0.0185, 0.455, 20, m.darkSteel, 0.032, -0.345);
  gun.add(barrel);
  addMuzzleCrown(gun, 0, 0.032, -0.573, 0.0155, 0.011, 0.04, m.darkSteel, m.boreDark);

  // Ventilated Top Rib Bar + 8 Supporting Rib Posts
  const ribBar = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.005, 0.435), m.steel);
  ribBar.position.set(0, 0.056, -0.345);
  gun.add(ribBar);
  for (let p = 0; p < 8; p++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.009, 0.016), m.darkSteel);
    post.position.set(0, 0.050, -0.155 - p * 0.054);
    gun.add(post);
  }

  // 3. Under-Barrel Tube Magazine, Knurled End Cap & Barrel Clamp
  const magTube = makeBarrelTube(0.0148, 0.0148, 0.435, 18, m.steel, -0.010, -0.325);
  const tubeCap = makeBarrelTube(0.0165, 0.0165, 0.026, 16, m.knurledSteel, -0.010, -0.548);
  const swivelStud = makeBarrelTube(0.005, 0.005, 0.012, 8, m.steel, -0.010, -0.564);
  gun.add(magTube, tubeCap, swivelStud);

  const clamp = createSideExtrude([
    [-0.495, -0.028], [-0.470, -0.028], [-0.470, 0.048], [-0.495, 0.048]
  ], 0.038, m.steel, { bevelThickness: 0.002, bevelSize: 0.0015 });
  addFastener(gun, 0, 0.010, -0.482, 0.004, 0.042, 'x', m.darkSteel, 6);
  gun.add(clamp);

  // 4. Animated Tactical Pump Forend & Dual Steel Action Bars
  const pumpGroup = new THREE.Group();
  const pumpBody = makeBarrelTube(0.0255, 0.0255, 0.175, 18, m.polymer, -0.010, -0.285);
  const pumpFrontStop = makeBarrelTube(0.027, 0.025, 0.016, 18, m.polymer, -0.010, -0.372);
  const pumpRearStop = makeBarrelTube(0.025, 0.027, 0.016, 18, m.polymer, -0.010, -0.198);
  pumpGroup.add(pumpBody, pumpFrontStop, pumpRearStop);

  for (let r = 0; r < 8; r++) {
    const ring = makeBarrelTube(0.0272, 0.0272, 0.0085, 18, m.rubberPad, -0.010, -0.352 + r * 0.019);
    pumpGroup.add(ring);
  }

  [-1, 1].forEach((side) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.0065, 0.16), m.steel);
    bar.position.set(side * 0.022, 0.004, -0.145);
    pumpGroup.add(bar);
  });
  gun.add(pumpGroup);

  // 5. Combat Fiber-Optic Front Sight & Ghost-Ring Rear Sight
  const frontRamp = createSideExtrude([
    [-0.562, 0.056], [-0.532, 0.056], [-0.540, 0.070], [-0.556, 0.070]
  ], 0.011, m.darkSteel, { bevelThickness: 0.001, bevelSize: 0.001 });
  const fiberOptic = makeBarrelTube(0.0028, 0.0028, 0.020, 10, m.tritiumGreen, 0.067, -0.548);
  const ghostRingBase = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.010, 0.026), m.darkSteel);
  ghostRingBase.position.set(0, 0.050, 0.105);
  const ghostRing = new THREE.Mesh(new THREE.TorusGeometry(0.0075, 0.0022, 8, 16), m.darkSteel);
  ghostRing.position.set(0, 0.061, 0.105);
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.016, 0.016), m.steel);
  wingL.position.set(-0.011, 0.060, 0.105);
  const wingR = wingL.clone();
  wingR.position.x = 0.011;
  gun.add(frontRamp, fiberOptic, ghostRingBase, ghostRing, wingL, wingR);

  // 6. Ergonomic Combat Stock with Semi-Pistol Wrist & Rubber Buttpad
  const stock = createSideExtrude([
    [0.140, -0.032],
    [0.168, -0.070],
    [0.205, -0.078],
    [0.228, -0.048],
    [0.388, -0.102],
    [0.394, 0.012],
    [0.142, 0.024]
  ], 0.044, m.polymer, { bevelThickness: 0.006, bevelSize: 0.0025 });
  const buttpad = createSideExtrude([
    [0.388, -0.105], [0.414, -0.110], [0.418, 0.014], [0.392, 0.014]
  ], 0.046, m.rubberPad, { bevelThickness: 0.005, bevelSize: 0.002 });
  gun.add(stock, buttpad);

  // 7. Open Trigger Guard & Curved Trigger
  const triggerGuard = createOpenTriggerGuard(
    [[0.012, -0.034], [0.082, -0.034], [0.074, -0.072], [0.022, -0.072]],
    [[0.020, -0.038], [0.072, -0.038], [0.066, -0.064], [0.028, -0.064]],
    0.016,
    m.darkSteel
  );
  const trigger = createCurvedTrigger(0.050, -0.034, 0.025, 0.006, m.steel);
  gun.add(triggerGuard, trigger);

  gun.userData.anim = {
    type: 'shotgun',
    pumpGroup,
    boltGroup,
    pumpBasePos: pumpGroup.position.clone(),
    boltBasePos: boltGroup.position.clone(),
    kick: 0
  };

  return gun;
}

// =========================================================================
// 4. TACTICAL 9MM PISTOL VIEWMODEL
// =========================================================================

export function buildPistol(m) {
  const gun = new THREE.Group();
  gun.position.set(0.02, 0.02, -0.02);
  gun.rotation.set(0.02, -0.025, -0.015);

  // 1. Animated Milled Steel Slide Group (Beveled profile + serrations + 3-dot sights)
  const slideGroup = new THREE.Group();

  const slideMain = createSideExtrude([
    [-0.125, 0.008],
    [0.086, 0.008],
    [0.086, 0.040],
    [0.080, 0.046],
    [-0.118, 0.046],
    [-0.128, 0.036]
  ], 0.035, m.steel, { bevelThickness: 0.003, bevelSize: 0.002 });
  slideGroup.add(slideMain);

  // Angled Rear & Front Cocking Serrations
  for (let i = 0; i < 6; i++) {
    const serr = new THREE.Mesh(new THREE.BoxGeometry(0.0365, 0.024, 0.0032), m.darkSteelRelief);
    serr.position.set(0, 0.027, 0.036 + i * 0.0075);
    serr.rotation.x = 0.18;
    slideGroup.add(serr);
  }
  for (let i = 0; i < 4; i++) {
    const serrF = new THREE.Mesh(new THREE.BoxGeometry(0.0365, 0.020, 0.003), m.darkSteelRelief);
    serrF.position.set(0, 0.026, -0.095 + i * 0.0075);
    serrF.rotation.x = 0.18;
    slideGroup.add(serrF);
  }

  // Ejection Port & Exposed Chambered Barrel Hood
  const port = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.018, 0.048), m.boreDark);
  port.position.set(0.0165, 0.036, -0.014);
  const barrelHood = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.044), m.brushedChrome);
  barrelHood.position.set(0.009, 0.036, -0.014);
  slideGroup.add(port, barrelHood);

  // Tactical 3-Dot Luminous Tritium Sights
  const frontBlade = createSideExtrude([
    [-0.118, 0.045], [-0.104, 0.045], [-0.106, 0.058], [-0.114, 0.058]
  ], 0.007, m.darkSteel, { bevelThickness: 0.0008, bevelSize: 0.0006 });
  const frontDot = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 8), m.tritiumGreen);
  frontDot.position.set(0, 0.053, -0.104);

  const rearSightBase = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.011, 0.013), m.darkSteel);
  rearSightBase.position.set(0, 0.050, 0.072);
  const rearL = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.007, 0.013), m.darkSteel);
  rearL.position.set(-0.0082, 0.057, 0.072);
  const rearR = rearL.clone();
  rearR.position.x = 0.0082;
  const dotL = new THREE.Mesh(new THREE.SphereGeometry(0.002, 8, 8), m.tritiumGreen);
  dotL.position.set(-0.0082, 0.055, 0.079);
  const dotR = dotL.clone();
  dotR.position.x = 0.0082;

  slideGroup.add(frontBlade, frontDot, rearSightBase, rearL, rearR, dotL, dotR);
  gun.add(slideGroup);

  // Stationary Barrel & Recoil Guide Rod (Visible when slide kicks back!)
  const barrel = makeBarrelTube(0.009, 0.009, 0.135, 14, m.darkSteel, 0.028, -0.068);
  const guideRod = makeBarrelTube(0.005, 0.005, 0.09, 10, m.steel, 0.012, -0.082);
  gun.add(barrel, guideRod);
  addMuzzleCrown(gun, 0, 0.028, -0.136, 0.009, 0.0052, 0.025, m.steel, m.boreDark);

  // 2. Sculpted Polymer Frame, Beavertail & Under-Barrel Picatinny Rail
  const frame = createSideExtrude([
    [-0.120, -0.022],
    [0.036, -0.022],
    [0.066, -0.012],
    [0.098, 0.006],
    [0.078, 0.009],
    [-0.120, 0.009]
  ], 0.033, m.polymer, { bevelThickness: 0.003, bevelSize: 0.002 });
  gun.add(frame);

  // Under-barrel accessory rail slots
  [-0.080, -0.094, -0.108].forEach((zRail) => {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.004, 0.006), m.darkSteelRelief);
    slot.position.set(0, -0.024, zRail);
    gun.add(slot);
  });

  // Slide stop, takedown lever & mag release button
  const slideStop = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.008, 0.028), m.steelRelief);
  slideStop.position.set(-0.018, 0.004, 0.014);
  const takedown = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.007, 0.010), m.darkSteel);
  takedown.position.set(0, -0.004, -0.036);
  const magRelease = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.009, 0.011), m.knurledSteel);
  magRelease.position.set(0, -0.024, 0.028);
  gun.add(slideStop, takedown, magRelease);

  // 3. Ergonomic Contoured Polymer Grip with Finger Grooves & Flared Magwell
  const grip = createSideExtrude([
    [0.024, -0.018],
    [0.076, -0.018],
    [0.106, -0.130],
    [0.052, -0.136],
    [0.044, -0.085],
    [0.028, -0.042]
  ], 0.032, m.polymer, { bevelThickness: 0.005, bevelSize: 0.0025 });
  gun.add(grip);

  [-0.048, -0.076, -0.104].forEach((yGroove, idx) => {
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.009, 0.012), m.rubberPad);
    groove.position.set(0, yGroove, 0.034 + idx * 0.008);
    groove.rotation.x = 0.28;
    gun.add(groove);
  });

  // Animated Magazine Group
  const magGroup = new THREE.Group();
  const magShaft = createSideExtrude([
    [0.046, -0.050], [0.088, -0.050], [0.102, -0.134], [0.058, -0.134]
  ], 0.024, m.darkSteel, { bevelThickness: 0.001, bevelSize: 0.001 });
  const magBumper = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.013, 0.058), m.darkSteel);
  magBumper.position.set(0, -0.139, 0.079);
  magBumper.rotation.x = 0.22;
  magGroup.add(magShaft, magBumper);
  gun.add(magGroup);

  // 4. Open Trigger Guard & Dual-Blade Safety Trigger
  const triggerGuard = createOpenTriggerGuard(
    [[-0.038, -0.018], [0.030, -0.018], [0.034, -0.058], [-0.030, -0.058]],
    [[-0.028, -0.022], [0.024, -0.022], [0.026, -0.050], [-0.022, -0.050]],
    0.014,
    m.polymer
  );
  const trigger = createCurvedTrigger(0.006, -0.018, 0.024, 0.0055, m.steel);
  const safetyBlade = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.016, 0.005), m.darkSteelRelief);
  safetyBlade.position.set(0, -0.032, 0.009);
  safetyBlade.rotation.x = -0.22;
  gun.add(triggerGuard, trigger, safetyBlade);

  gun.userData.anim = {
    type: 'pistol',
    slideGroup,
    magGroup,
    slideBasePos: slideGroup.position.clone(),
    magBasePos: magGroup.position.clone(),
    kick: 0
  };

  return gun;
}

// =========================================================================
// 5. DESERT EAGLE .50 AE VIEWMODEL
// =========================================================================

export function buildDeagle(m) {
  const gun = new THREE.Group();
  gun.position.set(0.015, 0.015, -0.03);
  gun.rotation.set(0.018, -0.025, -0.015);

  // 1. Fixed Iconic Triangular .50 Caliber Barrel Shroud & Gas Housing (Brushed Chrome)
  const barrelUpper = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.024, 0.165), m.brushedChrome);
  barrelUpper.position.set(0, 0.048, -0.130);
  const barrelLower = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.032, 0.165), m.brushedChrome);
  barrelLower.position.set(0, 0.028, -0.130);
  // Angled chamfer cheeks connecting wide lower barrel to narrow top rib
  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.165), m.brushedChrome);
    cheek.position.set(side * 0.017, 0.042, -0.130);
    cheek.rotation.z = side * 0.42;
    gun.add(cheek);
  });

  // Top Weaver / Picatinny Scope Rail along Barrel Shroud
  gun.add(createPicatinnyRail(0.155, 0.026, 0.062, -0.130, m.brushedChrome, m.chromeRelief));

  // Underside Gas Cylinder Housing & Exposed Bore
  const gasHousing = makeBarrelTube(0.010, 0.010, 0.145, 12, m.steel, 0.008, -0.125);
  gun.add(barrelUpper, barrelLower, gasHousing);
  addMuzzleCrown(gun, 0, 0.036, -0.214, 0.013, 0.0082, 0.045, m.steel, m.boreDark);

  // Recessed Barrel Lightening Flutes
  [-1, 1].forEach((side) => {
    const flute = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.014, 0.130), m.darkSteelRelief);
    flute.position.set(side * 0.0235, 0.028, -0.130);
    gun.add(flute);
  });

  // 2. Animated Rear Open Slide & Bolt Assembly
  const slideGroup = new THREE.Group();
  const rearSlide = createSideExtrude([
    [-0.055, 0.008],
    [0.068, 0.008],
    [0.068, 0.056],
    [-0.048, 0.056],
    [-0.055, 0.042]
  ], 0.046, m.brushedChrome, { bevelThickness: 0.004, bevelSize: 0.002 });

  // Open top ejection cutout & exposed rotating bolt carrier
  const openTop = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.016, 0.072), m.boreDark);
  openTop.position.set(0, 0.051, -0.012);
  const boltHead = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.066), m.steel);
  boltHead.position.set(0, 0.040, -0.012);

  // Rear Slide Serrations & Ambidextrous Safety Wing Levers
  for (let i = 0; i < 6; i++) {
    const serr = new THREE.Mesh(new THREE.BoxGeometry(0.0475, 0.032, 0.0032), m.darkSteelRelief);
    serr.position.set(0, 0.032, 0.022 + i * 0.0072);
    serr.rotation.x = 0.16;
    slideGroup.add(serr);
  }
  [-1, 1].forEach((side) => {
    const safety = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.012, 0.024), m.darkSteelRelief);
    safety.position.set(side * 0.025, 0.044, 0.042);
    slideGroup.add(safety);
  });

  // Rear Target Sight on Slide
  const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.014), m.darkSteel);
  rearSight.position.set(0, 0.064, 0.052);
  const rearDotL = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 6, 6), m.sightWhite);
  rearDotL.position.set(-0.008, 0.066, 0.059);
  const rearDotR = rearDotL.clone();
  rearDotR.position.x = 0.008;
  slideGroup.add(rearSlide, openTop, boltHead, rearSight, rearDotL, rearDotR);
  gun.add(slideGroup);

  // Front Target Blade Sight on Fixed Barrel
  const frontSight = createSideExtrude([
    [-0.205, 0.058], [-0.186, 0.058], [-0.189, 0.072], [-0.200, 0.072]
  ], 0.008, m.darkSteel, { bevelThickness: 0.0008, bevelSize: 0.0006 });
  const frontDot = new THREE.Mesh(new THREE.SphereGeometry(0.002, 8, 8), m.sightRed);
  frontDot.position.set(0, 0.066, -0.188);
  gun.add(frontSight, frontDot);

  // 3. Heavy Brushed Chrome Frame, Beavertail & Animated Cocked Hammer
  const frame = createSideExtrude([
    [-0.175, -0.012],
    [0.035, -0.018],
    [0.076, -0.008],
    [0.106, 0.018],
    [0.082, 0.022],
    [0.055, 0.009],
    [-0.175, 0.009]
  ], 0.042, m.brushedChrome, { bevelThickness: 0.003, bevelSize: 0.002 });

  const hammer = createSideExtrude([
    [0.064, 0.016], [0.082, 0.016], [0.098, 0.044], [0.078, 0.048], [0.068, 0.032]
  ], 0.012, m.darkSteel, { bevelThickness: 0.0012, bevelSize: 0.001 });

  const slideRelease = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.009, 0.030), m.darkSteelRelief);
  slideRelease.position.set(-0.023, 0.004, 0.005);
  gun.add(frame, hammer, slideRelease);

  // 4. Hogue Wrap-Around Rubber Combat Grip + Chrome Medallion + Heavy Mag Basepad
  const grip = createSideExtrude([
    [0.026, -0.014],
    [0.084, -0.014],
    [0.114, -0.150],
    [0.054, -0.158],
    [0.044, -0.092],
    [0.028, -0.044]
  ], 0.042, m.polymer, { bevelThickness: 0.006, bevelSize: 0.003 });
  gun.add(grip);

  [-0.054, -0.086, -0.118].forEach((yGroove, idx) => {
    const fg = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.010, 0.014), m.rubberPad);
    fg.position.set(0, yGroove, 0.036 + idx * 0.008);
    fg.rotation.x = 0.25;
    gun.add(fg);
  });

  [-1, 1].forEach((side) => {
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.0025, 14), m.chromeRelief);
    crest.rotation.z = Math.PI / 2;
    crest.position.set(side * 0.022, -0.082, 0.068);
    gun.add(crest);
  });

  const magGroup = new THREE.Group();
  const magBody = createSideExtrude([
    [0.052, -0.052], [0.096, -0.052], [0.110, -0.156], [0.062, -0.156]
  ], 0.030, m.darkSteel, { bevelThickness: 0.001, bevelSize: 0.001 });
  const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.013, 0.070), m.steel);
  magBase.position.set(0, -0.162, 0.084);
  magBase.rotation.x = 0.20;
  magGroup.add(magBody, magBase);
  gun.add(magGroup);

  // 5. Open Squared Combat Trigger Guard & Target Trigger
  const triggerGuard = createOpenTriggerGuard(
    [[-0.044, -0.014], [0.034, -0.014], [0.036, -0.064], [-0.038, -0.064]],
    [[-0.032, -0.018], [0.026, -0.018], [0.028, -0.055], [-0.028, -0.055]],
    0.016,
    m.brushedChrome
  );
  const trigger = createCurvedTrigger(0.008, -0.016, 0.027, 0.007, m.steel);
  gun.add(triggerGuard, trigger);

  gun.userData.anim = {
    type: 'deagle',
    slideGroup,
    magGroup,
    hammer,
    slideBasePos: slideGroup.position.clone(),
    magBasePos: magGroup.position.clone(),
    kick: 0
  };

  return gun;
}

// =========================================================================
// 6. .357 / .44 MAGNUM REVOLVER VIEWMODEL
// =========================================================================

export function buildRevolver(m) {
  const gun = new THREE.Group();
  gun.position.set(0.015, 0.015, -0.03);
  gun.rotation.set(0.02, -0.025, -0.015);

  // 1. Heavy Full-Underlug Steel Barrel & Ventilated Top Rib
  const barrel = createSideExtrude([
    [-0.252, -0.004],
    [-0.038, -0.004],
    [-0.038, 0.048],
    [-0.252, 0.046]
  ], 0.030, m.steel, { bevelThickness: 0.004, bevelSize: 0.002 });
  const underlug = makeBarrelTube(0.0105, 0.0105, 0.21, 14, m.darkSteel, 0.002, -0.145);
  gun.add(barrel, underlug);
  addMuzzleCrown(gun, 0, 0.028, -0.253, 0.011, 0.0068, 0.035, m.steel, m.boreDark);

  // Ventilated Top Rib with 3 Real Open Cooling Slots
  const ribTop = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.005, 0.214), m.steel);
  ribTop.position.set(0, 0.058, -0.145);
  gun.add(ribTop);
  [-0.048, -0.105, -0.165, -0.228].forEach((zPost) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.018), m.steel);
    post.position.set(0, 0.052, zPost);
    gun.add(post);
  });

  // Ramp Front Sight with Glowing Red Insert
  const frontRamp = createSideExtrude([
    [-0.246, 0.058], [-0.214, 0.058], [-0.222, 0.074], [-0.244, 0.074]
  ], 0.008, m.darkSteel, { bevelThickness: 0.0008, bevelSize: 0.0006 });
  const redInsert = new THREE.Mesh(new THREE.BoxGeometry(0.0086, 0.008, 0.016), m.sightRed);
  redInsert.position.set(0, 0.069, -0.228);
  gun.add(frontRamp, redInsert);

  // 2. Rotating 6-Shot Fluted Cylinder with Visible Brass Cartridges
  const cylinderGroup = new THREE.Group();
  cylinderGroup.position.set(0, 0.016, 0.004);

  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0295, 0.0295, 0.074, 24),
    m.brushedChrome
  );
  cylinder.rotation.x = Math.PI / 2;
  cylinderGroup.add(cylinder);

  for (let f = 0; f < 6; f++) {
    const fluteAngle = ((f + 0.5) / 6) * Math.PI * 2;
    const flute = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0058, 0.0058, 0.056, 10),
      m.darkSteelRelief
    );
    flute.rotation.x = Math.PI / 2;
    flute.position.set(Math.cos(fluteAngle) * 0.029, Math.sin(fluteAngle) * 0.029, 0.002);
    cylinderGroup.add(flute);

    // 6 Chambered .357/.44 Brass Cartridge Rims visible at rear face & bullet tips at front
    const chamberAngle = (f / 6) * Math.PI * 2;
    const cr = 0.0175;
    const cx = Math.cos(chamberAngle) * cr;
    const cy = Math.sin(chamberAngle) * cr;

    const primer = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.004, 12), m.brass);
    primer.rotation.x = Math.PI / 2;
    primer.position.set(cx, cy, 0.0365);
    const bulletTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.005, 10), m.boreDark);
    bulletTip.rotation.x = Math.PI / 2;
    bulletTip.position.set(cx, cy, -0.0365);
    cylinderGroup.add(primer, bulletTip);
  }

  // Center Ejector Rod & Crane Yoke
  const ejectorRod = makeBarrelTube(0.0055, 0.0055, 0.092, 10, m.steel, 0, 0);
  cylinderGroup.add(ejectorRod);
  gun.add(cylinderGroup);

  // 3. Forged Steel Frame, Recoil Shield, Top Strap & Adjustable Rear Sight
  const frameFront = createSideExtrude([
    [-0.044, -0.024], [-0.033, -0.024], [-0.033, 0.052], [-0.044, 0.052]
  ], 0.034, m.steel, { bevelThickness: 0.002, bevelSize: 0.001 });
  const frameBottom = createSideExtrude([
    [-0.040, -0.024], [0.068, -0.024], [0.068, -0.012], [-0.040, -0.012]
  ], 0.034, m.steel, { bevelThickness: 0.002, bevelSize: 0.001 });
  const frameRear = createSideExtrude([
    [0.042, -0.022],
    [0.095, -0.022],
    [0.122, 0.026],
    [0.106, 0.048],
    [0.042, 0.048]
  ], 0.034, m.steel, { bevelThickness: 0.003, bevelSize: 0.002 });
  const topStrap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.145), m.steel);
  topStrap.position.set(0, 0.051, 0.024);

  const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 0.018), m.darkSteel);
  rearSight.position.set(0, 0.059, 0.088);
  const notchL = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.006, 0.014), m.darkSteel);
  notchL.position.set(-0.007, 0.065, 0.088);
  const notchR = notchL.clone();
  notchR.position.x = 0.007;

  // Sculpted Target Hammer Spur (Animated)
  const hammer = createSideExtrude([
    [0.060, 0.026], [0.076, 0.026], [0.092, 0.058], [0.072, 0.060], [0.062, 0.040]
  ], 0.011, m.darkSteel, { bevelThickness: 0.0012, bevelSize: 0.001 });

  // Cylinder Release Thumb Latch & Frame Sideplate Screws
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.014, 0.020), m.knurledSteel);
  latch.position.set(-0.0185, 0.024, 0.056);
  addFastener(gun, 0, 0.004, 0.064, 0.003, 0.037, 'x', m.darkSteel, 10);
  addFastener(gun, 0, -0.010, 0.048, 0.003, 0.037, 'x', m.darkSteel, 10);

  gun.add(frameFront, frameBottom, frameRear, topStrap, rearSight, notchL, notchR, hammer, latch);

  // 4. Sculpted American Walnut Checkered Grip with Brass Medallions
  const grip = createSideExtrude([
    [0.058, -0.020],
    [0.106, -0.016],
    [0.158, -0.128],
    [0.144, -0.146],
    [0.098, -0.142],
    [0.080, -0.094],
    [0.060, -0.046]
  ], 0.034, m.walnut, { bevelThickness: 0.006, bevelSize: 0.0025 });

  [-1, 1].forEach((side) => {
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.0025, 12), m.brass);
    crest.rotation.z = Math.PI / 2;
    crest.position.set(side * 0.018, -0.074, 0.106);
    gun.add(crest);
  });

  const gripCap = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.009, 0.056), m.steel);
  gripCap.position.set(0, -0.146, 0.124);
  gripCap.rotation.x = 0.08;
  gun.add(grip, gripCap);

  // 5. Rounded Open Trigger Guard & Curved Revolver Trigger
  const triggerGuard = createOpenTriggerGuard(
    [[0.006, -0.020], [0.068, -0.020], [0.062, -0.062], [0.014, -0.062]],
    [[0.014, -0.024], [0.060, -0.024], [0.054, -0.054], [0.020, -0.054]],
    0.014,
    m.steel
  );
  const trigger = createCurvedTrigger(0.040, -0.020, 0.025, 0.006, m.brushedChrome);
  gun.add(triggerGuard, trigger);

  gun.userData.anim = {
    type: 'revolver',
    cylinderGroup,
    hammer,
    cylinderAngle: 0,
    targetCylinderAngle: 0,
    kick: 0
  };

  return gun;
}

// =========================================================================
// 7. TACTICAL COMBAT KNIFE VIEWMODEL
// =========================================================================

export function buildKnife(m) {
  const knife = new THREE.Group();

  // 1. Ergonomic Contoured G10 Tactical Handle with Finger Choils
  const handle = createSideExtrude([
    [-0.004, -0.018],
    [0.158, -0.020],
    [0.165, 0.018],
    [-0.004, 0.022]
  ], 0.028, m.g10, { bevelThickness: 0.005, bevelSize: 0.003 });

  // Machined finger grip ridges along handle underside
  for (let i = 0; i < 4; i++) {
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.026, 8), m.rubberPad);
    ridge.rotation.z = Math.PI / 2;
    ridge.position.set(0, -0.021, 0.028 + i * 0.026);
    knife.add(ridge);
  }

  // Torx Retention Pivot & Handle Scale Screws
  [0.028, 0.078, 0.128].forEach((zPin) => {
    addFastener(knife, 0, 0.002, zPin, 0.0045, 0.032, 'x', m.brushedChrome, 6);
  });

  // Steel Pommel & Pyramid Glass Breaker + Lanyard Hole
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.042, 0.020), m.titaniumDark);
  pommel.position.set(0, -0.001, 0.166);
  const breaker = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.016, 4), m.brushedChrome);
  breaker.rotation.x = Math.PI / 2;
  breaker.position.set(0, -0.001, 0.182);
  const lanyardRing = new THREE.Mesh(new THREE.TorusGeometry(0.005, 0.0018, 6, 12), m.steel);
  lanyardRing.rotation.y = Math.PI / 2;
  lanyardRing.position.set(0, -0.014, 0.166);
  knife.add(handle, pommel, breaker, lanyardRing);

  // 2. Sculpted Dual-Quillon Steel Crossguard
  const guard = createSideExtrude([
    [-0.014, -0.038],
    [0.002, -0.036],
    [0.002, 0.038],
    [-0.014, 0.040]
  ], 0.034, m.titaniumDark, { bevelThickness: 0.003, bevelSize: 0.0015 });
  knife.add(guard);

  // 3. Sculpted Clip-Point Tactical Blade with Satin Grind Edge & Fuller Groove
  // Dark Titanium-Nitride Blade Spine Body
  const bladeBody = createSideExtrude([
    [-0.235, -0.004],
    [-0.010, -0.020],
    [-0.010, 0.024],
    [-0.175, 0.024],
    [-0.278, 0.002]
  ], 0.0075, m.titaniumDark, { bevelThickness: 0.0012, bevelSize: 0.001 });

  // Polished Brushed Chrome Razor Cutting Edge (Swept belly to tip)
  const cuttingEdge = createSideExtrude([
    [-0.278, 0.002],
    [-0.228, -0.018],
    [-0.120, -0.024],
    [-0.012, -0.022],
    [-0.012, -0.012],
    [-0.170, -0.012],
    [-0.240, -0.004]
  ], 0.0045, m.brushedChrome, { bevelThickness: 0.0016, bevelSize: 0.0005 });

  // Milled Fuller (Blood Groove) on both flanks
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.0055, 0.132), m.darkSteelRelief);
  fuller.position.set(0, 0.007, -0.105);

  // Spine Jimping / Sawback Teeth
  for (let s = 0; s < 6; s++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.0055, 0.008), m.steelRelief);
    tooth.position.set(0, 0.026, -0.030 - s * 0.018);
    knife.add(tooth);
  }

  knife.add(bladeBody, cuttingEdge, fuller);

  knife.position.set(0.01, 0.045, -0.04);
  knife.rotation.set(0.26, -0.42, 0.52);

  return knife;
}

export function createWeaponViewmodels(materials) {
  return {
    ak47: buildAK47(materials),
    awp: buildAWP(materials),
    shotgun: buildShotgun(materials),
    pistol: buildPistol(materials),
    deagle: buildDeagle(materials),
    revolver: buildRevolver(materials),
    knife: buildKnife(materials)
  };
}
