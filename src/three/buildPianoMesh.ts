import * as THREE from 'three';

export interface GrandPianoAssembly {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  musicGlowMat: THREE.MeshStandardMaterial;
  notePtsGeo: THREE.BufferGeometry;
  notePtsMat: THREE.PointsMaterial;
  dispose: () => void;
}

function createLidCrestTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep glossy obsidian lacquer base
  const bg = ctx.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, '#0B0B0D');
  bg.addColorStop(0.5, '#070709');
  bg.addColorStop(1, '#101014');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle gold hairline border
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 476);

  // Sculpted Gold Gothic W Monogram centered on the open lid
  ctx.save();
  ctx.translate(256, 236);
  ctx.strokeStyle = '#E8C55A';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-78, -42);
  ctx.lineTo(-42, 48);
  ctx.lineTo(0, -14);
  ctx.lineTo(42, 48);
  ctx.lineTo(78, -42);
  ctx.stroke();

  // Inner gothic crossbar + crown diamond
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#D4AF37';
  ctx.beginPath();
  ctx.moveTo(-48, -14);
  ctx.lineTo(48, -14);
  ctx.stroke();

  ctx.fillStyle = '#F3DFA0';
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.lineTo(10, -50);
  ctx.lineTo(0, -36);
  ctx.lineTo(-10, -50);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#D4AF37';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText("VELUMIRATIO'S CASTLE", 0, 96);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGrandBodyShape(): THREE.Shape {
  // Classic grand piano S-curve silhouette in XZ (drawn in XY for ExtrudeGeometry, depth = vertical height)
  // Front keyboard width ~1.46m (x from -0.73 to +0.73), length ~1.96m (y from -0.96 front to +1.00 tail)
  const s = new THREE.Shape();
  s.moveTo(-0.73, -0.96); // Front left corner
  s.lineTo(0.73, -0.96);  // Front right corner
  s.lineTo(0.73, -0.45);  // Cheek right
  // Iconic grand treble S-curve waist tapering into rounded tail
  s.bezierCurveTo(0.73, -0.10, 0.34, 0.05, 0.34, 0.42);
  s.bezierCurveTo(0.34, 0.72, 0.24, 0.98, -0.18, 1.00);
  s.bezierCurveTo(-0.56, 1.01, -0.73, 0.76, -0.73, 0.36);
  s.lineTo(-0.73, -0.96); // Straight bass spine
  return s;
}

