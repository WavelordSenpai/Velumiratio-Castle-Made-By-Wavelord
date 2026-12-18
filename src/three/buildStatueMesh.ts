import * as THREE from 'three';

export interface ViolinStatueAssembly {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  marbleMat: THREE.MeshStandardMaterial;
  violinGlowMat: THREE.MeshPhysicalMaterial;
  notePtsGeo: THREE.BufferGeometry;
  notePtsMat: THREE.PointsMaterial;
  dispose: () => void;
}

const Y_UP = new THREE.Vector3(0, 1, 0);

function createCarraraMarbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F3F0E9';
  ctx.fillRect(0, 0, 512, 512);

  // Delicate luminous Carrara marble veining
  for (let v = 0; v < 22; v++) {
    ctx.strokeStyle =
      v % 3 === 0 ? 'rgba(175, 168, 156, 0.24)' : 'rgba(205, 198, 188, 0.2)';
    ctx.lineWidth = 1 + (v % 3);
    ctx.beginPath();
    let x = (v * 47) % 512;
    let y = 0;
    ctx.moveTo(x, y);
    while (y < 512) {
      y += 32;
      x += Math.sin(y * 0.035 + v) * 26;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createEngravedPlaqueTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ECE7DC';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#C9A338';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 228, 228);
  ctx.strokeStyle = 'rgba(145, 114, 34, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, 204, 204);

  // Engraved Gold W Monogram
  ctx.strokeStyle = '#B88918';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 74);
  ctx.lineTo(94, 152);
  ctx.lineTo(128, 100);
  ctx.lineTo(162, 152);
  ctx.lineTo(192, 74);
  ctx.stroke();

  ctx.fillStyle = '#8F6A16';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('VELUMIRATIO', 128, 198);
  ctx.font = 'italic 12px Georgia, serif';
  ctx.fillText('Musa Fidelis', 128, 218);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWingGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.06, 0.24, 0.26, 0.44, 0.44, 0.52);
  shape.bezierCurveTo(0.38, 0.34, 0.32, 0.20, 0.28, 0.08);
  shape.bezierCurveTo(0.24, -0.08, 0.16, -0.22, 0.06, -0.34);
  shape.bezierCurveTo(0.02, -0.22, 0.0, -0.10, 0, 0);

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 16,
  });
}

function createViolinBodyGeometry(): THREE.ExtrudeGeometry {
  const v = new THREE.Shape();
  v.moveTo(0, -0.165);
  v.bezierCurveTo(0.088, -0.165, 0.104, -0.085, 0.084, -0.045);
  v.bezierCurveTo(0.042, -0.015, 0.042, 0.025, 0.068, 0.055);
  v.bezierCurveTo(0.086, 0.092, 0.072, 0.145, 0, 0.145);
  v.bezierCurveTo(-0.072, 0.145, -0.086, 0.092, -0.068, 0.055);
  v.bezierCurveTo(-0.042, 0.025, -0.042, -0.015, -0.084, -0.045);
  v.bezierCurveTo(-0.104, -0.085, -0.088, -0.165, 0, -0.165);

  return new THREE.ExtrudeGeometry(v, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 18,
  });
}

