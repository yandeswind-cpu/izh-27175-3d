import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

const BODY_COLORS = [
  { name: 'Калипсо', hex: 0x2f6fa8 },
  { name: 'Черешня', hex: 0x8b1e2d },
  { name: 'Авокадо', hex: 0x5f7a3a },
  { name: 'Белый', hex: 0xe8e5dc },
  { name: 'Серебро', hex: 0xa7acb3 },
  { name: 'Чёрный', hex: 0x2b2b2b },
];

const WHEEL_COLOR = 0x1a1a1a;
const HUB_COLOR = 0x9aa0a6;
const LIGHT_COLOR = 0xfff1c1;

export async function createCar() {
  const loader = new FBXLoader();
  const fbx = await new Promise((resolve, reject) => {
    loader.load('./IZH-2715.fbx', resolve, undefined, reject);
  });

  const car = fbx;
  car.name = 'IZH-2715';

  // Materials.
  const baseColor = BODY_COLORS[0].hex;
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.55, metalness: 0.12, side: THREE.DoubleSide });
  const paintMaterials = [bodyMaterial];
  const wheelMaterial = new THREE.MeshStandardMaterial({ color: WHEEL_COLOR, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide });

  const wheels = [];

  // Replace materials, collect wheels, enable shadows.
  car.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;
      if (/cylinder/i.test(obj.name)) {
        obj.material = wheelMaterial;
        wheels.push(obj);
      } else {
        obj.material = bodyMaterial;
      }
    }
  });

  // Sit the model on the ground.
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
  }
  function setColor(hex) { paintMaterials.forEach((m) => { m.color.setHex(hex); }); }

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
    update,
  };
}
