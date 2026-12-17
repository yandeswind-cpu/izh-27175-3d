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

function rotatePoint(p, hinge, axis, angle) {
  const v = p.clone().sub(hinge);
  if (axis === 'y') {
    const c = Math.cos(angle), s = Math.sin(angle);
    const x = v.x * c + v.z * s;
    const z = -v.x * s + v.z * c;
    v.x = x; v.z = z;
  } else if (axis === 'x') {
    const c = Math.cos(angle), s = Math.sin(angle);
    const y = v.y * c - v.z * s;
    const z = v.y * s + v.z * c;
    v.y = y; v.z = z;
  }
  return v.add(hinge);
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

  const geometry = bodyMesh.geometry.clone();
  geometry.computeBoundingBox();
  const pos = geometry.attributes.position;

  const regions = [
    { name: 'doorLeft', pred: (x, y, z) => x < -0.72 && z > -0.4 && z < 1.15 && y > -0.35, hinge: new THREE.Vector3(-0.95, 0.1, 0.35), axis: 'y', angle: -1.1 },
    { name: 'doorRight', pred: (x, y, z) => x > 0.72 && z > -0.4 && z < 1.15 && y > -0.35, hinge: new THREE.Vector3(0.95, 0.1, 0.35), axis: 'y', angle: 1.1 },
    { name: 'hood', pred: (x, y, z) => z > 1.0 && y > 0.22 && y < 0.45, hinge: new THREE.Vector3(0, 0.95, 0.9), axis: 'x', angle: -1.0 },
    { name: 'tailgate', pred: (x, y, z) => z < -1.6 && y > -0.4 && Math.abs(x) < 0.9, hinge: new THREE.Vector3(0, 0.85, -2.0), axis: 'x', angle: 1.0 },
  ];

  const morphTargets = regions.map((r) => {
    const arr = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (r.pred(x, y, z)) {
        const p = new THREE.Vector3(x, y, z);
        const rp = rotatePoint(p, r.hinge, r.axis, r.angle);
        arr[i * 3] = rp.x;
        arr[i * 3 + 1] = rp.y;
        arr[i * 3 + 2] = rp.z;
      } else {
        arr[i * 3] = x;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = z;
      }
    }
    return new THREE.Float32BufferAttribute(arr, 3);
  });

  geometry.morphAttributes.position = morphTargets;

  const bodyMeshNew = new THREE.Mesh(geometry, bodyMaterial);
  bodyMeshNew.castShadow = true;
  bodyMeshNew.receiveShadow = true;
  bodyMeshNew.frustumCulled = false;

  const group = new THREE.Group();
  group.name = 'IZH-2715';
  group.add(bodyMeshNew);

  const headlightPred = (x, y, z) => z > 1.85 && y > 0.05 && y < 0.65 && Math.abs(x) > 0.25 && Math.abs(x) < 0.9;
  const origPos = bodyMesh.geometry.attributes.position;
  const origIdx = bodyMesh.geometry.index;
  const triCount = origIdx ? origIdx.count / 3 : origPos.count / 3;
  const hlPositions = [], hlNormals = [], hlUvs = [], hlIndices = [];
  const hlIndexMap = new Map();
  for (let t = 0; t < triCount; t++) {
    const i0 = origIdx ? origIdx.getX(t * 3) : t * 3;
    const i1 = origIdx ? origIdx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = origIdx ? origIdx.getX(t * 3 + 2) : t * 3 + 2;
    const cx = (origPos.getX(i0) + origPos.getX(i1) + origPos.getX(i2)) / 3;
    const cy = (origPos.getY(i0) + origPos.getY(i1) + origPos.getY(i2)) / 3;
    const cz = (origPos.getZ(i0) + origPos.getZ(i1) + origPos.getZ(i2)) / 3;
    if (!headlightPred(cx, cy, cz)) continue;
    [i0, i1, i2].forEach((vi) => {
      if (!hlIndexMap.has(vi)) {
        hlIndexMap.set(vi, hlPositions.length / 3);
        hlPositions.push(origPos.getX(vi), origPos.getY(vi), origPos.getZ(vi));
        const nor = bodyMesh.geometry.attributes.normal;
        const uv = bodyMesh.geometry.attributes.uv;
        if (nor) hlNormals.push(nor.getX(vi), nor.getY(vi), nor.getZ(vi));
        if (uv) hlUvs.push(uv.getX(vi), uv.getY(vi));
      }
      hlIndices.push(hlIndexMap.get(vi));
    });
  }
  let headlightMesh = null;
  if (hlPositions.length) {
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(hlPositions, 3));
    if (hlNormals.length) hg.setAttribute('normal', new THREE.Float32BufferAttribute(hlNormals, 3));
    if (hlUvs.length) hg.setAttribute('uv', new THREE.Float32BufferAttribute(hlUvs, 2));
    hg.setIndex(hlIndices);
    const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0.0, roughness: 0.2, metalness: 0.1, side: THREE.DoubleSide });
    headlightMesh = new THREE.Mesh(hg, headlightMat);
    headlightMesh.castShadow = true;
    headlightMesh.receiveShadow = true;
    headlightMesh.frustumCulled = false;
    group.add(headlightMesh);
  }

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
    if (headlightMesh) {
      headlightMesh.material.emissive.setHex(on ? 0xffee88 : 0x000000);
      headlightMesh.material.emissiveIntensity = on ? 1.0 : 0.0;
    }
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

  const influences = bodyMeshNew.morphTargetInfluences;
  const baseY = group.position.y;
  function update(delta) {
    const speed = 4;
    const targetVals = [targets.doorLeft ? 1 : 0, targets.doorRight ? 1 : 0, targets.hood ? 1 : 0, targets.tailgate ? 1 : 0];
    for (let i = 0; i < targetVals.length; i++) {
      influences[i] += (targetVals[i] - influences[i]) * Math.min(1, delta * speed);
    }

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