export function buildViolinStatueMesh(maxAnisotropy = 4): ViolinStatueAssembly {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const group = new THREE.Group();

  const marbleTex = track(createCarraraMarbleTexture());
  marbleTex.anisotropy = Math.min(4, maxAnisotropy);
  const plaqueTex = track(createEngravedPlaqueTexture());
  plaqueTex.anisotropy = Math.min(4, maxAnisotropy);

  const marbleMat = track(
    new THREE.MeshStandardMaterial({
      map: marbleTex,
      color: 0xf7f4ed,
      roughness: 0.34,
      metalness: 0.04,
      emissive: 0xd4af37,
      emissiveIntensity: 0.0,
    })
  );

  const goldMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9b343,
      metalness: 0.94,
      roughness: 0.18,
      clearcoat: 0.3,
    })
  );

  const violinGlowMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x8f3a12,
      roughness: 0.18,
      metalness: 0.12,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      emissive: 0xe6a832,
      emissiveIntensity: 0.04,
    })
  );

  const ebonyMat = track(
    new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.36, metalness: 0.08 })
  );

  const plaqueMat = track(
    new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.32,
      metalness: 0.12,
      emissive: 0xd4af37,
      emissiveIntensity: 0.05,
    })
  );

  // Helper: mathematically connect two exact 3D points with a tapered solid marble limb (zero gaps!)
  const connectSegment = (
    parent: THREE.Object3D,
    pStart: THREE.Vector3,
    pEnd: THREE.Vector3,
    rStart: number,
    rEnd: number,
    mat: THREE.Material
  ) => {
    const dir = new THREE.Vector3().subVectors(pEnd, pStart);
    const len = dir.length();
    if (len < 1e-4) return;
    // Overlap slightly by +0.012m at each end so joint transitions look like carved continuous marble
    const mesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(rEnd, rStart, len + 0.012, 14)),
      mat
    );
    mesh.position.copy(pStart).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(Y_UP, dir.clone().normalize());
    mesh.castShadow = true;
    parent.add(mesh);
  };

  // 1. MARBLE PEDESTAL WITH GOLD W ENGRAVED PLAQUE (y = 0.0 -> 0.88m)
  const plinthBottom = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.10, 0.92)), marbleMat);
  plinthBottom.position.y = 0.05;
  plinthBottom.castShadow = true;
  plinthBottom.receiveShadow = true;
  group.add(plinthBottom);

  const plinthStep = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.08, 0.76)), marbleMat);
  plinthStep.position.y = 0.14;
  group.add(plinthStep);

  const pedestalShaft = new THREE.Mesh(track(new THREE.BoxGeometry(0.60, 0.54, 0.60)), marbleMat);
  pedestalShaft.position.y = 0.45;
  pedestalShaft.castShadow = true;
  pedestalShaft.receiveShadow = true;
  group.add(pedestalShaft);

  [
    [-0.29, -0.29],
    [0.29, -0.29],
    [-0.29, 0.29],
    [0.29, 0.29],
  ].forEach(([px, pz]) => {
    const pil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.54, 10)), marbleMat);
    pil.position.set(px, 0.45, pz);
    group.add(pil);
  });

  const plaquePanel = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.42, 0.03)), plaqueMat);
  plaquePanel.position.set(0, 0.45, 0.305);
  group.add(plaquePanel);

  const pedestalGoldBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.66, 0.035, 0.66)), goldMat);
  pedestalGoldBand.position.y = 0.74;
  group.add(pedestalGoldBand);

  const pedestalCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.78, 0.10, 0.78)), marbleMat);
  pedestalCap.position.y = 0.81;
  pedestalCap.castShadow = true;
  group.add(pedestalCap);

  const figureBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.35, 0.06, 24)), marbleMat);
  figureBase.position.y = 0.89;
  group.add(figureBase);

  // 2. ROMAN LADY / ANGEL FIGURE (y = 0.92m -> 2.40m, one solid unified sculpture)
  const figure = new THREE.Group();
  figure.position.y = 0.92;

  // Flowing Fluted Classical Gown Skirt
  const skirtPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.27, 0.0),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.20, 0.38),
    new THREE.Vector2(0.175, 0.64),
    new THREE.Vector2(0.135, 0.82),
    new THREE.Vector2(0.0, 0.82),
  ];
  const skirtMesh = new THREE.Mesh(track(new THREE.LatheGeometry(skirtPoints, 28)), marbleMat);
  skirtMesh.castShadow = true;
  figure.add(skirtMesh);

  for (let f = 0; f < 10; f++) {
    const ang = (f / 10) * Math.PI * 2;
    const fold = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.032, 0.80, 8)), marbleMat);
    fold.position.set(Math.sin(ang) * 0.195, 0.41, Math.cos(ang) * 0.195);
    fold.rotation.z = -Math.sin(ang) * 0.09;
    fold.rotation.x = Math.cos(ang) * 0.09;
    figure.add(fold);
  }

  [-0.075, 0.075].forEach((fx, idx) => {
    const foot = new THREE.Mesh(track(new THREE.SphereGeometry(0.042, 10, 10)), marbleMat);
    foot.scale.set(0.85, 0.55, 1.5);
    foot.position.set(fx, 0.024, idx === 0 ? 0.21 : 0.17);
    figure.add(foot);
  });

  // Sculpted Torso, Bust & Shoulders (solid continuous profile from y=0.79 into neck y=1.20)
  const torsoPoints = [
    new THREE.Vector2(0.0, 0.78),
    new THREE.Vector2(0.132, 0.82), // Waist (overlaps skirt)
    new THREE.Vector2(0.155, 0.96), // Ribcage
    new THREE.Vector2(0.175, 1.07), // Bust / upper chest
    new THREE.Vector2(0.15, 1.13),  // Shoulder line
    new THREE.Vector2(0.068, 1.19), // Collarbone / neck base
    new THREE.Vector2(0.0, 1.20),
  ];
  const torsoMesh = new THREE.Mesh(track(new THREE.LatheGeometry(torsoPoints, 24)), marbleMat);
  torsoMesh.castShadow = true;
  figure.add(torsoMesh);

  // Broad upper shoulder bridge so left/right shoulder sockets merge cleanly into torso
  const shoulderBridge = new THREE.Mesh(track(new THREE.SphereGeometry(0.155, 18, 14)), marbleMat);
  shoulderBridge.scale.set(1.12, 0.52, 0.68);
  shoulderBridge.position.set(0, 1.10, 0.0);
  figure.add(shoulderBridge);

  const waistCord = new THREE.Mesh(track(new THREE.TorusGeometry(0.134, 0.011, 8, 24)), goldMat);
  waistCord.rotation.x = Math.PI / 2 + 0.08;
  waistCord.position.y = 0.82;
  figure.add(waistCord);

  // Diagonal Draped Himation Cloak Sash + Gold Fibula Clasp
  const sash = new THREE.Mesh(track(new THREE.TorusGeometry(0.165, 0.032, 10, 24, Math.PI * 1.1)), marbleMat);
  sash.position.set(0.01, 0.96, 0.01);
  sash.rotation.set(0.25, 0.2, -0.78);
  figure.add(sash);

  const fibula = new THREE.Mesh(track(new THREE.SphereGeometry(0.022, 10, 10)), goldMat);
  fibula.position.set(-0.145, 1.12, 0.06);
  figure.add(fibula);

  // Sculpted Marble Angel Wings anchored directly into shoulder blades
  const wingGeo = track(createWingGeometry());
  const leftWing = new THREE.Mesh(wingGeo, marbleMat);
  leftWing.position.set(-0.065, 1.04, -0.095);
  leftWing.rotation.set(-0.18, -0.35, 0.14);
  leftWing.scale.set(-1, 1, 1);
  leftWing.castShadow = true;
  figure.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, marbleMat);
  rightWing.position.set(0.065, 1.04, -0.095);
  rightWing.rotation.set(-0.18, 0.35, -0.14);
  rightWing.castShadow = true;
  figure.add(rightWing);

  // Neck deeply anchored into torso (y=1.15) up into jawline/cranium (y=1.32)
  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.049, 0.066, 0.17, 16)), marbleMat);
  neck.position.set(0, 1.235, 0.01);
  figure.add(neck);

  // Head tilted down and slightly left so left jaw/chin rests naturally against the violin chinrest
  const headGroup = new THREE.Group();
  headGroup.position.set(-0.01, 1.335, 0.022);
  headGroup.rotation.set(0.18, 0.16, 0.12);

  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.098, 22, 20)), marbleMat);
  cranium.scale.set(0.84, 1.08, 0.96);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.015, 0.046, 6)), marbleMat);
  nose.rotation.x = Math.PI * 0.38;
  nose.position.set(0, -0.005, 0.094);
  headGroup.add(nose);

  [-0.028, 0.028].forEach((ex) => {
    const brow = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.009, 0.014)), marbleMat);
    brow.position.set(ex, 0.022, 0.084);
    brow.rotation.z = ex < 0 ? 0.14 : -0.14;
    headGroup.add(brow);

    const eyelid = new THREE.Mesh(track(new THREE.SphereGeometry(0.012, 10, 8)), marbleMat);
    eyelid.scale.set(1.2, 0.65, 0.7);
    eyelid.position.set(ex, 0.008, 0.081);
    headGroup.add(eyelid);
  });

  const lips = new THREE.Mesh(track(new THREE.TorusGeometry(0.014, 0.0055, 6, 12, Math.PI)), marbleMat);
  lips.position.set(0, -0.044, 0.085);
  lips.rotation.x = 0.25;
  headGroup.add(lips);

  const hairCrown = new THREE.Mesh(track(new THREE.SphereGeometry(0.104, 18, 14)), marbleMat);
  hairCrown.scale.set(0.92, 0.96, 1.0);
  hairCrown.position.set(0, 0.024, -0.014);
  headGroup.add(hairCrown);

  [-0.068, 0.068].forEach((hx) => {
    const hairWave = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.028, 0.12, 10)), marbleMat);
    hairWave.position.set(hx, -0.005, 0.012);
    hairWave.rotation.z = hx < 0 ? -0.22 : 0.22;
    headGroup.add(hairWave);
  });

  const chignonBun = new THREE.Mesh(track(new THREE.SphereGeometry(0.056, 14, 12)), marbleMat);
  chignonBun.position.set(0, 0.01, -0.108);
  headGroup.add(chignonBun);

  const laurelCrown = new THREE.Mesh(track(new THREE.TorusGeometry(0.088, 0.009, 8, 24)), goldMat);
  laurelCrown.rotation.x = Math.PI / 2 - 0.38;
  laurelCrown.position.set(0, 0.056, 0.018);
  headGroup.add(laurelCrown);

  figure.add(headGroup);

  // 3. VIOLIN TUCKED SOLIDLY UNDER LEFT CHIN / ON LEFT COLLARBONE
  // Build Violin basis: neck (+Y_local) extends forward-left & slightly down; face (+Z_local) faces upward & slightly right
  const vNeckDir = new THREE.Vector3(-0.34, -0.15, 0.92).normalize();
  const vUpTarget = new THREE.Vector3(0.32, 0.92, 0.22).normalize();
  const vXAxis = new THREE.Vector3().crossVectors(vNeckDir, vUpTarget).normalize();
  const vZAxis = new THREE.Vector3().crossVectors(vXAxis, vNeckDir).normalize();
  const vBasis = new THREE.Matrix4().makeBasis(vXAxis, vNeckDir, vZAxis);

  const violinGroup = new THREE.Group();
  // Anchor body bout directly onto left collarbone beneath her left chin
  violinGroup.position.set(-0.082, 1.185, 0.115);
  violinGroup.quaternion.setFromRotationMatrix(vBasis);

  const violinBody = new THREE.Mesh(track(createViolinBodyGeometry()), violinGlowMat);
  violinBody.castShadow = true;
  violinGroup.add(violinBody);

  // Carved Ebony Chinrest + Shoulder Pad bridging violin directly to her left jaw/shoulder
  const chinrest = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.044, 0.018, 16)), ebonyMat);
  chinrest.rotation.x = Math.PI / 2;
  chinrest.position.set(0.026, -0.112, 0.048);
  violinGroup.add(chinrest);

  const shoulderRest = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.032, 0.026)), ebonyMat);
  shoulderRest.position.set(0, -0.105, -0.012);
  violinGroup.add(shoulderRest);

  const fingerboard = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.25, 0.014)), ebonyMat);
  fingerboard.position.set(0, 0.14, 0.046);
  violinGroup.add(fingerboard);

  const neckWood = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.15, 0.024)), violinGlowMat);
  neckWood.position.set(0, 0.205, 0.026);
  violinGroup.add(neckWood);

  const scrollHead = new THREE.Mesh(track(new THREE.TorusGeometry(0.016, 0.008, 8, 14)), violinGlowMat);
  scrollHead.rotation.y = Math.PI / 2;
  scrollHead.position.set(0, 0.285, 0.026);
  violinGroup.add(scrollHead);

  const tailpiece = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, 0.085, 0.012)), ebonyMat);
  tailpiece.position.set(0, -0.105, 0.046);
  violinGroup.add(tailpiece);

  const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.007, 0.024)), goldMat);
  bridge.position.set(0, -0.02, 0.052);
  violinGroup.add(bridge);

  [-0.008, -0.0025, 0.0025, 0.008].forEach((sx) => {
    const str = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0013, 0.0013, 0.34, 6)), goldMat);
    str.position.set(sx, 0.075, 0.060);
    violinGroup.add(str);
  });

  figure.add(violinGroup);
  violinGroup.updateMatrix();

  // Compute EXACT points on the violin in `figure` coordinates so hands, fingers, and bow attach with zero gap
  const leftNeckPalmPt = new THREE.Vector3(0.0, 0.205, 0.022).applyMatrix4(violinGroup.matrix);
  const leftNeckFingersPt = new THREE.Vector3(0.0, 0.205, 0.054).applyMatrix4(violinGroup.matrix);
  const stringBowContactPt = new THREE.Vector3(0.0, 0.022, 0.063).applyMatrix4(violinGroup.matrix);

  // 4. BOW RESTING DIRECTLY ON TOP OF THE STRINGS, HELD BY RIGHT HAND
  // Point frog across the strings toward the musician's right (+X) side
  const bowTowardFrog = vXAxis
    .clone()
    .negate()
    .add(new THREE.Vector3(0.22, -0.16, 0.06))
    .normalize();
  const bowLen = 0.54;
  const frogContactOffset = 0.17; // Distance from string contact to frog grip
  const bowCenterHairPt = stringBowContactPt
    .clone()
    .addScaledVector(bowTowardFrog, frogContactOffset - bowLen / 2);
  const bowFrogPt = stringBowContactPt.clone().addScaledVector(bowTowardFrog, frogContactOffset);

  const bowGroup = new THREE.Group();
  bowGroup.position.copy(bowCenterHairPt);
  // Align cylinder local +Y along bowTowardFrog, and keep bow stick offset out (+Z_violin) above bow hair
  const bowX = new THREE.Vector3().crossVectors(bowTowardFrog, vZAxis).normalize();
  const bowZ = new THREE.Vector3().crossVectors(bowX, bowTowardFrog).normalize();
  bowGroup.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(bowX, bowTowardFrog, bowZ));

  // Ribbon of bow hair pressing directly onto stringBowContactPt
  const bowHair = new THREE.Mesh(track(new THREE.BoxGeometry(0.005, bowLen - 0.04, 0.004)), marbleMat);
  bowHair.position.set(0, 0, 0.002);
  bowGroup.add(bowHair);

  // Pernambucco wood bow stick above hair + gold tip
  const bowStick = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0042, 0.0062, bowLen, 8)),
    violinGlowMat
  );
  bowStick.position.set(0, 0, 0.015);
  bowGroup.add(bowStick);

  // Ebony & gold frog at the hand grip end (+Y half-length minus small tail)
  const frog = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.044, 0.018)), ebonyMat);
  frog.position.set(0, bowLen / 2 - 0.028, 0.008);
  bowGroup.add(frog);

  const frogFerrule = new THREE.Mesh(track(new THREE.BoxGeometry(0.013, 0.014, 0.02)), goldMat);
  frogFerrule.position.set(0, bowLen / 2 - 0.006, 0.008);
  bowGroup.add(frogFerrule);

  figure.add(bowGroup);

  // 5. SEAMLESS ARTICULATED MARBLE ARMS, ELBOWS, WRISTS & FINGERS (Shoulder -> Arm -> Hand -> Instrument)
  // --- LEFT ARM: Shoulder -> Elbow -> Wrist -> Hand cradling Violin Neck ---
  const lShoulder = new THREE.Vector3(-0.148, 1.095, 0.008);
  const lElbow = new THREE.Vector3(-0.23, 0.91, 0.21);
  const lWrist = leftNeckPalmPt.clone().add(new THREE.Vector3(-0.018, -0.024, -0.028));

  const lShoulderCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.056, 14, 12)), marbleMat);
  lShoulderCap.position.copy(lShoulder);
  figure.add(lShoulderCap);

  connectSegment(figure, lShoulder, lElbow, 0.047, 0.036, marbleMat);
  const lElbowJoint = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 12, 10)), marbleMat);
  lElbowJoint.position.copy(lElbow);
  figure.add(lElbowJoint);

  connectSegment(figure, lElbow, lWrist, 0.035, 0.026, marbleMat);
  const lWristJoint = new THREE.Mesh(track(new THREE.SphereGeometry(0.026, 10, 10)), marbleMat);
  lWristJoint.position.copy(lWrist);
  figure.add(lWristJoint);

  // Left Palm hugging bottom/side of violin neck + sculpted fingers reaching onto strings
  connectSegment(figure, lWrist, leftNeckPalmPt, 0.026, 0.028, marbleMat);
  const lPalm = new THREE.Mesh(track(new THREE.SphereGeometry(0.032, 12, 10)), marbleMat);
  lPalm.scale.set(0.95, 0.72, 1.15);
  lPalm.position.copy(leftNeckPalmPt);
  figure.add(lPalm);

  for (let fi = 0; fi < 4; fi++) {
    const tOffset = (fi - 1.5) * 0.011;
    const fStart = leftNeckPalmPt
      .clone()
      .addScaledVector(vXAxis, -0.014)
      .addScaledVector(vNeckDir, tOffset);
    const fTarget = leftNeckFingersPt.clone().addScaledVector(vNeckDir, tOffset);
    connectSegment(figure, fStart, fTarget, 0.0075, 0.006, marbleMat);
    const fTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.0065, 8, 8)), marbleMat);
    fTip.position.copy(fTarget);
    figure.add(fTip);
  }

  // --- RIGHT ARM: Shoulder -> Elbow -> Wrist -> Hand gripping Violin Bow Frog ---
  const rShoulder = new THREE.Vector3(0.148, 1.095, 0.008);
  const rElbow = new THREE.Vector3(0.28, 0.94, 0.14);
  const rWrist = bowFrogPt.clone().add(new THREE.Vector3(0.026, -0.012, -0.022));

  const rShoulderCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.056, 14, 12)), marbleMat);
  rShoulderCap.position.copy(rShoulder);
  figure.add(rShoulderCap);

  connectSegment(figure, rShoulder, rElbow, 0.047, 0.036, marbleMat);
  const rElbowJoint = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 12, 10)), marbleMat);
  rElbowJoint.position.copy(rElbow);
  figure.add(rElbowJoint);

  connectSegment(figure, rElbow, rWrist, 0.035, 0.025, marbleMat);
  const rWristJoint = new THREE.Mesh(track(new THREE.SphereGeometry(0.025, 10, 10)), marbleMat);
  rWristJoint.position.copy(rWrist);
  figure.add(rWristJoint);

  // Right Hand firmly holding the bow stick & frog
  connectSegment(figure, rWrist, bowFrogPt, 0.025, 0.027, marbleMat);
  const rPalm = new THREE.Mesh(track(new THREE.SphereGeometry(0.031, 12, 10)), marbleMat);
  rPalm.scale.set(1.05, 0.78, 1.12);
  rPalm.position.copy(bowFrogPt);
  figure.add(rPalm);

  for (let fi = 0; fi < 4; fi++) {
    const fSpread = (fi - 1.5) * 0.010;
    const fingerStart = bowFrogPt.clone().addScaledVector(bowTowardFrog, fSpread).addScaledVector(bowZ, 0.016);
    const fingerTip = bowFrogPt.clone().addScaledVector(bowTowardFrog, fSpread).addScaledVector(bowX, 0.018);
    connectSegment(figure, fingerStart, fingerTip, 0.007, 0.0055, marbleMat);
  }

  group.add(figure);

  // Floating Golden Music Sparkles Rising When Violin Statue Plays
  const notePtsGeo = track(new THREE.BufferGeometry());
  const noteCount = 16;
  const notePositions = new Float32Array(noteCount * 3);
  for (let i = 0; i < noteCount; i++) {
    notePositions[i * 3] = (Math.random() - 0.5) * 0.72;
    notePositions[i * 3 + 1] = 1.65 + (i / noteCount) * 1.15;
    notePositions[i * 3 + 2] = 0.1 + (Math.random() - 0.5) * 0.65;
  }
  notePtsGeo.setAttribute('position', new THREE.BufferAttribute(notePositions, 3));
  const notePtsMat = track(
    new THREE.PointsMaterial({
      color: 0xf7da76,
      size: 0.06,
      transparent: true,
      opacity: 0.0,
    })
  );
  const noteParticles = new THREE.Points(notePtsGeo, notePtsMat);
  group.add(noteParticles);

  // Generous invisible hitbox covering pedestal + statue + violin
  const hitMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.15, 2.55, 1.15)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitMesh.position.set(0, 1.28, 0);
  hitMesh.userData = { action: 'statue' };
  group.add(hitMesh);

  return {
    group,
    hitMesh,
    marbleMat,
    violinGlowMat,
    notePtsGeo,
    notePtsMat,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
