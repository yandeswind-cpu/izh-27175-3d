import * as THREE from 'three';

const BODY_COLORS = [
  { name: 'Калипсо', hex: 0x2f6fa8 },
  { name: 'Черешня', hex: 0x8b1e2d },
  { name: 'Авокадо', hex: 0x5f7a3a },
  { name: 'Белый', hex: 0xe8e5dc },
  { name: 'Серебро', hex: 0xa7acb3 },
  { name: 'Чёрный', hex: 0x2b2b2b },
];

function makeMaterial(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    metalness: options.metalness ?? 0.12,
    roughness: options.roughness ?? 0.55,
    ...options,
  });
}

function box(w, h, d, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function hingeGroup(hingeX, hingeY, hingeZ, mesh, offsetX, offsetY, offsetZ) {
  const group = new THREE.Group();
  group.position.set(hingeX, hingeY, hingeZ);
  mesh.position.set(offsetX, offsetY, offsetZ);
  group.add(mesh);
  return group;
}

export function createCar() {
  const car = new THREE.Group();
  const paint = makeMaterial(BODY_COLORS[0].hex, { metalness: 0.18, roughness: 0.42 });

  const black = makeMaterial(0x1f2328, { metalness: 0.05, roughness: 0.82 });
  const dark = makeMaterial(0x262b31, { metalness: 0.08, roughness: 0.78 });
  const chrome = makeMaterial(0xcfd4da, { metalness: 0.85, roughness: 0.22 });
  const glass = makeMaterial(0x8fb7d9, { metalness: 0.05, roughness: 0.08, transparent: true, opacity: 0.38 });
  const tireMat = makeMaterial(0x111316, { metalness: 0.0, roughness: 0.95 });
  const rimMat = makeMaterial(0xb8bec6, { metalness: 0.7, roughness: 0.28 });
  const lightWhite = makeMaterial(0xf7f7f2, { metalness: 0.0, roughness: 0.2, emissive: 0x000000, emissiveIntensity: 0 });
  const lightRed = makeMaterial(0xb32626, { metalness: 0.0, roughness: 0.35, emissive: 0x330000, emissiveIntensity: 0.15 });
  const lightAmber = makeMaterial(0xd99a1f, { metalness: 0.0, roughness: 0.35, emissive: 0x221200, emissiveIntensity: 0.12 });

  // Chassis and floor.
  car.add(box(3.85, 0.12, 1.42, black, 0, 0.42, 0));
  car.add(box(1.15, 0.18, 1.3, dark, 1.25, 0.34, 0));
  car.add(box(2.35, 0.18, 1.3, dark, -0.95, 0.34, 0));

  // Front section: VAZ-2104 inspired cab.
  car.add(box(0.18, 0.24, 1.48, black, 2.02, 0.48, 0));
  car.add(box(1.2, 0.12, 1.4, paint, 1.32, 0.78, 0));
  car.add(box(0.72, 0.16, 1.36, paint, 0.42, 0.82, 0));
  car.add(box(0.12, 0.38, 1.05, black, 2.12, 0.72, 0));
  car.add(box(0.08, 0.14, 0.28, lightWhite, 2.12, 0.72, 0.42));
  car.add(box(0.08, 0.14, 0.28, lightWhite, 2.12, 0.72, -0.42));
  car.add(box(0.08, 0.1, 0.22, lightAmber, 2.12, 0.86, 0.62));
  car.add(box(0.08, 0.1, 0.22, lightAmber, 2.12, 0.86, -0.62));

  // Front fenders and A-pillar area.
  car.add(box(1.0, 0.22, 0.24, paint, 1.25, 0.62, 0.7));
  car.add(box(1.0, 0.22, 0.24, paint, 1.25, 0.62, -0.7));
  car.add(box(0.14, 0.72, 0.16, paint, 0.95, 1.0, 0.62));
  car.add(box(0.14, 0.72, 0.16, paint, 0.95, 1.0, -0.62));
  car.add(box(0.16, 0.72, 1.32, glass, 0.95, 1.05, 0, 0, 0, 0));

  // Cab roof.
  car.add(box(1.65, 0.12, 1.42, paint, 0.42, 1.34, 0));
  car.add(box(0.18, 0.62, 1.38, glass, 0.12, 1.02, 0));

  // Interior hints.
  car.add(box(0.75, 0.12, 1.18, dark, 0.72, 0.68, 0));
  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 20), chrome);
  steering.position.set(0.86, 0.86, 0.34);
  steering.rotation.y = 0.55;
  steering.castShadow = true;
  car.add(steering);
  car.add(box(0.45, 0.35, 0.45, dark, 0.45, 0.62, 0.35));
  car.add(box(0.45, 0.35, 0.45, dark, 0.45, 0.62, -0.35));

  // Cargo box.
  car.add(box(2.45, 0.14, 1.48, paint, -0.98, 0.62, 0));
  car.add(box(2.45, 0.95, 0.12, paint, -0.98, 1.12, 0.74));
  car.add(box(2.45, 0.95, 0.12, paint, -0.98, 1.12, -0.74));
  car.add(box(0.12, 0.95, 1.48, paint, -2.15, 1.12, 0));
  car.add(box(0.12, 0.95, 1.48, paint, 0.2, 1.12, 0));
  car.add(box(2.45, 0.12, 1.48, paint, -0.98, 1.62, 0));

  // Side moldings.
  car.add(box(3.9, 0.07, 0.05, black, 0, 0.58, 0.76));
  car.add(box(3.9, 0.07, 0.05, black, 0, 0.58, -0.76));

  // Rear bumper and lights.
  car.add(box(0.18, 0.2, 1.55, black, -2.25, 0.46, 0));
  car.add(box(0.1, 0.2, 0.3, lightRed, -2.18, 1.05, 0.55));
  car.add(box(0.1, 0.2, 0.3, lightRed, -2.18, 1.05, -0.55));
  car.add(box(0.1, 0.12, 0.2, lightAmber, -2.18, 0.82, 0.55));
  car.add(box(0.1, 0.12, 0.2, lightAmber, -2.18, 0.82, -0.55));

  // Wheels.
  const wheelMeshes = [];
  const wheelPositions = [
    { x: 1.35, z: 0.68, front: true },
    { x: 1.35, z: -0.68, front: true },
    { x: -1.35, z: 0.66, front: false },
    { x: -1.35, z: -0.66, front: false },
  ];

  wheelPositions.forEach((pos) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(pos.x, 0.31, pos.z);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.17, 24), tireMat);
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    tire.receiveShadow = true;

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.18, 16), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.castShadow = true;

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.19, 12), chrome);
    cap.rotation.x = Math.PI / 2;

    wheelGroup.add(tire, rim, cap);
    car.add(wheelGroup);
    wheelMeshes.push({ group: wheelGroup, tire, rim, cap, front: pos.front });

    // Simple fender suggestion.
    car.add(box(0.35, 0.12, 0.24, paint, pos.x, 0.62, pos.z > 0 ? pos.z + 0.08 : pos.z - 0.08));
  });

  // Axles.
  car.add(box(2.75, 0.06, 0.06, dark, 0, 0.31, 0.68));
  car.add(box(2.75, 0.06, 0.06, dark, 0, 0.31, -0.68));

  // Doors.
  const leftDoorMesh = box(0.95, 0.86, 0.09, paint, -0.475, 0, 0);
  const leftDoor = hingeGroup(0.98, 0.86, -0.74, leftDoorMesh, -0.475, 0, 0);
  car.add(leftDoor);

  const rightDoorMesh = box(0.95, 0.86, 0.09, paint, -0.475, 0, 0);
  const rightDoor = hingeGroup(0.98, 0.86, 0.74, rightDoorMesh, -0.475, 0, 0);
  car.add(rightDoor);

  // Window strips on doors.
  leftDoorMesh.add(box(0.72, 0.32, 0.02, glass, -0.05, 0.22, -0.06));
  rightDoorMesh.add(box(0.72, 0.32, 0.02, glass, -0.05, 0.22, 0.06));

  // Hood.
  const hoodMesh = box(1.25, 0.1, 1.38, paint, 0.625, 0, 0);
  const hood = hingeGroup(0.0, 0.84, 0, hoodMesh, 0.625, 0, 0);
  car.add(hood);

  // Tailgate / rear hatch.
  const tailgateMesh = box(0.1, 0.98, 1.42, paint, 0, -0.49, 0);
  const tailgate = hingeGroup(-2.1, 1.62, 0, tailgateMesh, 0, -0.49, 0);
  car.add(tailgate);

  // Headlights as emissive meshes.
  const headlightMeshes = [car.children.find((c) => c.position?.x === 2.12 && c.position?.z === 0.42), car.children.find((c) => c.position?.x === 2.12 && c.position?.z === -0.42)].filter(Boolean);

  // Spotlights.
  const leftLight = new THREE.SpotLight(0xfff1c1, 0, 18, 0.55, 0.45, 1.2);
  leftLight.position.set(2.15, 0.72, 0.42);
  leftLight.target.position.set(6, 0.2, 0.42);
  car.add(leftLight, leftLight.target);

  const rightLight = new THREE.SpotLight(0xfff1c1, 0, 18, 0.55, 0.45, 1.2);
  rightLight.position.set(2.15, 0.72, -0.42);
  rightLight.target.position.set(6, 0.2, -0.42);
  car.add(rightLight, rightLight.target);

  const state = {
    doorLeft: 0,
    doorRight: 0,
    hood: 0,
    tailgate: 0,
    headlights: false,
    drive: false,
    wheelSpin: 0,
  };

  const targets = {
    doorLeft: 0,
    doorRight: 0,
    hood: 0,
    tailgate: 0,
  };

  function setDoorLeft(open) {
    targets.doorLeft = open ? -1.18 : 0;
    state.doorLeft = open ? 1 : 0;
  }
  function setDoorRight(open) {
    targets.doorRight = open ? 1.18 : 0;
    state.doorRight = open ? 1 : 0;
  }
  function setHood(open) {
    targets.hood = open ? -1.05 : 0;
    state.hood = open ? 1 : 0;
  }
  function setTailgate(open) {
    targets.tailgate = open ? 1.25 : 0;
    state.tailgate = open ? 1 : 0;
  }
  function setHeadlights(on) {
    state.headlights = on;
    leftLight.intensity = on ? 26 : 0;
    rightLight.intensity = on ? 26 : 0;
    headlightMeshes.forEach((mesh) => {
      mesh.material.emissive.setHex(on ? 0xfff1c1 : 0x000000);
      mesh.material.emissiveIntensity = on ? 1.6 : 0;
    });
    lightRed.emissiveIntensity = on ? 0.45 : 0.15;
  }
  function setColor(hex) {
    paint.color.setHex(hex);
  }

  function update(delta) {
    const lerp = 1 - Math.exp(-delta * 7.5);
    leftDoor.rotation.y += (targets.doorLeft - leftDoor.rotation.y) * lerp;
    rightDoor.rotation.y += (targets.doorRight - rightDoor.rotation.y) * lerp;
    hood.rotation.x += (targets.hood - hood.rotation.x) * lerp;
    tailgate.rotation.x += (targets.tailgate - tailgate.rotation.x) * lerp;

    if (state.drive) {
      state.wheelSpin += delta * 9;
      const bob = Math.sin(performance.now() * 0.004) * 0.012;
      car.position.y = bob;
    } else {
      state.wheelSpin *= 0.92;
      car.position.y *= 0.9;
    }

    wheelMeshes.forEach((wheel) => {
      wheel.tire.rotation.x = Math.PI / 2 + state.wheelSpin;
      wheel.rim.rotation.x = Math.PI / 2 + state.wheelSpin;
      wheel.cap.rotation.x = Math.PI / 2 + state.wheelSpin;
    });
  }

  return {
    group: car,
    state,
    targets,
    wheelMeshes,
    headlightMeshes,
    paint,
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
