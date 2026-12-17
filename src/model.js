import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { TGALoader } from 'three/examples/jsm/loaders/TGALoader.js';

const BODY_COLORS = [
  { name: 'Калипсо', hex: 0x2f6fa8 },
  { name: 'Черешня', hex: 0x8b1e2d },
  { name: 'Авокадо', hex: 0x5f7a3a },
  { name: 'Белый', hex: 0xe8e5dc },
  { name: 'Серебро', hex: 0xa7acb3 },
  { name: 'Чёрный', hex: 0x2b2b2b },
];

const WHEEL_COLOR = 0x1a1a1a;
const GLASS_COLOR = 0x1a2a3a;
const LIGHT_COLOR = 0xfff1c1;
const RED_LIGHT = 0xaa2222;

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide, ...opts });
}

function bucket() { return { pos: [], nor: [], uv: [] }; }

function classify(cx, cy, cz, nx, ny, nz) {
  // Front end.
  if (cz > 1.6) {
    if (cy > -0.15 && cy < 0.35 && Math.abs(cx) > 0.2 && Math.abs(cx) < 0.55) return 'light';
    return 'black';
  }
  // Rear end lights.
  if (cz < -1.75) {
    if (cy > 0.35 && cy < 0.7) return 'redlight';
  }
  // Glass: mid height, vertical-ish faces in window regions.
  if (cy > 0.85 && cy < 1.25 && Math.abs(ny) < 0.45) {
    if (Math.abs(cx) > 0.55 || cz > 1.4 || cz < -1.2) return 'glass';
  }
  return 'body';
}

