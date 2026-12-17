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

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide, ...opts });
}

function partitionGeometry(geometry, tests) {
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  const idx = geometry.index;
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const buckets = {};
  tests.forEach((t) => { buckets[t.name] = []; });
  buckets.body = [];

  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const cx = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3;
    const cy = (pos.getY(i0) + pos.getY(i1) + pos.getY(i2)) / 3;
    const cz = (pos.getZ(i0) + pos.getZ(i1) + pos.getZ(i2)) / 3;
    let bucket = 'body';
    for (const test of tests) {
      if (test.pred(cx, cy, cz)) { bucket = test.name; break; }
    }
    buckets[bucket].push([i0, i1, i2]);
  }

  const result = {};
  for (const name of Object.keys(buckets)) {
    const tris = buckets[name];
    const positions = [];
    const normals = [];
    const uvs = [];
    const indexMap = new Map();
    const indices = [];
    tris.forEach(([a, b, c]) => {
      [a, b, c].forEach((vi) => {
        if (!indexMap.has(vi)) {
          indexMap.set(vi, positions.length / 3);
          positions.push(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
          if (nor) normals.push(nor.getX(vi), nor.getY(vi), nor.getZ(vi));
          if (uv) uvs.push(uv.getX(vi), uv.getY(vi));
        }
        indices.push(indexMap.get(vi));
      });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (normals.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    if (uvs.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeBoundingBox();
    result[name] = g;
  }
  return result;
}

export async function createCar() {
  const loader = new FBXLoader();
  const fbx = await new Promise((resolve, reject) => {
    loader.load('./IZH-2715.fbx', resolve, undefined, reject);
  });

  const car = fbx;
  car.name = 'IZH-2715';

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

  const hasTex = !!albedoTex;
  const bodyMaterial = makeMat(hasTex ? 0xffffff : BODY_COLORS[0].hex, {
    map: albedoTex,
    metalnessMap: metalnessTex,
    roughnessMap: roughnessTex,
    metalness: metalnessTex ? 1.0 : 0.1,
    roughness: roughnessTex ? 1.0 : 0.5,
  });

  let bodyMesh = null;
  const wheels = [];
  car.traverse((o) => {
    if (!o.isMesh) return;
    if (/cylinder/i.test(o.name)) wheels.push(o);
    else if (!bodyMesh) bodyMesh = o;
  });

  const geometry = bodyMesh.geometry;
  geometry.computeBoundingBox();

  const tests = [
    { name: 'doorLeft', pred: (x, y, z) => x < -0.72 && z > -0.4 && z < 1.15 && y > -0.35 },
    { name: 'doorRight', pred: (x, y, z) => x > 0.72 && z > -0.4 && z < 1.15 && y > -0.35 },
    { name: 'hood', pred: (x, y, z) => z > 1.0 && y > 0.22 && y < 0.45 },
    { name: 'tailgate', pred: (x, y, z) => z < -1.6 && y > -0.4 && Math.abs(x) < 0.9 },
    { name: 'headlight', pred: (x, y, z) => z > 1.85 && y > 0.05 && y < 0.65 && Math.abs(x) > 0.25 && Math.abs(x) < 0.9 },
  ];

  const parts = partitionGeometry(geometry, tests);

  bodyMesh.parent.remove(bodyMesh);

  const group = new THREE.Group();
  group.name = 'IZH-2715';

  function addPart(name, geom, pivot, rotAxis, mat) {
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const g = new THREE.Group();
    g.position.copy(pivot);
    mesh.position.sub(pivot);
    g.add(mesh);
    group.add(g);
    return { mesh, pivot: g, axis: rotAxis };
  }

  const bodyMeshNew = new THREE.Mesh(parts.body, bodyMaterial);
  bodyMeshNew.castShadow = true;
  bodyMeshNew.receiveShadow = true;
  bodyMeshNew.frustumCulled = false;
  group.add(bodyMeshNew);

  const leftDoorPivot = new THREE.Vector3(-0.95, 0.1, 0.35);
  const rightDoorPivot = new THREE.Vector3(0.95, 0.1, 0.35);
  const hoodPivot = new THREE.Vector3(0, 0.95, 0.9);
  const tailgatePivot = new THREE.Vector3(0, 0.85, -2.0);

  const doorLeft = addPart('doorLeft', parts.doorLeft, leftDoorPivot, 'y', bodyMaterial);
  const doorRight = addPart('doorRight', parts.doorRight, rightDoorPivot, 'y', bodyMaterial);
  const hood = addPart('hood', parts.hood, hoodPivot, 'x', bodyMaterial);
  const tailgate = addPart('tailgate', parts.tailgate, tailgatePivot, 'x', bodyMaterial);

  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 1.0, roughness: 0.2, metalness: 0.1, side: THREE.DoubleSide });
  const headlight = new THREE.Mesh(parts.headlight, headlightMat);
  headlight.castShadow = true;
  headlight.receiveShadow = true;
  headlight.frustumCulled = false;
  group.add(headlight);

  const wheelMeshes = [];
  wheels.forEach((w) => {
    w.material = new THREE.MeshStandardMaterial({ color: WHEEL_COLOR, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide });
    w.frustumCulled = false;
    group.add(w);
    wheelMeshes.push(w);
  });

  const box = new THREE.Box3().setFromObject(group);
  const minY = box.min.y;
  group.position.y -= minY;

  const state = { doorLeft: 0, doorRight: 0, hood: 0, tailgate: 0, headlights: false, drive: false, wheelSpin: 0 };
  const targets = { doorLeft: 0, doorRight: 0, hood: 0, tailgate: 0 };

  function setDoorLeft(open) { targets.doorLeft = open ? 1 : 0; state.doorLeft = open ? 1 : 0; }
  function setDoorRight(open) { targets.doorRight = open ? 1 : 0; state.doorRight = open ? 1 : 0; }
  function setHood(open) { targets.hood = open ? 1 : 0; state.hood = open ? 1 : 0; }
  function setTailgate(open) { targets.tailgate = open ? 1 : 0; state.tailgate = open ? 1 : 0; }
  function setHeadlights(on) {
    state.headlights = on;
    headlightMat.emissive.setHex(on ? 0xffee88 : 0x000000);
    headlightMat.emissiveIntensity = on ? 1.0 : 0.0;
  }
  let currentColor = hasTex ? 0xffffff : BODY_COLORS[0].hex;
  function setColor(hex) {
    currentColor = hex;
    bodyMaterial.color.setHex(hex);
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

  const baseY = group.position.y;
  function update(delta) {
    const speed = 4;
    const ld = doorLeft.pivot.rotation;
    const targetLd = targets.doorLeft ? -1.1 : 0;
    ld.y += (targetLd - ld.y) * Math.min(1, delta * speed);
    const rd = doorRight.pivot.rotation;
    const targetRd = targets.doorRight ? 1.1 : 0;
    rd.y += (targetRd - rd.y) * Math.min(1, delta * speed);

    const h = hood.pivot.rotation;
    const targetH = targets.hood ? -1.0 : 0;
    h.x += (targetH - h.x) * Math.min(1, delta * speed);

    const tg = tailgate.pivot.rotation;
    const targetTg = targets.tailgate ? 1.0 : 0;
    tg.x += (targetTg - tg.x) * Math.min(1, delta * speed);

    if (state.drive) {
      state.wheelSpin += delta * 9;
      group.position.y = baseY + Math.sin(performance.now() * 0.004) * 0.012;
    } else {
      state.wheelSpin *= 0.92;
      group.position.y = baseY;
    }
    wheelMeshes.forEach((w) => { w.rotation.x = state.wheelSpin; });
  }

  return {
    group,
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