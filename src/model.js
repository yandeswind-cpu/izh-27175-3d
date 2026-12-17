import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

const BODY_COLORS = [
  { name: 'Калипсо', hex: 0x2f6fa8 },
  { name: 'Черешня', hex: 0x8b1e2d },
  { name: 'Авокадо', hex: 0x5f7a3a },
  { name: 'Белый', hex: 0xe8e5dc },
  { name: 'Серебро', hex: 0xa7acb3 },
  { name: 'Чёрный', hex: 0x2b2b2b },
];

function loadTexture(url) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      resolve(tex);
    }, undefined, reject);
  });
}

function loadObjText(url) {
  return fetch(url).then((r) => r.text());
}

function offsetGeometry(geometry, hinge) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, pos.getX(i) - hinge.x);
    pos.setY(i, pos.getY(i) - hinge.y);
    pos.setZ(i, pos.getZ(i) - hinge.z);
  }
  pos.needsUpdate = true;
}

function groupBounds(meshes) {
  const box = new THREE.Box3();
  meshes.forEach((m) => {
    m.geometry.computeBoundingBox();
    box.union(m.geometry.boundingBox.clone());
  });
  return box;
}

export async function createCar() {
  const car = new THREE.Group();

  const texture = await loadTexture('/models/vaz2105universal.png');
  const text = await loadObjText('/models/vaz2105universal.obj');
  const loader = new OBJLoader();
  const obj = loader.parse(text, '/models/');

  const paintMaterial = new THREE.MeshStandardMaterial({
    map: texture,
    color: BODY_COLORS[0].hex,
    roughness: 0.55,
    metalness: 0.12,
  });

  const lightMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.3,
    metalness: 0.0,
  });

  const byGroup = {};
  obj.children.forEach((child) => {
    const name = child.name || 'core';
    const meshes = [];
    child.traverse((c) => { if (c.isMesh) meshes.push(c); });
    if (meshes.length) byGroup[name] = meshes;
  });

  // Static groups (body + lights).
  Object.keys(byGroup).forEach((name) => {
    if (name.startsWith('$')) return;
    const meshes = byGroup[name];
    meshes.forEach((m) => {
      m.material = name.startsWith('&') ? lightMaterial : paintMaterial;
      m.castShadow = true;
      m.receiveShadow = true;
      car.add(m);
    });
  });

  function makePivot(name, hinge) {
    const meshes = byGroup[name];
    if (!meshes) return null;
    const pivot = new THREE.Group();
    pivot.position.set(hinge.x, hinge.y, hinge.z);
    meshes.forEach((m) => {
      offsetGeometry(m.geometry, hinge);
      m.material = paintMaterial;
      m.castShadow = true;
      m.receiveShadow = true;
      pivot.add(m);
    });
    return pivot;
  }

  const doorLeftFront = makePivot('$door_2', { x: -0.82, y: 0.68, z: 1.82 });
  const doorLeftRear = makePivot('$door_4', { x: -0.75, y: 0.7, z: 0.68 });
  const doorRightFront = makePivot('$door_1', { x: 0.82, y: 0.68, z: 1.82 });
  const doorRightRear = makePivot('$door_3', { x: 0.75, y: 0.7, z: 0.68 });
  const hood = makePivot('$kapot', { x: 0, y: 0.63, z: 2.45 });
  const tailgate = makePivot('$bagazh', { x: 0, y: 1.37, z: -0.85 });

  [doorLeftFront, doorLeftRear, doorRightFront, doorRightRear, hood, tailgate].forEach((p) => { if (p) car.add(p); });

  // Steering wheel pivot.
  const rulMeshes = byGroup['$rul'] || [];
  let rulPivot = null;
  if (rulMeshes.length) {
    const c = groupBounds(rulMeshes).getCenter(new THREE.Vector3());
    rulPivot = new THREE.Group();
    rulPivot.position.copy(c);
    rulMeshes.forEach((m) => {
      offsetGeometry(m.geometry, c);
      m.material = paintMaterial;
      m.castShadow = true;
      rulPivot.add(m);
    });
    car.add(rulPivot);
  }

  // Headlights.
  const leftLight = new THREE.SpotLight(0xfff1c1, 0, 18, 0.55, 0.45, 1.2);
  leftLight.position.set(0.6, 0.5, 3.6);
  leftLight.target.position.set(0.6, 0.2, 8);
  car.add(leftLight, leftLight.target);
  const rightLight = new THREE.SpotLight(0xfff1c1, 0, 18, 0.55, 0.45, 1.2);
  rightLight.position.set(-0.6, 0.5, 3.6);
  rightLight.target.position.set(-0.6, 0.2, 8);
  car.add(rightLight, rightLight.target);

  const lightMeshes = Object.keys(byGroup)
    .filter((n) => n.startsWith('&'))
    .flatMap((n) => byGroup[n]);

  const state = { doorLeft: 0, doorRight: 0, hood: 0, tailgate: 0, headlights: false, drive: false, wheelSpin: 0 };
  const targets = { doorLeft: 0, doorRight: 0, hood: 0, tailgate: 0 };

  function setDoorLeft(open) { targets.doorLeft = open ? -1.2 : 0; state.doorLeft = open ? 1 : 0; }
  function setDoorRight(open) { targets.doorRight = open ? 1.2 : 0; state.doorRight = open ? 1 : 0; }
  function setHood(open) { targets.hood = open ? -1.0 : 0; state.hood = open ? 1 : 0; }
  function setTailgate(open) { targets.tailgate = open ? 1.1 : 0; state.tailgate = open ? 1 : 0; }
  function setHeadlights(on) {
    state.headlights = on;
    leftLight.intensity = on ? 26 : 0;
    rightLight.intensity = on ? 26 : 0;
    lightMeshes.forEach((m) => {
      if (m.material && m.material.emissive) {
        m.material.emissive.setHex(on ? 0xfff1c1 : 0x000000);
        m.material.emissiveIntensity = on ? 1.2 : 0.0;
      }
    });
  }
  function setColor(hex) { paintMaterial.color.setHex(hex); }

  function update(delta) {
    const lerp = 1 - Math.exp(-delta * 7.5);
    if (doorLeftFront) doorLeftFront.rotation.y += (targets.doorLeft - doorLeftFront.rotation.y) * lerp;
    if (doorLeftRear) doorLeftRear.rotation.y += (targets.doorLeft - doorLeftRear.rotation.y) * lerp;
    if (doorRightFront) doorRightFront.rotation.y += (targets.doorRight - doorRightFront.rotation.y) * lerp;
    if (doorRightRear) doorRightRear.rotation.y += (targets.doorRight - doorRightRear.rotation.y) * lerp;
    if (hood) hood.rotation.x += (targets.hood - hood.rotation.x) * lerp;
    if (tailgate) tailgate.rotation.x += (targets.tailgate - tailgate.rotation.x) * lerp;

    if (state.drive) {
      state.wheelSpin += delta * 9;
      car.position.y = Math.sin(performance.now() * 0.004) * 0.012;
      if (rulPivot) rulPivot.rotation.z = Math.sin(performance.now() * 0.006) * 0.4;
    } else {
      state.wheelSpin *= 0.92;
      car.position.y *= 0.9;
      if (rulPivot) rulPivot.rotation.z *= 0.9;
    }
  }

  return {
    group: car,
    state,
    targets,
    paint: paintMaterial,
    colors: BODY_COLORS,
    setDoorLeft,
    setDoorRight,
    setHood,
    setTailgate,
    setHeadlights,
    setColor,
    update,
  };
}