export function buildGrandPianoMesh(maxAnisotropy = 4): GrandPianoAssembly {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const group = new THREE.Group();

  // Materials — Glossy black piano lacquer + rich 18k gold trim + ivory/ebony keys
  const lacquerMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x08080a,
      roughness: 0.11,
      metalness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    })
  );

  const goldMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9b343,
      metalness: 0.95,
      roughness: 0.16,
      anisotropy: 0.65,
      clearcoat: 0.35,
    })
  );

  const musicGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.88,
      roughness: 0.2,
      emissive: 0xc98f18,
      emissiveIntensity: 0.08,
    })
  );

  const lidTex = track(createLidCrestTexture());
  lidTex.anisotropy = Math.min(4, maxAnisotropy);
  const lidCrestMat = track(
    new THREE.MeshPhysicalMaterial({
      map: lidTex,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    })
  );

  const soundboardMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9b6b33,
      roughness: 0.42,
      metalness: 0.08,
    })
  );

  const silverStringMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdce3ec,
      metalness: 0.92,
      roughness: 0.16,
      emissive: 0x6b7c93,
      emissiveIntensity: 0.04,
    })
  );

  const ivoryMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf7f2e7, roughness: 0.22, metalness: 0.02 })
  );
  const ebonyMat = track(
    new THREE.MeshStandardMaterial({ color: 0x111012, roughness: 0.3, metalness: 0.05 })
  );
  const paperMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf3ebd8, roughness: 0.88, metalness: 0.0 })
  );

  const bodyShape = createGrandBodyShape();

  // 1. Main Grand Case Rim (sits at y = 0.72 -> 1.005)
  const rimGeo = track(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.27,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
      curveSegments: 28,
    })
  );
  rimGeo.rotateX(Math.PI / 2); // Extrusion along -Y from y=0 down, then raise to y=0.99
  const rimMesh = new THREE.Mesh(rimGeo, lacquerMat);
  rimMesh.position.y = 0.99;
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  group.add(rimMesh);

  // Gold Perimeter Trim Belt around the base of the case
  const goldTrimGeo = track(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.026,
      bevelEnabled: false,
      curveSegments: 24,
    })
  );
  goldTrimGeo.rotateX(Math.PI / 2);
  const lowerGoldTrim = new THREE.Mesh(goldTrimGeo, goldMat);
  lowerGoldTrim.scale.set(1.018, 1, 1.018);
  lowerGoldTrim.position.y = 0.735;
  group.add(lowerGoldTrim);

  // 2. Interior Recessed Spruce Soundboard, Gold Inner Rim, Cast-Iron Harp & Contained Strings
  // Sunken cleanly inside the case rim (y = 0.968 -> 0.992, strictly below top rim y = 1.005)
  const soundboardGeo = track(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.016,
      bevelEnabled: false,
      curveSegments: 22,
    })
  );
  soundboardGeo.rotateX(Math.PI / 2);

  // Inner gold rim frame around soundboard (90% width & 88% length centered inside body)
  const innerGoldRim = new THREE.Mesh(soundboardGeo, goldMat);
  innerGoldRim.scale.set(0.90, 1, 0.88);
  innerGoldRim.position.set(0, 0.990, -0.02);
  group.add(innerGoldRim);

  const soundboard = new THREE.Mesh(soundboardGeo, soundboardMat);
  soundboard.scale.set(0.86, 1, 0.84);
  soundboard.position.set(0, 0.992, -0.02);
  group.add(soundboard);

  // Helper to place a string or harp strut between two exact XZ points inside the body cavity
  const stringsGroup = new THREE.Group();
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const addContainedBar = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    y: number,
    radius: number,
    mat: THREE.Material
  ) => {
    const p1 = new THREE.Vector3(x1, y, z1);
    const p2 = new THREE.Vector3(x2, y, z2);
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.05) return;
    const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(radius, radius, len, 6)), mat);
    bar.position.copy(p1).addScaledVector(dir, 0.5);
    bar.quaternion.setFromUnitVectors(Y_AXIS, dir.normalize());
    stringsGroup.add(bar);
  };

  // Tuning pinblock bar across the front of the string bed (strictly inside case cavity)
  const pinBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.10, 0.010, 0.08)), musicGlowMat);
  pinBar.position.set(-0.02, 0.996, -0.73);
  stringsGroup.add(pinBar);

  // Cast-iron golden harp struts fan (strictly bounded inside soundboard contour)
  const harpStruts: Array<[number, number, number, number]> = [
    [-0.50, -0.70, -0.46, 0.42],
    [-0.18, -0.70, -0.10, 0.62],
    [0.14, -0.70, 0.14, 0.22],
  ];
  harpStruts.forEach(([x1, z1, x2, z2]) => {
    addContainedBar(x1, z1, x2, z2, 0.994, 0.0085, musicGlowMat);
  });

  // Layer 1 (Right / Treble): 14 Silver/Steel Treble Strings (~85% cavity length, scaled to follow S-curve)
  for (let t = 0; t < 14; t++) {
    const frac = t / 13;
    const xFront = -0.12 + frac * 0.60; // From center (-0.12) to right cheek (+0.48)
    const xTail = xFront - frac * 0.10; // Gentle fan converging toward inner curve
    // Safe curved tail Z staying strictly inside S-curve at each X
    const zTail = 0.62 - Math.pow(frac, 0.85) * 0.88; // +0.62 center down to -0.26 right cheek
    addContainedBar(xFront, -0.70, xTail, zTail, 0.996, 0.0018, silverStringMat);
  }

  // Layer 2 (Left / Bass Overstrung): 10 Gold/Copper Bass Strings angled cleanly over treble toward tail
  for (let b = 0; b < 10; b++) {
    const frac = b / 9;
    const xFront = -0.54 + frac * 0.35; // Bass left (-0.54 to -0.19)
    const xTail = -0.34 + frac * 0.38;  // Diagonally fanned toward tail (-0.34 to +0.04)
    const zTail = 0.48 + Math.sin(frac * Math.PI * 0.75) * 0.18; // +0.48 to +0.66 (well inside tail z=0.84)
    addContainedBar(xFront, -0.70, xTail, zTail, 0.999, 0.0022, musicGlowMat);
  }

  group.add(stringsGroup);

  // 3. Open Grand Lid with Gold Trim, Gold Crest Plaque & Angled Gold Prop Stick
  const lidPivot = new THREE.Group();
  // Hinge along bass spine (left side x = -0.73) at top of case (y = 1.00)
  lidPivot.position.set(-0.73, 1.005, 0);
  lidPivot.rotation.z = 0.56; // Tilted open ~32 deg toward audience!

  const lidGeo = track(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 26,
    })
  );
  lidGeo.rotateX(Math.PI / 2);
  // Shift lid so its left edge (x = -0.73) sits at lidPivot's local x = 0
  lidGeo.translate(0.73, 0.028, 0);
  const lidMesh = new THREE.Mesh(lidGeo, lacquerMat);
  lidMesh.castShadow = true;
  lidPivot.add(lidMesh);

  // Gold edge trim on lid
  const lidTrimMesh = new THREE.Mesh(lidGeo, goldMat);
  lidTrimMesh.scale.set(1.01, 0.35, 1.01);
  lidTrimMesh.position.set(-0.005, -0.002, 0);
  lidPivot.add(lidTrimMesh);

  // Gold W crest medallion panels on outer + inner open lid surfaces
  const crestPlate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.62, 0.62)), lidCrestMat);
  crestPlate.rotation.x = -Math.PI / 2;
  crestPlate.position.set(0.56, 0.038, -0.06);
  lidPivot.add(crestPlate);

  const innerCrestPlate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.56, 0.56)), lidCrestMat);
  innerCrestPlate.rotation.x = Math.PI / 2;
  innerCrestPlate.position.set(0.56, -0.009, -0.06);
  lidPivot.add(innerCrestPlate);

  group.add(lidPivot);

  // Angled Gold Prop Stick supporting the open lid from the right rim
  const propStick = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.015, 0.86, 12)), goldMat);
  propStick.position.set(0.46, 1.32, -0.45);
  propStick.rotation.z = 0.29;
  propStick.castShadow = true;
  group.add(propStick);

  // 4. Keybed Cheek Shelf + Music Desk + Visual 88 Keys
  const keybedTray = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.065, 0.36)), lacquerMat);
  keybedTray.position.set(0, 0.72, -1.06);
  keybedTray.castShadow = true;
  group.add(keybedTray);

  // Left & Right Cheek Blocks + Gold Fallboard Trim
  [-0.71, 0.71].forEach((cx) => {
    const cheek = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.14, 0.36)), lacquerMat);
    cheek.position.set(cx, 0.79, -1.06);
    group.add(cheek);
  });
  const fallboard = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.11, 0.06)), lacquerMat);
  fallboard.position.set(0, 0.82, -0.91);
  group.add(fallboard);
  const nameBadge = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.025, 0.015)), goldMat);
  nameBadge.position.set(0, 0.82, -0.945);
  group.add(nameBadge);

  // 52 visual white keys & 36 visual black keys across keybed (x from -0.66 to +0.66)
  const whiteKeyW = 1.30 / 52;
  const whiteKeyGeo = track(new THREE.BoxGeometry(whiteKeyW * 0.88, 0.024, 0.22));
  const whiteInst = new THREE.InstancedMesh(whiteKeyGeo, ivoryMat, 52);
  const blackKeyGeo = track(new THREE.BoxGeometry(whiteKeyW * 0.62, 0.028, 0.135));
  const blackInst = new THREE.InstancedMesh(blackKeyGeo, ebonyMat, 36);
  const dummy = new THREE.Object3D();

  let blackCount = 0;
  for (let i = 0; i < 52; i++) {
    const kx = -0.65 + (i + 0.5) * whiteKeyW;
    dummy.position.set(kx, 0.764, -1.09);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    whiteInst.setMatrixAt(i, dummy.matrix);

    // 88-key pattern: A0=0, B0=1, then C..B repeats mod 7
    const stepInOct = (i + 5) % 7; // A=5, B=6, C=0, D=1, E=2, F=3, G=4
    const hasSharp = i < 51 && stepInOct !== 2 && stepInOct !== 6; // Not E or B
    if (hasSharp && blackCount < 36) {
      dummy.position.set(kx + whiteKeyW * 0.5, 0.779, -1.045);
      dummy.updateMatrix();
      blackInst.setMatrixAt(blackCount++, dummy.matrix);
    }
  }
  whiteInst.instanceMatrix.needsUpdate = true;
  blackInst.instanceMatrix.needsUpdate = true;
  whiteInst.computeBoundingSphere();
  blackInst.computeBoundingSphere();
  group.add(whiteInst, blackInst);

  // Music Stand & Open Classical Sheet Score
  const musicRack = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.24, 0.018)), goldMat);
  musicRack.position.set(0, 1.12, -0.84);
  musicRack.rotation.x = 0.2;
  group.add(musicRack);
  const sheetScore = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.21, 0.012)), paperMat);
  sheetScore.position.set(0, 1.13, -0.855);
  sheetScore.rotation.x = 0.2;
  group.add(sheetScore);

  // 5. Three Gleaming Gold Legs + Casters Seated Flush at y = 0 + Pedal Lyre
  const legPositions: Array<[number, number]> = [
    [-0.58, -0.88], // Front Left
    [0.58, -0.88],  // Front Right
    [-0.18, 0.74],  // Rear Tail
  ];
  const legGeo = track(new THREE.CylinderGeometry(0.068, 0.042, 0.68, 16));
  const collarGeo = track(new THREE.CylinderGeometry(0.088, 0.078, 0.06, 16));
  const casterCupGeo = track(new THREE.CylinderGeometry(0.052, 0.062, 0.05, 14));

  legPositions.forEach(([lx, lz]) => {
    const collar = new THREE.Mesh(collarGeo, goldMat);
    collar.position.set(lx, 0.69, lz);
    group.add(collar);

    const leg = new THREE.Mesh(legGeo, goldMat);
    leg.position.set(lx, 0.36, lz);
    leg.castShadow = true;
    group.add(leg);

    const caster = new THREE.Mesh(casterCupGeo, goldMat);
    caster.position.set(lx, 0.025, lz);
    group.add(caster);
  });

  // Pedal Lyre (two gold rods + foot block + 3 pedals)
  const lyreBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.07, 0.12)), goldMat);
  lyreBox.position.set(0, 0.04, -0.86);
  group.add(lyreBox);
  [-0.08, 0.08].forEach((px) => {
    const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.66, 10)), goldMat);
    rod.position.set(px, 0.38, -0.86);
    group.add(rod);
  });
  [-0.09, 0, 0.09].forEach((px) => {
    const pedal = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.02, 0.14)), goldMat);
    pedal.position.set(px, 0.07, -0.92);
    pedal.rotation.x = 0.18;
    group.add(pedal);
  });

  // Padded Ebony & Gold Piano Bench tucked in front of keyboard (grounded at y = 0)
  const benchSeat = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.075, 0.38)), lacquerMat);
  benchSeat.position.set(0, 0.48, -1.56);
  benchSeat.castShadow = true;
  group.add(benchSeat);
  const benchTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.02, 0.40)), goldMat);
  benchTrim.position.set(0, 0.44, -1.56);
  group.add(benchTrim);
  const benchLegGeo = track(new THREE.CylinderGeometry(0.03, 0.024, 0.44, 10));
  [
    [-0.36, -1.70],
    [0.36, -1.70],
    [-0.36, -1.42],
    [0.36, -1.42],
  ].forEach(([bx, bz]) => {
    const bLeg = new THREE.Mesh(benchLegGeo, goldMat);
    bLeg.position.set(bx, 0.22, bz);
    group.add(bLeg);
  });

  // Rising Gold Musical Sparkles when Piano Preset Plays
  const notePtsGeo = track(new THREE.BufferGeometry());
  const noteCount = 16;
  const notePositions = new Float32Array(noteCount * 3);
  for (let i = 0; i < noteCount; i++) {
    notePositions[i * 3] = (Math.random() - 0.5) * 1.1;
    notePositions[i * 3 + 1] = 1.05 + (i / noteCount) * 1.25;
    notePositions[i * 3 + 2] = -0.35 + (Math.random() - 0.5) * 1.1;
  }
  notePtsGeo.setAttribute('position', new THREE.BufferAttribute(notePositions, 3));
  const notePtsMat = track(
    new THREE.PointsMaterial({
      color: 0xf6db7c,
      size: 0.065,
      transparent: true,
      opacity: 0.0,
    })
  );
  const noteParticles = new THREE.Points(notePtsGeo, notePtsMat);
  group.add(noteParticles);

  // Generous invisible hitbox for mobile & desktop clicking
  const hitMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.75, 1.75, 2.55)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitMesh.position.set(0, 0.88, -0.35);
  hitMesh.userData = { action: 'piano' };
  group.add(hitMesh);

  return {
    group,
    hitMesh,
    musicGlowMat,
    notePtsGeo,
    notePtsMat,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
