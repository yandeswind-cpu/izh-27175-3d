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

  // Load the full Bumper437 papercraft reference once, then crop it into the
  // individual parts (body side, roof, rear, hood, small panel, wheel) so each
  // part of the model gets its own texture instead of the whole sheet.
  const refUrl = `${import.meta.env.BASE_URL || '/'}models/izh27175-bumper437.jpg`;
  let refImage = null;
  try {
    refImage = await new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('ref image failed'));
      img.src = refUrl;
    });
  } catch (e) {
    refImage = null;
  }

  function cropTexture(x, y, w, h) {
    if (!refImage) return null;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(refImage, x, y, w, h, 0, 0, w, h);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  const baseColor = BODY_COLORS[0].hex;
  function paintMat(tex) {
    const m = new THREE.MeshStandardMaterial({
      color: tex ? 0xffffff : baseColor,
      roughness: 0.55,
      metalness: 0.12,
    });
    if (tex) { m.map = tex; m.needsUpdate = true; }
    return m;
  }

  // Crop regions (x, y, w, h) taken from the connected-components analysis.
  const bodySideTex = cropTexture(8, 132, 318, 258);
  const roofTex = cropTexture(327, 113, 97, 148);
  const rearTex = cropTexture(347, 304, 123, 103);
  const hoodTex = cropTexture(440, 106, 121, 113);
  const panelTex = cropTexture(443, 235, 115, 46);
  const wheelTex = cropTexture(32, 3, 136, 98);

  const bodySideMat = paintMat(bodySideTex);
  const roofMat = paintMat(roofTex);
  const rearMat = paintMat(rearTex);
  const hoodMat = paintMat(hoodTex);
  const panelMat = paintMat(panelTex);
  const paintMaterials = [bodySideMat, roofMat, rearMat, hoodMat, panelMat];

  const glassMaterial = new THREE.MeshStandardMaterial({
    color: GLASS_COLOR,
    roughness: 0.1,
    metalness: 0.0,
    transparent: true,
    opacity: 0.55,
  });
  const wheelMaterial = new THREE.MeshStandardMaterial({ color: wheelTex ? 0xffffff : WHEEL_COLOR, roughness: 0.8, metalness: 0.05 });
  if (wheelTex) { wheelMaterial.map = wheelTex; wheelMaterial.needsUpdate = true; }
  const hubMaterial = new THREE.MeshStandardMaterial({ color: HUB_COLOR, roughness: 0.35, metalness: 0.5 });
  const lightMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.3 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7, metalness: 0.1 });
  const grilleMat = new THREE.MeshStandardMaterial({ color: GRILLE_COLOR, roughness: 0.6, metalness: 0.2 });

  const wheels = [];
  const hubs = [];

  // Chassis
  const chassis = box(1.5, 0.18, 3.9, blackMat);
  chassis.position.set(0, 0.25, 0.1);
  car.add(chassis);

  // Cab body
  const cab = box(1.5, 0.85, 1.5, bodySideMat);
  cab.position.set(0, 0.85, 0.9);
  car.add(cab);

  // Roof
  const roof = box(1.55, 0.12, 1.55, roofMat);
  roof.position.set(0, 1.33, 0.9);
  car.add(roof);

  // Hood
  const hoodMesh = box(1.45, 0.16, 0.9, hoodMat);
  const hoodHinge = { x: 0, y: 0.78, z: 1.6 };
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
  windshield.position.set(0, 1.05, 1.62);
  windshield.rotation.x = -0.35;
  car.add(windshield);

  // Rear window (cab)
  const rearWindow = box(1.35, 0.45, 0.08, glassMaterial);
  rearWindow.position.set(0, 1.05, 0.18);
  car.add(rearWindow);

  // Side windows
  const winL = box(0.06, 0.4, 1.0, glassMaterial);
  winL.position.set(-0.76, 1.05, 0.8);
  car.add(winL);
  const winR = box(0.06, 0.4, 1.0, glassMaterial);
  winR.position.set(0.76, 1.05, 0.8);
  car.add(winR);

  // Door handles (small boxes on cab sides)
  const handleL = box(0.06, 0.04, 0.18, blackMat);
  handleL.position.set(-0.79, 0.85, 1.0);
  car.add(handleL);
  const handleR = box(0.06, 0.04, 0.18, blackMat);
  handleR.position.set(0.79, 0.85, 1.0);
  car.add(handleR);

  // Gas cap (small box on right rear of cab)
  const gasCap = box(0.06, 0.06, 0.06, blackMat);
  gasCap.position.set(0.79, 0.7, 0.4);
  car.add(gasCap);

  // Bed floor
  const bedFloor = box(1.5, 0.1, 1.8, bodySideMat);
  bedFloor.position.set(0, 0.45, -1.0);
  car.add(bedFloor);

  // Bed sides
  const bedLeft = box(0.08, 0.35, 1.8, bodySideMat);
  bedLeft.position.set(-0.74, 0.68, -1.0);
  car.add(bedLeft);
  const bedRight = box(0.08, 0.35, 1.8, bodySideMat);
  bedRight.position.set(0.74, 0.68, -1.0);
  car.add(bedRight);
  const bedFront = box(1.5, 0.35, 0.08, bodySideMat);
  bedFront.position.set(0, 0.68, -0.12);
  car.add(bedFront);

  // Ribbed reinforcement bars on bed floor
  for (let i = 0; i < 3; i++) {
    const rib = box(1.4, 0.04, 0.06, bodySideMat);
    rib.position.set(0, 0.52, -0.4 - i * 0.55);
    car.add(rib);
  }

  // Tailgate (animated)
  const tailMesh = box(1.5, 0.35, 0.08, rearMat);
  const tailHinge = { x: 0, y: 0.83, z: -1.9 };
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
  car.add(tailPivot);

  // Rear doors (cargo) with window
  const rearDoorL = box(0.06, 0.45, 0.85, rearMat);
  rearDoorL.position.set(-0.4, 0.78, -1.85);
  car.add(rearDoorL);
  const rearDoorR = box(0.06, 0.45, 0.85, rearMat);
  rearDoorR.position.set(0.4, 0.78, -1.85);
  car.add(rearDoorR);
  const rearDoorWinL = box(0.04, 0.25, 0.5, glassMaterial);
  rearDoorWinL.position.set(-0.42, 0.85, -1.85);
  car.add(rearDoorWinL);
  const rearDoorWinR = box(0.04, 0.25, 0.5, glassMaterial);
  rearDoorWinR.position.set(0.42, 0.85, -1.85);
  car.add(rearDoorWinR);

  // License plate recess (rear)
  const plate = box(0.45, 0.12, 0.04, blackMat);
  plate.position.set(0, 0.4, -1.92);
  car.add(plate);

  // Doors (animated) - front doors on cab
  function makeDoor(side) {
    const s = side === 'left' ? -1 : 1;
    const doorMesh = box(0.08, 0.8, 0.62, bodySideMat);
    const hinge = { x: s * 0.75, y: 0.85, z: 1.55 };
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
    return pivot;
  }
  const doorLeftPivot = makeDoor('left');
  const doorRightPivot = makeDoor('right');
  car.add(doorLeftPivot, doorRightPivot);

  // Wheels
  const wheelPositions = [
    [-0.72, 0.3, 1.55],
    [0.72, 0.3, 1.55],
    [-0.72, 0.3, -1.35],
    [0.72, 0.3, -1.35],
  ];
  wheelPositions.forEach((p) => {
    const w = cyl(0.32, 0.22, wheelMaterial);
    w.rotation.z = Math.PI / 2;
    w.position.set(p[0], p[1], p[2]);
    car.add(w);
    wheels.push(w);
    // Hub
    const hub = cyl(0.12, 0.24, hubMaterial);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(p[0], p[1], p[2]);
    car.add(hub);
    hubs.push(hub);
  });

  // Bumpers
  const frontBumper = box(1.6, 0.18, 0.18, blackMat);
  frontBumper.position.set(0, 0.32, 2.0);
  car.add(frontBumper);
  const rearBumper = box(1.6, 0.18, 0.18, blackMat);
  rearBumper.position.set(0, 0.32, -1.95);
  car.add(rearBumper);

  // Grille (black, between headlights)
  const grille = box(0.7, 0.22, 0.06, grilleMat);
  grille.position.set(0, 0.6, 2.0);
  car.add(grille);

  // Headlights (square)
  const hlL = box(0.18, 0.18, 0.06, lightMaterial);
  hlL.position.set(-0.55, 0.62, 2.0);
  car.add(hlL);
  const hlR = box(0.18, 0.18, 0.06, lightMaterial);
  hlR.position.set(0.55, 0.62, 2.0);
  car.add(hlR);

  const leftLight = new THREE.SpotLight(LIGHT_COLOR, 0, 18, 0.55, 0.45, 1.2);
  leftLight.position.set(-0.55, 0.62, 2.05);
  leftLight.target.position.set(-0.55, 0.3, 7);
  car.add(leftLight, leftLight.target);
  const rightLight = new THREE.SpotLight(LIGHT_COLOR, 0, 18, 0.55, 0.45, 1.2);
  rightLight.position.set(0.55, 0.62, 2.05);
  rightLight.target.position.set(0.55, 0.3, 7);
  car.add(rightLight, rightLight.target);

  // Taillights (at rear corners)
  const tlL = box(0.18, 0.1, 0.06, lightMaterial);
  tlL.position.set(-0.62, 0.55, -1.95);
  car.add(tlL);
  const tlR = box(0.18, 0.1, 0.06, lightMaterial);
  tlR.position.set(0.62, 0.55, -1.95);
  car.add(tlR);

  const lightMeshes = [hlL, hlR, tlL, tlR];

  // Steering wheel (simple)
  const rulMesh = cyl(0.18, 0.04, blackMat);
  rulMesh.rotation.x = Math.PI / 2;
  const rulPivot = new THREE.Group();
  rulPivot.position.set(0.35, 0.95, 1.25);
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
    paint: bodySideMat,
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
