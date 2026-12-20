import * as THREE from 'three';

// TODO: REPLACE WITH REAL TOOTHLESS PHOTOS.

export interface ToothlessAssembly {
  group: THREE.Group;
  hitBox: THREE.Mesh;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  setDoorsOpen: (open: boolean) => void;
  setHeadlightsOn: (on: boolean) => void;
  updateAnimation: (dt: number) => void;
  dispose: () => void;
}

/**
 * Builds a sleek jet-black Mazda 6 placeholder 3D sedan inspired by the
 * user's reference photo ("Toothless"). Front-facing along +Z.
 * Reused at miniature scale on The Sanctum table and full scale in ToothlessViewerModal.
 */
export function buildToothlessMesh(options?: {
  scale?: number;
  withLightCones?: boolean;
}): ToothlessAssembly {
  // TODO: REPLACE WITH REAL TOOTHLESS PHOTOS.
  const scale = options?.scale ?? 1;
  const withLightCones = options?.withLightCones ?? true;

  const group = new THREE.Group();
  group.name = 'toothless-mazda-placeholder';
  group.scale.setScalar(scale);

  // Materials
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0c10,
    metalness: 0.78,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    metalness: 0.55,
    roughness: 0.42,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde4,
    metalness: 0.94,
    roughness: 0.16,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1520,
    metalness: 0.15,
    roughness: 0.06,
    transparent: true,
    opacity: 0.62,
    reflectivity: 0.9,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111214,
    roughness: 0.88,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x22252b,
    metalness: 0.85,
    roughness: 0.25,
  });

  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x7b8088,
    metalness: 0.7,
    roughness: 0.35,
  });

  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x1c1715,
    roughness: 0.85,
  });

  const seatAccentMat = new THREE.MeshStandardMaterial({
    color: 0x3a020d,
    roughness: 0.75,
  });

  const headlightLensMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8ff,
    emissive: new THREE.Color(0xdbeafe),
    emissiveIntensity: 0.18,
    roughness: 0.15,
    metalness: 0.2,
  });

  const drlRingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xfef9c3),
    emissiveIntensity: 0.12,
    roughness: 0.2,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0x8b111c,
    emissive: new THREE.Color(0xdc2626),
    emissiveIntensity: 0.35,
    roughness: 0.22,
  });

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xe6e6e0,
    roughness: 0.6,
  });

  // --- Car dimensions (meters, centered horizontally, tires grounded at y = 0) ---
  // Total length ~4.80m (z in [-2.4, +2.4]), width ~1.84m (x in [-0.92, +0.92]), height ~1.44m
  const chassisY = 0.26;

  // Lower sculpted underbody floor
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.2, 4.46), darkTrimMat);
  floorPan.position.set(0, chassisY + 0.04, 0);
  floorPan.castShadow = true;
  floorPan.receiveShadow = true;
  group.add(floorPan);

  // Side sculpted body skirts (left & right)
  [-0.86, 0.86].forEach((sx) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 2.95), bodyPaintMat);
    skirt.position.set(sx, chassisY + 0.06, -0.02);
    skirt.castShadow = true;
    group.add(skirt);
  });

  // Front sculpted engine bay + fenders
  const frontBody = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.42, 1.55), bodyPaintMat);
  frontBody.position.set(0, chassisY + 0.32, 1.55);
  frontBody.castShadow = true;
  group.add(frontBody);

  // Sloping glossy hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 1.48), bodyPaintMat);
  hood.position.set(0, chassisY + 0.56, 1.42);
  hood.rotation.x = 0.095;
  hood.castShadow = true;
  group.add(hood);

  // Front bumper lower lip + splitter
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.24, 0.34), bodyPaintMat);
  frontBumper.position.set(0, chassisY + 0.14, 2.24);
  frontBumper.castShadow = true;
  group.add(frontBumper);

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.04, 0.24), darkTrimMat);
  splitter.position.set(0, chassisY + 0.02, 2.34);
  group.add(splitter);

  // Iconic Mazda wide shield front grille
  const grilleHousing = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.28, 0.08), darkTrimMat);
  grilleHousing.position.set(0, chassisY + 0.31, 2.33);
  group.add(grilleHousing);

  // Chrome wing trim wrapping under the grille toward headlights
  const chromeWingBottom = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.032, 0.09), chromeMat);
  chromeWingBottom.position.set(0, chassisY + 0.18, 2.34);
  group.add(chromeWingBottom);

  [-0.56, 0.56].forEach((side) => {
    const wingSide = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.1), chromeMat);
    wingSide.position.set(side * 0.9, chassisY + 0.3, 2.33);
    wingSide.rotation.z = side > 0 ? -0.35 : 0.35;
    group.add(wingSide);
  });

  // Mazda oval emblem center on grille
  const emblemRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.012, 10, 24),
    chromeMat
  );
  emblemRing.position.set(0, chassisY + 0.33, 2.38);
  group.add(emblemRing);

  const emblemV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.016, 0.018), chromeMat);
  emblemV.position.set(0, chassisY + 0.34, 2.38);
  emblemV.rotation.z = 0.38;
  group.add(emblemV);
  const emblemV2 = emblemV.clone();
  emblemV2.rotation.z = -0.38;
  group.add(emblemV2);

  // Front license plate placeholder
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.03), plateMat);
  fPlate.position.set(0, chassisY + 0.14, 2.41);
  group.add(fPlate);

  // Rear quarters + trunk deck
  const rearBody = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.48, 1.32), bodyPaintMat);
  rearBody.position.set(0, chassisY + 0.35, -1.62);
  rearBody.castShadow = true;
  group.add(rearBody);

  const trunkDeck = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 0.78), bodyPaintMat);
  trunkDeck.position.set(0, chassisY + 0.62, -1.78);
  trunkDeck.rotation.x = -0.04;
  trunkDeck.castShadow = true;
  group.add(trunkDeck);

  // Rear lip spoiler
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.045, 0.14), bodyPaintMat);
  spoiler.position.set(0, chassisY + 0.68, -2.14);
  group.add(spoiler);

  // Rear bumper & dual chrome exhaust tips
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.24, 0.28), bodyPaintMat);
  rearBumper.position.set(0, chassisY + 0.16, -2.26);
  group.add(rearBumper);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.18), darkTrimMat);
  diffuser.position.set(0, chassisY + 0.1, -2.31);
  group.add(diffuser);

  [-0.54, 0.54].forEach((ex) => {
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.16, 16),
      chromeMat
    );
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(ex, chassisY + 0.1, -2.36);
    group.add(exhaust);
  });

  // Tail lights + rear chrome bar
  const rearChrome = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.028, 0.05), chromeMat);
  rearChrome.position.set(0, chassisY + 0.5, -2.29);
  group.add(rearChrome);

  [-0.64, 0.64].forEach((tx) => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.08), tailLightMat);
    tail.position.set(tx, chassisY + 0.49, -2.27);
    group.add(tail);
  });

  // Headlights (sleek squinted Mazda housings)
  const headlightLights: THREE.SpotLight[] = [];
  const lightCones: THREE.Mesh[] = [];

  [-0.66, 0.66].forEach((hx) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.2), darkTrimMat);
    housing.position.set(hx, chassisY + 0.4, 2.24);
    housing.rotation.y = hx > 0 ? 0.18 : -0.18;
    group.add(housing);

    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.085, 0.06), headlightLensMat);
    lens.position.set(hx, chassisY + 0.4, 2.33);
    lens.rotation.y = hx > 0 ? 0.18 : -0.18;
    group.add(lens);

    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.07), drlRingMat);
    drl.position.set(hx, chassisY + 0.365, 2.34);
    drl.rotation.y = hx > 0 ? 0.18 : -0.18;
    group.add(drl);

    if (withLightCones) {
      const coneGeo = new THREE.ConeGeometry(0.55, 2.8, 18, 1, true);
      coneGeo.translate(0, -1.4, 0);
      coneGeo.rotateX(-Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(hx, chassisY + 0.38, 2.36);
      cone.rotation.x = 0.12;
      group.add(cone);
      lightCones.push(cone);

      const spot = new THREE.SpotLight(0xfff4d6, 0, 7.5, Math.PI / 5, 0.65, 1.4);
      spot.position.set(hx, chassisY + 0.4, 2.35);
      spot.target.position.set(hx * 0.9, -0.15, 7.0);
      group.add(spot);
      group.add(spot.target);
      headlightLights.push(spot);
    }
  });

  // Cabin Greenhouse & Fastback Roofline
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 1.72), bodyPaintMat);
  roof.position.set(0, chassisY + 1.12, -0.22);
  roof.castShadow = true;
  group.add(roof);

  // Windshield (sloped)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.04, 0.96), glassMat);
  windshield.position.set(0, chassisY + 0.86, 0.86);
  windshield.rotation.x = 0.56;
  group.add(windshield);

  // Rear fastback glass
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.04, 0.94), glassMat);
  rearGlass.position.set(0, chassisY + 0.88, -1.28);
  rearGlass.rotation.x = -0.49;
  group.add(rearGlass);

  // A, B, C pillars (minimal sleek supports)
  [-0.71, 0.71].forEach((px) => {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.09), bodyPaintMat);
    aPillar.position.set(px, chassisY + 0.86, 0.78);
    aPillar.rotation.x = 0.95;
    group.add(aPillar);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.54, 0.1), darkTrimMat);
    bPillar.position.set(px, chassisY + 0.84, -0.24);
    group.add(bPillar);

    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 0.22), bodyPaintMat);
    cPillar.position.set(px, chassisY + 0.84, -1.16);
    cPillar.rotation.x = -0.68;
    group.add(cPillar);

    // Rear fixed quarter window panel
    const rearSideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.82), glassMat);
    rearSideGlass.position.set(px * 0.98, chassisY + 0.82, -0.68);
    group.add(rearSideGlass);

    // Rear door lower fixed body panel (so interior isn't completely open behind front doors)
    const rearDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.88), bodyPaintMat);
    rearDoorPanel.position.set(px * 1.15, chassisY + 0.38, -0.66);
    rearDoorPanel.castShadow = true;
    group.add(rearDoorPanel);
  });

  // Interior Cabin (visible when doors open!)
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.28, 0.46), interiorMat);
  dash.position.set(0, chassisY + 0.54, 0.68);
  group.add(dash);

  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 1.48), interiorMat);
  consoleBox.position.set(0, chassisY + 0.3, -0.02);
  group.add(consoleBox);

  // Steering wheel (right-hand drive for Trinidad)
  const steering = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.02, 8, 20),
    darkTrimMat
  );
  steering.position.set(0.36, chassisY + 0.62, 0.44);
  steering.rotation.x = 0.42;
  group.add(steering);

  // Front & rear seats with subtle Black Baccara burgundy stitching accent
  [-0.38, 0.38].forEach((sx) => {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.48), interiorMat);
    cushion.position.set(sx, chassisY + 0.28, 0.08);
    group.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.12), interiorMat);
    backrest.position.set(sx, chassisY + 0.54, -0.14);
    backrest.rotation.x = -0.18;
    group.add(backrest);

    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.13), seatAccentMat);
    accent.position.set(sx, chassisY + 0.58, -0.14);
    accent.rotation.x = -0.18;
    group.add(accent);
  });

  const rearBench = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 0.48), interiorMat);
  rearBench.position.set(0, chassisY + 0.3, -0.78);
  group.add(rearBench);
  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.52, 0.14), interiorMat);
  rearBack.position.set(0, chassisY + 0.56, -1.04);
  rearBack.rotation.x = -0.16;
  group.add(rearBack);

  // Hinged Front Doors (left & right pivot from front A-pillar edge!)
  const buildFrontDoor = (isRight: boolean) => {
    const sign = isRight ? 1 : -1;
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.85, chassisY + 0.38, 0.78);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.46, 1.02), bodyPaintMat);
    panel.position.set(0, 0, -0.51);
    panel.castShadow = true;
    pivot.add(panel);

    const chromeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 1.0), chromeMat);
    chromeTrim.position.set(sign * 0.055, 0.22, -0.51);
    pivot.add(chromeTrim);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.16), bodyPaintMat);
    handle.position.set(sign * 0.068, 0.12, -0.82);
    pivot.add(handle);

    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.88), glassMat);
    winGlass.position.set(-sign * 0.075, 0.42, -0.52);
    winGlass.rotation.z = sign * 0.18;
    pivot.add(winGlass);

    // Side mirror
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.06), darkTrimMat);
    mirrorStem.position.set(sign * 0.09, 0.24, -0.16);
    pivot.add(mirrorStem);
    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.18), bodyPaintMat);
    mirrorCap.position.set(sign * 0.17, 0.28, -0.19);
    pivot.add(mirrorCap);

    // Inner door card
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.94), interiorMat);
    card.position.set(-sign * 0.05, 0.0, -0.51);
    pivot.add(card);

    return pivot;
  };

  const leftDoorPivot = buildFrontDoor(false);
  const rightDoorPivot = buildFrontDoor(true);
  group.add(leftDoorPivot);
  group.add(rightDoorPivot);

  // Wheels (4 multi-spoke dark alloy rims + rubber tires + brake discs)
  const wheelCoords: Array<[number, number, number]> = [
    [-0.84, 0.34, 1.44],
    [0.84, 0.34, 1.44],
    [-0.84, 0.34, -1.44],
    [0.84, 0.34, -1.44],
  ];

  wheelCoords.forEach(([wx, wy, wz]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wy, wz);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.24, 28),
      tireMat
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.25, 24),
      rimMat
    );
    rim.rotation.z = Math.PI / 2;
    wGroup.add(rim);

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.2, 20),
      brakeMat
    );
    disc.rotation.z = Math.PI / 2;
    wGroup.add(disc);

    // 5 twin alloy spokes on outer face
    const outX = wx > 0 ? 0.125 : -0.125;
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.38, 0.032), rimMat);
      spoke.position.set(outX, 0, 0);
      spoke.rotation.x = ang;
      wGroup.add(spoke);
    }

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.265, 16),
      chromeMat
    );
    cap.rotation.z = Math.PI / 2;
    wGroup.add(cap);

    group.add(wGroup);
  });

  // Invisible generous raycast hitbox for table clicking
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 1.55, 4.95),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.set(0, 0.78, 0);
  hitBox.userData = { action: 'toothless', label: 'Toothless (Mazda)' };
  group.add(hitBox);

  // Interactive Animation State
  let targetDoorAngle = 0;
  let currentDoorAngle = 0;
  let headlightsOn = false;

  const setDoorsOpen = (open: boolean) => {
    targetDoorAngle = open ? 0.92 : 0;
  };

  const setHeadlightsOn = (on: boolean) => {
    headlightsOn = on;
    headlightLensMat.emissiveIntensity = on ? 2.8 : 0.18;
    drlRingMat.emissiveIntensity = on ? 3.2 : 0.12;
    tailLightMat.emissiveIntensity = on ? 1.45 : 0.35;
    headlightLights.forEach((l) => {
      l.intensity = on ? 3.2 : 0;
    });
    lightCones.forEach((c) => {
      (c.material as THREE.MeshBasicMaterial).opacity = on ? 0.14 : 0;
    });
  };

  const updateAnimation = (dt: number) => {
    const step = Math.min(1, dt * 6.5);
    currentDoorAngle += (targetDoorAngle - currentDoorAngle) * step;
    // Left door swings out negative Y, right door swings out positive Y
    leftDoorPivot.rotation.y = -currentDoorAngle;
    rightDoorPivot.rotation.y = currentDoorAngle;
    if (headlightsOn) {
      lightCones.forEach((c) => {
        (c.material as THREE.MeshBasicMaterial).opacity = 0.13 + Math.sin(performance.now() * 0.002) * 0.015;
      });
    }
  };

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
  };

  return {
    group,
    hitBox,
    leftDoorPivot,
    rightDoorPivot,
    setDoorsOpen,
    setHeadlightsOn,
    updateAnimation,
    dispose,
  };
}
