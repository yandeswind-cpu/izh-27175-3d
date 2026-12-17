import * as THREE from 'three';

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
const GLASS_COLOR = 0x1a2a3a;
const LIGHT_COLOR = 0xfff1c1;
const GRILLE_COLOR = 0x0a0a0a;

function box(w, h, d, material, cast = true, receive = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

function cyl(r, height, material, segs = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, height, segs), material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export async function createCar() {
  const car = new THREE.Group();

  const baseColor = BODY_COLORS[0].hex;
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.55, metalness: 0.12 });
  const paintMaterials = [bodyMaterial];

  const glassMaterial = new THREE.MeshStandardMaterial({
    color: GLASS_COLOR,
    roughness: 0.1,
    metalness: 0.0,
    transparent: true,
    opacity: 0.55,
  });
  const wheelMaterial = new THREE.MeshStandardMaterial({ color: WHEEL_COLOR, roughness: 0.8, metalness: 0.05 });
  const hubMaterial = new THREE.MeshStandardMaterial({ color: HUB_COLOR, roughness: 0.35, metalness: 0.5 });
  const lightMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.3 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7, metalness: 0.1 });
  const grilleMat = new THREE.MeshStandardMaterial({ color: GRILLE_COLOR, roughness: 0.6, metalness: 0.2 });

  const wheels = [];
  const hubs = [];

  // Chassis
  const chassis = box(1.5, 0.18, 4.0, blackMat);
  chassis.position.set(0, 0.25, 0.1);
  car.add(chassis);

  // Body (single boxy van body)
  const body = box(1.55, 1.5, 4.0, bodyMaterial);
  body.position.set(0, 1.0, 0.1);
  car.add(body);

  // Roof
  const roof = box(1.62, 0.12, 4.05, bodyMaterial);
  roof.position.set(0, 1.8, 0.1);
  car.add(roof);

  // Hood (short front hood, animated)
  const hoodMesh = box(1.45, 0.16, 0.6, bodyMaterial);
  const hoodHinge = { x: 0, y: 0.78, z: 1.9 };
  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(hoodHinge.x, hoodHinge.y, hoodHinge.z);
  {
    const pos = hoodMesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setX(i, pos.getX(i) - hoodHinge.x);
      pos.setY(i, pos.getY(i) - hoodHinge.y);
      pos.setZ(i, pos.getZ(i) - hoodHinge.z);
    }
    pos.needsUpdate = true;
  }
  hoodPivot.add(hoodMesh);
  car.add(hoodPivot);

  // Windshield
  const windshield = box(1.35, 0.55, 0.08, glassMaterial);
  windshield.position.set(0, 1.45, 1.95);
  windshield.rotation.x = -0.4;
  car.add(windshield);

  // Side windows (cab)
  const winL = box(0.06, 0.45, 1.0, glassMaterial);
  winL.position.set(-0.79, 1.35, 1.4);
  car.add(winL);
  const winR = box(0.06, 0.45, 1.0, glassMaterial);
  winR.position.set(0.79, 1.35, 1.4);
  car.add(winR);

  // Door handles
  const handleL = box(0.06, 0.04, 0.18, blackMat);
  handleL.position.set(-0.79, 1.0, 1.3);
  car.add(handleL);
  const handleR = box(0.06, 0.04, 0.18, blackMat);
  handleR.position.set(0.79, 1.0, 1.3);
  car.add(handleR);

  // Front doors (animated)
  function makeDoor(side) {
    const s = side === 'left' ? -1 : 1;
    const doorMesh = box(0.08, 1.1, 0.9, bodyMaterial);
    const hinge = { x: s * 0.78, y: 1.0, z: 1.6 };
    const pivot = new THREE.Group();
    pivot.position.set(hinge.x, hinge.y, hinge.z);
    {
      const pos = doorMesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setX(i, pos.getX(i) - hinge.x);
        pos.setY(i, pos.getY(i) - hinge.y);
        pos.setZ(i, pos.getZ(i) - hinge.z);
      }
      pos.needsUpdate = true;
    }
    pivot.add(doorMesh);
    const dw = box(0.06, 0.4, 0.6, glassMaterial);
    dw.position.set(s * 0.02, 0.25, -0.05);
    doorMesh.add(dw);
    return pivot;
  }
  const doorLeftPivot = makeDoor('left');
  const doorRightPivot = makeDoor('right');
  car.add(doorLeftPivot, doorRightPivot);

  // Rear door (animated, single tailgate lifting)
  const tailMesh = box(1.5, 1.5, 0.08, bodyMaterial);
  const tailHinge = { x: 0, y: 1.8, z: -1.9 };
  const tailPivot = new THREE.Group();
  tailPivot.position.set(tailHinge.x, tailHinge.y, tailHinge.z);
  {
    const pos = tailMesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setX(i, pos.getX(i) - tailHinge.x);
      pos.setY(i, pos.getY(i) - tailHinge.y);
      pos.setZ(i, pos.getZ(i) - tailHinge.z);
    }
    pos.needsUpdate = true;
  }
  tailPivot.add(tailMesh);
  const tailWin = box(1.2, 0.4, 0.06, glassMaterial);
  tailWin.position.set(0, -0.4, 0.05);
  tailMesh.add(tailWin);
  car.add(tailPivot);

  // Wheels
  const wheelPositions = [
    [-0.72, 0.3, 1.6],
    [0.72, 0.3, 1.6],
    [-0.72, 0.3, -1.4],
    [0.72, 0.3, -1.4],
  ];
  wheelPositions.forEach((p) => {
    const w = cyl(0.32, 0.22, wheelMaterial);
    w.rotation.z = Math.PI / 2;
    w.position.set(p[0], p[1], p[2]);
    car.add(w);
    wheels.push(w);
    const hub = cyl(0.12, 0.24, hubMaterial);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(p[0], p[1], p[2]);
    car.add(hub);
    hubs.push(hub);
  });

  // Bumpers
  const frontBumper = box(1.6, 0.18, 0.18, blackMat);
  frontBumper.position.set(0, 0.32, 2.1);
  car.add(frontBumper);
  const rearBumper = box(1.6, 0.18, 0.18, blackMat);
  rearBumper.position.set(0, 0.32, -1.95);
  car.add(rearBumper);

  // Grille
  const grille = box(0.9, 0.22, 0.06, grilleMat);
  grille.position.set(0, 0.62, 2.1);
  car.add(grille);

  // Headlights
  const hlL = box(0.18, 0.18, 0.06, lightMaterial);
  hlL.position.set(-0.55, 0.62, 2.1);
  car.add(hlL);
  const hlR = box(0.18, 0.18, 0.06, lightMaterial);
  hlR.position.set(0.55, 0.62, 2.1);
  car.add(hlR);

  const leftLight = new THREE.SpotLight(LIGHT_COLOR, 0, 18, 0.55, 0.45, 1.2);
  leftLight.position.set(-0.55, 0.62, 2.15);
  leftLight.target.position.set(-0.55, 0.3, 7);
  car.add(leftLight, leftLight.target);
  const rightLight = new THREE.SpotLight(LIGHT_COLOR, 0, 18, 0.55, 0.45, 1.2);
  rightLight.position.set(0.55, 0.62, 2.15);
  rightLight.target.position.set(0.55, 0.3, 7);
  car.add(rightLight, rightLight.target);

  // Taillights
  const tlL = box(0.18, 0.1, 0.06, lightMaterial);
  tlL.position.set(-0.62, 0.55, -1.98);
  car.add(tlL);
  const tlR = box(0.18, 0.1, 0.06, lightMaterial);
  tlR.position.set(0.62, 0.55, -1.98);
  car.add(tlR);

  const lightMeshes = [hlL, hlR, tlL, tlR];

  // Steering wheel
  const rulMesh = cyl(0.18, 0.04, blackMat);
  rulMesh.rotation.x = Math.PI / 2;
  const rulPivot = new THREE.Group();
  rulPivot.position.set(0.35, 1.0, 1.5);
  rulMesh.position.set(0, 0, 0);
  rulPivot.add(rulMesh);
  car.add(rulPivot);

  const state = { doorLeft: 0, doorRight: 0, hood: 0, tailgate: 0, headlights: false, drive: false, wheelSpin: 0 };
  const targets = { doorLeft: 0, doorRight: 0, hood: 0, tailgate: 0 };

  function setDoorLeft(open) { targets.doorLeft = open ? -1.1 : 0; state.doorLeft = open ? 1 : 0; }
  function setDoorRight(open) { targets.doorRight = open ? 1.1 : 0; state.doorRight = open ? 1 : 0; }
  function setHood(open) { targets.hood = open ? -1.0 : 0; state.hood = open ? 1 : 0; }
  function setTailgate(open) { targets.tailgate = open ? 1.2 : 0; state.tailgate = open ? 1 : 0; }
  function setHeadlights(on) {
    state.headlights = on;
    leftLight.intensity = on ? 26 : 0;
    rightLight.intensity = on ? 26 : 0;
    lightMeshes.forEach((m) => {
      if (m.material && m.material.emissive) {
        m.material.emissive.setHex(on ? LIGHT_COLOR : 0x000000);
        m.material.emissiveIntensity = on ? 1.2 : 0.0;
      }
    });
  }
  function setColor(hex) { paintMaterials.forEach((m) => { m.color.setHex(hex); }); }

  function update(delta) {
    const lerp = 1 - Math.exp(-delta * 7.5);
    if (doorLeftPivot) doorLeftPivot.rotation.y += (targets.doorLeft - doorLeftPivot.rotation.y) * lerp;
    if (doorRightPivot) doorRightPivot.rotation.y += (targets.doorRight - doorRightPivot.rotation.y) * lerp;
    if (hoodPivot) hoodPivot.rotation.x += (targets.hood - hoodPivot.rotation.x) * lerp;
    if (tailPivot) tailPivot.rotation.x += (targets.tailgate - tailPivot.rotation.x) * lerp;

    if (state.drive) {
      state.wheelSpin += delta * 9;
      car.position.y = Math.sin(performance.now() * 0.004) * 0.012;
      if (rulPivot) rulPivot.rotation.z = Math.sin(performance.now() * 0.006) * 0.4;
    } else {
      state.wheelSpin *= 0.92;
      car.position.y *= 0.9;
      if (rulPivot) rulPivot.rotation.z *= 0.9;
    }
    wheels.forEach((w) => { w.rotation.x = state.wheelSpin; });
    hubs.forEach((h) => { h.rotation.x = state.wheelSpin; });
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