export async function createCar() {
  const loader = new FBXLoader();
  const fbx = await new Promise((resolve, reject) => {
    loader.load('./IZH-2715.fbx', resolve, undefined, reject);
  });

  const car = fbx;
  car.name = 'IZH-2715';

  const baseColor = BODY_COLORS[0].hex;
  const bodyMaterial = makeMat(baseColor);

  // Load optional TGA textures (albedo/metalness/roughness).
  const tgaLoader = new TGALoader();
  const loadTga = (url) => new Promise((resolve) => { tgaLoader.load(url, resolve, undefined, () => resolve(null)); });
  const [albedoTex, metalnessTex, roughnessTex] = await Promise.all([
    loadTga('./IZH-2715_albedo.tga'),
    loadTga('./IZH-2715_metalness.tga'),
    loadTga('./IZH-2715_roughness.tga'),
  ]);
  function configureTex(tex, srgb) {
    if (!tex) return;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  }
  configureTex(albedoTex, true);
  configureTex(metalnessTex, false);
  configureTex(roughnessTex, false);

  bodyMaterial.map = albedoTex;
  bodyMaterial.metalnessMap = metalnessTex;
  bodyMaterial.roughnessMap = roughnessTex;
  bodyMaterial.metalness = metalnessTex ? 1.0 : 0.1;
  bodyMaterial.roughness = roughnessTex ? 1.0 : 0.5;
  bodyMaterial.needsUpdate = true;
  const glassMaterial = makeMat(GLASS_COLOR, { transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.0 });
  const lightMaterial = makeMat(0xffffff, { emissive: 0x000000, emissiveIntensity: 0 });
  const redLightMaterial = makeMat(RED_LIGHT, { emissive: 0x330000, emissiveIntensity: 0.4 });
  const blackMaterial = makeMat(0x1a1a1a, { roughness: 0.7, metalness: 0.1 });
  const paintMaterials = [bodyMaterial];

  const wheels = [];

  const oldBody = car.children[0];
  oldBody.traverse((o) => {
    if (o.isMesh && /cylinder/i.test(o.name)) {
      o.material = new THREE.MeshStandardMaterial({ color: WHEEL_COLOR, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide });
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
      wheels.push(o);
    }
  });

  const wheelObjects = oldBody.children.filter((c) => /cylinder/i.test(c.name));
  wheelObjects.forEach((w) => { oldBody.remove(w); car.add(w); });

  const buckets = {
    body: bucket(),
    glass: bucket(),
    light: bucket(),
    redlight: bucket(),
    black: bucket(),
  };

  const geom = oldBody.geometry;
  const pos = geom.attributes.position;
  const nor = geom.attributes.normal;
  const uv = geom.attributes.uv;

  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    let nx = 0, ny = 0, nz = 0;
    if (nor) {
      for (let k = 0; k < 3; k++) {
        nx += nor.getX(i + k); ny += nor.getY(i + k); nz += nor.getZ(i + k);
      }
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
    }
    const key = classify(cx, cy, cz, nx, ny, nz);
    const b = buckets[key] || buckets.body;
    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      b.pos.push(pos.getX(idx), pos.getY(idx), pos.getZ(idx));
      if (nor) b.nor.push(nor.getX(idx), nor.getY(idx), nor.getZ(idx));
      if (uv) b.uv.push(uv.getX(idx), uv.getY(idx));
    }
  }

  const bucketMaterials = {
    body: bodyMaterial,
    glass: glassMaterial,
    light: lightMaterial,
    redlight: redLightMaterial,
    black: blackMaterial,
  };

  Object.keys(buckets).forEach((key) => {
    const b = buckets[key];
    if (b.pos.length === 0) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    if (b.nor.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    if (b.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    const m = new THREE.Mesh(g, bucketMaterials[key]);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    car.add(m);
  });

  car.remove(oldBody);

  const box = new THREE.Box3().setFromObject(car);
  const minY = box.min.y;
  car.position.y -= minY;

  const state = { doorLeft: 0, doorRight: 0, hood: 0, tailgate: 0, headlights: false, drive: false, wheelSpin: 0 };
  const targets = { doorLeft: 0, doorRight: 0, hood: 0, tailgate: 0 };

  function setDoorLeft(open) { targets.doorLeft = open ? 1 : 0; state.doorLeft = open ? 1 : 0; }
  function setDoorRight(open) { targets.doorRight = open ? 1 : 0; state.doorRight = open ? 1 : 0; }
  function setHood(open) { targets.hood = open ? 1 : 0; state.hood = open ? 1 : 0; }
  function setTailgate(open) { targets.tailgate = open ? 1 : 0; state.tailgate = open ? 1 : 0; }
  function setHeadlights(on) {
    state.headlights = on;
    lightMaterial.emissive.setHex(on ? LIGHT_COLOR : 0x000000);
    lightMaterial.emissiveIntensity = on ? 1.2 : 0.0;
    redLightMaterial.emissiveIntensity = on ? 0.8 : 0.4;
  }
  let currentColor = baseColor;
  function setColor(hex) {
    currentColor = hex;
    paintMaterials.forEach((m) => { m.color.setHex(hex); });
  }
  function setTextureMode(mode) {
    if (mode === 'pbr') {
      bodyMaterial.map = albedoTex;
      bodyMaterial.metalnessMap = metalnessTex;
      bodyMaterial.roughnessMap = roughnessTex;
      bodyMaterial.color.setHex(currentColor);
    } else if (mode === 'albedo') {
      bodyMaterial.map = albedoTex;
      bodyMaterial.metalnessMap = null;
      bodyMaterial.roughnessMap = null;
      bodyMaterial.color.setHex(currentColor);
    } else if (mode === 'metalness') {
      bodyMaterial.map = metalnessTex;
      bodyMaterial.metalnessMap = null;
      bodyMaterial.roughnessMap = null;
      bodyMaterial.color.setHex(0xffffff);
    } else if (mode === 'roughness') {
      bodyMaterial.map = roughnessTex;
      bodyMaterial.metalnessMap = null;
      bodyMaterial.roughnessMap = null;
      bodyMaterial.color.setHex(0xffffff);
    }
    bodyMaterial.needsUpdate = true;
  }

  const baseY = -minY;
  function update(delta) {
    if (state.drive) {
      state.wheelSpin += delta * 9;
      car.position.y = baseY + Math.sin(performance.now() * 0.004) * 0.012;
    } else {
      state.wheelSpin *= 0.92;
      car.position.y = baseY;
    }
    wheels.forEach((w) => { w.rotation.x = state.wheelSpin; });
  }

  return {
    group: car,
    state,
    targets,
    paint: bodyMaterial,
    colors: BODY_COLORS,
    setDoorLeft,
    setDoorRight,
    setHood,
    setTailgate,
    setHeadlights,
    setColor,
    setTextureMode,
    update,
  };
}