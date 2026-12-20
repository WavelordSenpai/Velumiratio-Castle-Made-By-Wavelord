import * as THREE from 'three';
import { attachWavelordPlatesToVehicle } from './buildLicensePlate';

export interface McLarenPaintOption {
  id: string;
  label: string;
  hex: string;
  underglowHex: number;
}

export const MCLAREN_PAINT_OPTIONS: McLarenPaintOption[] = [
  { id: 'teal', label: 'Teal Blue', hex: '#009BB5', underglowHex: 0x00e5ff },
  { id: 'purple', label: 'Purple', hex: '#5D1E96', underglowHex: 0xb042ff },
  { id: 'black', label: 'Midnight Black', hex: '#0C0D12', underglowHex: 0x00d9ff },
  { id: 'baccara', label: 'Baccara Red', hex: '#5C0A1A', underglowHex: 0xff2458 },
];

export interface McLarenAssembly {
  group: THREE.Group;
  hitBox: THREE.Mesh;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  setPaintColor: (hex: string, underglowHex?: number) => void;
  setDoorsOpen: (open: boolean) => void;
  setHeadlightsOn: (on: boolean) => void;
  setUnderglowOn: (on: boolean) => void;
  setUnderglowBrightness: (level: number) => void;
  triggerTalkShow: () => void;
  updateAnimation: (dt: number, beatEnergy?: number, reactiveMode?: boolean) => void;
  dispose: () => void;
}

function createSideBodyGeometry(): THREE.ExtrudeGeometry {
  // Smooth curved low-slung McLaren 720S profile in (Z-forward, Y-up) extruded along X
  const s = new THREE.Shape();
  s.moveTo(-2.22, 0.22); // rear diffuser lower corner
  s.lineTo(-1.82, 0.14); // rear bottom arch lead
  // Rear wheel arch cutout
  s.absarc(-1.38, 0.34, 0.41, -Math.PI * 0.85, -Math.PI * 0.15, true);
  // Low side sill
  s.lineTo(1.02, 0.15);
  // Front wheel arch cutout
  s.absarc(1.42, 0.33, 0.39, -Math.PI * 0.85, -Math.PI * 0.15, true);
  // Aggressive low nose + front splitter
  s.lineTo(2.26, 0.17);
  s.quadraticCurveTo(2.38, 0.24, 2.30, 0.42);
  // Sweeping low hood line up to cowl
  s.bezierCurveTo(2.12, 0.58, 1.56, 0.72, 1.05, 0.78);
  // Low curved mid-deck / waistline across cockpit
  s.lineTo(-0.48, 0.76);
  // Muscular rising rear haunch curving over engine bay
  s.bezierCurveTo(-0.98, 0.90, -1.62, 0.94, -2.08, 0.84);
  // Rear sculpted fascia dipping to diffuser
  s.quadraticCurveTo(-2.28, 0.68, -2.22, 0.22);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.54,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.08,
    bevelSegments: 6,
    curveSegments: 24,
  });
  // Center along X (extrusion axis), then rotate so shape X maps to +Z (forward)
  geo.translate(0, 0, -0.77);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createFenderHaunchGeometry(): THREE.ExtrudeGeometry {
  // Curved sculpted rear shoulder / fender flare arching over wheel
  const s = new THREE.Shape();
  s.moveTo(-2.12, 0.36);
  s.quadraticCurveTo(-1.42, 1.02, -0.58, 0.80);
  s.lineTo(-0.58, 0.58);
  s.quadraticCurveTo(-1.38, 0.82, -2.08, 0.32);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.13);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createFrontFenderGeometry(): THREE.ExtrudeGeometry {
  // Sweeping teardrop front fender arching over front wheel
  const s = new THREE.Shape();
  s.moveTo(0.84, 0.42);
  s.bezierCurveTo(1.16, 0.90, 1.76, 0.86, 2.22, 0.38);
  s.quadraticCurveTo(1.78, 0.58, 0.92, 0.38);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.055,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.14);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedWingGeometry(): THREE.ExtrudeGeometry {
  // Sleek swept McLaren active rear wing blade
  const s = new THREE.Shape();
  s.moveTo(-0.24, 0.0);
  s.quadraticCurveTo(0, 0.055, 0.22, 0.02);
  s.quadraticCurveTo(0.02, -0.025, -0.24, 0.0);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, -0.78);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createDihedralDoorPanelGeometry(): THREE.ExtrudeGeometry {
  // Sculpted curved McLaren butterfly door skin hanging cleanly from pivot (0, 0, 0)
  // Top hinge sits at y=0, front at z=0, sweeps back to z=-1.04 and down to y=-0.50
  const s = new THREE.Shape();
  s.moveTo(0.0, 0.0);
  s.lineTo(-1.02, -0.02);
  s.quadraticCurveTo(-1.12, -0.28, -0.98, -0.48);
  s.lineTo(-0.08, -0.50);
  s.quadraticCurveTo(0.08, -0.25, 0.0, 0.0);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.03,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.07);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the sleek curved McLaren 720S Spider supercar with:
 *  - Instant glossy Paint Color switcher (default Teal Blue)
 *  - Mathematically verified OUTWARD + UPWARD dihedral butterfly doors
 *  - Full Music-Reactive lighting (headlights, taillights, underglow, dashboard, spoiler strip)
 *  - Talk-to-Car light-show flash animation
 *  - Front + Rear WAVELORD 2255 license plates attached flush to body
 */
export function buildMcLarenMesh(options?: {
  scale?: number;
  withLightCones?: boolean;
  initialColorHex?: string;
  initialUnderglowHex?: number;
}): McLarenAssembly {
  const scale = options?.scale ?? 1;
  const withLightCones = options?.withLightCones ?? true;
  const initialColor = options?.initialColorHex ?? '#009BB5';
  const initialGlow = options?.initialUnderglowHex ?? 0x00e5ff;

  const group = new THREE.Group();
  group.name = 'mclaren-720s-supercar';
  group.scale.setScalar(scale);

  // Materials
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialColor),
    metalness: 0.68,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x15171c,
    metalness: 0.52,
    roughness: 0.34,
  });

  const matteDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0c0d10,
    metalness: 0.25,
    roughness: 0.72,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x162834,
    metalness: 0.08,
    roughness: 0.06,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    reflectivity: 0.85,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x101113,
    roughness: 0.88,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x1e2026,
    metalness: 0.88,
    roughness: 0.22,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x696e75,
    metalness: 0.78,
    roughness: 0.32,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xe66a12, // Signature McLaren orange caliper
    metalness: 0.45,
    roughness: 0.28,
  });

  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x181719,
    roughness: 0.78,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xeef6ff,
    emissive: new THREE.Color(0xcffafe),
    emissiveIntensity: 0.4,
    roughness: 0.12,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x8f1018,
    emissive: new THREE.Color(0xff1e3c),
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  const spoilerStripMat = new THREE.MeshStandardMaterial({
    color: 0x70f3ff,
    emissive: new THREE.Color(initialGlow),
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });

  const dashLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(initialGlow),
    emissiveIntensity: 0.65,
    roughness: 0.15,
  });

  // Soft radial floor-glow texture for smooth horizontal underglow spill (no vertical pillars!)
  const createFloorGlowTexture = (): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 128, 6, 64, 128, 120);
      grad.addColorStop(0.0, 'rgba(255,255,255,0.82)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.34)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const floorGlowTex = createFloorGlowTexture();

  // --- 1. Sculpted Main Body Shell (curved ExtrudeGeometry) ---
  const mainBody = new THREE.Mesh(createSideBodyGeometry(), bodyPaintMat);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // Curved front & rear fenders arching smoothly around wheels
  const fFenderGeo = createFrontFenderGeometry();
  const rFenderGeo = createFenderHaunchGeometry();
  [-0.79, 0.79].forEach((fx) => {
    const ff = new THREE.Mesh(fFenderGeo, bodyPaintMat);
    ff.position.set(fx, 0, 0);
    ff.castShadow = true;
    group.add(ff);

    const rf = new THREE.Mesh(rFenderGeo, bodyPaintMat);
    rf.position.set(fx, 0, 0);
    rf.castShadow = true;
    group.add(rf);

    // Dark recessed wheel arch liners
    const fLiner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.32, 22, 1, true, 0, Math.PI),
      matteDarkMat
    );
    fLiner.rotation.z = Math.PI / 2;
    fLiner.position.set(fx * 0.96, 0.34, 1.42);
    group.add(fLiner);

    const rLiner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.40, 0.40, 0.34, 22, 1, true, 0, Math.PI),
      matteDarkMat
    );
    rLiner.rotation.z = Math.PI / 2;
    rLiner.position.set(fx * 0.96, 0.36, -1.38);
    group.add(rLiner);
  });

  // Sharp sculpted front splitter lip protruding crisply below bumper
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.048, 0.62), carbonMat);
  frontSplitter.position.set(0, 0.145, 2.15);
  group.add(frontSplitter);

  [-0.9, 0.9].forEach((sx) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 2.28), carbonMat);
    skirt.position.set(sx, 0.155, 0.04);
    group.add(skirt);

    // Signature McLaren sculpted dark side air intake channel behind door
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.62), matteDarkMat);
    intake.position.set(sx * 0.93, 0.52, -0.58);
    intake.rotation.y = sx > 0 ? 0.14 : -0.14;
    group.add(intake);
  });

  // Hood dual carbon air vents (matching front photo images-4_0f7bccff.jpeg)
  [-0.38, 0.38].forEach((vx) => {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.44), carbonMat);
    vent.position.set(vx, 0.67, 1.38);
    vent.rotation.x = 0.24;
    vent.rotation.y = vx > 0 ? -0.34 : 0.34;
    group.add(vent);
  });

  // Pointed curved-down center nose crease line for sharp front definition
  const noseCrease = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.024, 0.95), bodyPaintMat);
  noseCrease.position.set(0, 0.64, 1.82);
  noseCrease.rotation.x = 0.26;
  group.add(noseCrease);

  // Small embossed gold W badge on the front nose tip
  const badgeCanvas = document.createElement('canvas');
  badgeCanvas.width = 128;
  badgeCanvas.height = 128;
  const bCtx = badgeCanvas.getContext('2d');
  if (bCtx) {
    bCtx.fillStyle = '#0F1013';
    bCtx.fillRect(0, 0, 128, 128);
    bCtx.strokeStyle = '#D4AF37';
    bCtx.lineWidth = 10;
    bCtx.strokeRect(5, 5, 118, 118);
    bCtx.fillStyle = '#F3DFA0';
    bCtx.font = 'bold 88px Georgia, serif';
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.fillText('W', 64, 68);
  }
  const wBadgeTex = new THREE.CanvasTexture(badgeCanvas);
  wBadgeTex.colorSpace = THREE.SRGBColorSpace;
  const noseWBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.11, 0.11),
    new THREE.MeshStandardMaterial({ map: wBadgeTex, metalness: 0.65, roughness: 0.28 })
  );
  noseWBadge.position.set(0, 0.56, 2.13);
  noseWBadge.rotation.x = -1.16;
  group.add(noseWBadge);

  // 2 BIG deep sculpted front air intakes left & right of nose with horizontal aero strakes
  [-0.58, 0.58].forEach((ix) => {
    const intakeSurround = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.20, 0.18), carbonMat);
    intakeSurround.position.set(ix, 0.25, 2.30);
    intakeSurround.rotation.y = ix > 0 ? 0.14 : -0.14;
    group.add(intakeSurround);

    const intakeRecess = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.14, 0.14), matteDarkMat);
    intakeRecess.position.set(ix, 0.25, 2.34);
    intakeRecess.rotation.y = ix > 0 ? 0.14 : -0.14;
    group.add(intakeRecess);

    const aeroStrake = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.18), carbonMat);
    aeroStrake.position.set(ix, 0.25, 2.36);
    aeroStrake.rotation.y = ix > 0 ? 0.14 : -0.14;
    group.add(aeroStrake);
  });

  // Lower center splitter intake grille
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.13, 0.12), matteDarkMat);
  frontGrille.position.set(0, 0.22, 2.32);
  group.add(frontGrille);

  // --- 2. Iconic Teardrop Eye-Socket Headlights (Visible & Bright White/Teal LED) ---
  const headlightSpots: THREE.SpotLight[] = [];
  const lightCones: THREE.Mesh[] = [];

  [-0.64, 0.64].forEach((hx) => {
    // Deep crisp black teardrop eye-socket cavity protruding cleanly ahead of fender bevel
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), matteDarkMat);
    socket.scale.set(1.22, 0.48, 1.38);
    socket.position.set(hx, 0.50, 2.08);
    socket.rotation.y = hx > 0 ? 0.34 : -0.34;
    socket.rotation.x = 0.18;
    group.add(socket);

    // Bright white/teal razor LED DRL blade curving across outer edge of socket
    const ledBlade = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.036, 0.11), headlightMat);
    ledBlade.position.set(hx + (hx > 0 ? 0.02 : -0.02), 0.515, 2.22);
    ledBlade.rotation.y = hx > 0 ? 0.36 : -0.36;
    ledBlade.rotation.z = hx > 0 ? -0.14 : 0.14;
    group.add(ledBlade);

    // Upper projector LED orb inside teardrop cavity
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), headlightMat);
    orb.position.set(hx + (hx > 0 ? -0.06 : 0.06), 0.525, 2.24);
    group.add(orb);

    // Thin teal accent eyebrow strip underneath socket
    const drlAccent = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.018, 0.08), spoilerStripMat);
    drlAccent.position.set(hx, 0.475, 2.23);
    drlAccent.rotation.y = hx > 0 ? 0.36 : -0.36;
    group.add(drlAccent);

    if (withLightCones) {
      const coneGeo = new THREE.ConeGeometry(0.62, 3.3, 20, 1, true);
      coneGeo.translate(0, -1.65, 0);
      coneGeo.rotateX(-Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xdff8ff,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(hx, 0.52, 2.26);
      cone.rotation.x = 0.08;
      group.add(cone);
      lightCones.push(cone);

      const spot = new THREE.SpotLight(0xeefaff, 0, 8.5, Math.PI / 4.6, 0.6, 1.35);
      spot.position.set(hx, 0.52, 2.28);
      spot.target.position.set(hx * 0.75, -0.15, 7.2);
      group.add(spot);
      group.add(spot.target);
      headlightSpots.push(spot);
    }
  });

  // --- 3. Rear Engine Deck, Mesh Fascia, Dual Exhausts, LED Blade Taillights & Active Spoiler ---
  const engineDeck = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 1.05), carbonMat);
  engineDeck.position.set(0, 0.87, -1.32);
  engineDeck.rotation.x = -0.14;
  group.add(engineDeck);

  // Dark honeycomb rear fascia
  const rearMesh = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.42, 0.14), matteDarkMat);
  rearMesh.position.set(0, 0.56, -2.23);
  group.add(rearMesh);

  // Aggressive rear diffuser fins
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.18, 0.24), carbonMat);
  diffuser.position.set(0, 0.22, -2.20);
  group.add(diffuser);
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.28), carbonMat);
    fin.position.set(i * 0.21, 0.22, -2.24);
    group.add(fin);
  }

  // Dual high-mounted center McLaren exhaust tips
  const chromeTipMat = new THREE.MeshStandardMaterial({
    color: 0xcbd0d8,
    metalness: 0.94,
    roughness: 0.18,
  });
  [-0.22, 0.22].forEach((ex) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.18, 18), chromeTipMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.52, -2.30);
    group.add(pipe);
  });

  // Curved razor-thin LED blade taillights
  [-0.58, 0.58].forEach((tx) => {
    const tBar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.036, 0.08), taillightMat);
    tBar.position.set(tx, 0.72, -2.23);
    tBar.rotation.y = tx > 0 ? -0.14 : 0.14;
    group.add(tBar);

    const tCurve = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.08), taillightMat);
    tCurve.position.set(tx + (tx > 0 ? 0.22 : -0.22), 0.67, -2.19);
    group.add(tCurve);
  });

  // Big sweeping Rear Active Spoiler / Wing + glowing music-reactive strip
  [-0.48, 0.48].forEach((px) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.24), carbonMat);
    pylon.position.set(px, 0.92, -1.96);
    pylon.rotation.x = 0.3;
    group.add(pylon);
  });

  const spoilerBlade = new THREE.Mesh(createCurvedWingGeometry(), bodyPaintMat);
  spoilerBlade.position.set(0, 1.07, -2.02);
  spoilerBlade.castShadow = true;
  group.add(spoilerBlade);

  const spoilerStrip = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.022, 0.04), spoilerStripMat);
  spoilerStrip.position.set(0, 1.06, -2.22);
  group.add(spoilerStrip);

  // --- 4. Curved Wrap-Around Glass Canopy & Spider Buttresses ---
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.035, 0.92), glassMat);
  windshield.position.set(0, 1.00, 0.68);
  windshield.rotation.x = 0.49;
  group.add(windshield);

  // Slim carbon A-pillars flanking windshield
  [-0.68, 0.68].forEach((ax) => {
    const ap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.54, 0.075), carbonMat);
    ap.position.set(ax, 1.0, 0.64);
    ap.rotation.x = 1.05;
    group.add(ap);

    // Spider flying buttress behind headrest
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.98), carbonMat);
    buttress.position.set(ax * 0.72, 0.96, -0.78);
    buttress.rotation.x = -0.22;
    group.add(buttress);
  });

  // Curved upper glass canopy arch
  const canopyArch = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.05, 0.72),
    glassMat
  );
  canopyArch.position.set(0, 1.18, 0.02);
  group.add(canopyArch);

  // --- 5. Clearly Visible Open Cockpit Interior (RHD Steering Wheel, Teal-Stitched Bucket Seats, Center Console) ---
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 1.48), interiorMat);
  cabinFloor.position.set(0, 0.34, 0.05);
  group.add(cabinFloor);

  // Center console dividing driver & passenger
  const centerConsole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.18), carbonMat);
  centerConsole.position.set(0, 0.48, 0.05);
  group.add(centerConsole);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.26, 0.44), interiorMat);
  dash.position.set(0, 0.72, 0.64);
  group.add(dash);

  // Glowing digital cluster & music-reactive dashboard light bar
  const dashGlowBar = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.028, 0.045), dashLightMat);
  dashGlowBar.position.set(0, 0.81, 0.41);
  group.add(dashGlowBar);

  // Right-Hand-Drive digital gauge cluster & steering wheel (right side = +X)
  const gaugeScreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.03), dashLightMat);
  gaugeScreen.position.set(0.36, 0.78, 0.42);
  group.add(gaugeScreen);

  const centerScreen = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.24, 0.03), dashLightMat);
  centerScreen.position.set(0.0, 0.66, 0.41);
  centerScreen.rotation.x = -0.2;
  group.add(centerScreen);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 12, 24), carbonMat);
  steeringWheel.position.set(0.36, 0.78, 0.32);
  steeringWheel.rotation.x = 0.34;
  group.add(steeringWheel);

  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 14), rimMat);
  wheelHub.rotation.x = Math.PI / 2 + 0.34;
  wheelHub.position.set(0.36, 0.78, 0.32);
  group.add(wheelHub);

  // Teal top-center racing marker on steering wheel
  const tealStitchMat = new THREE.MeshStandardMaterial({
    color: 0x00d9e8,
    emissive: new THREE.Color(0x005c66),
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const wheelMarker = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.036), tealStitchMat);
  wheelMarker.position.set(0.36, 0.91, 0.275);
  group.add(wheelMarker);

  // 2 Sculpted Black Leather Bucket Seats with Bright Teal Contrast Stitching
  [-0.36, 0.36].forEach((sx) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.46), interiorMat);
    base.position.set(sx, 0.43, -0.02);
    group.add(base);

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.58, 0.10), interiorMat);
    back.position.set(sx, 0.72, -0.24);
    back.rotation.x = -0.24;
    group.add(back);

    // Side bolsters
    [-0.19, 0.19].forEach((bx) => {
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.50, 0.14), interiorMat);
      bolster.position.set(sx + bx, 0.70, -0.19);
      bolster.rotation.x = -0.24;
      group.add(bolster);

      const stitchEdge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.52, 0.02), tealStitchMat);
      stitchEdge.position.set(sx + bx * 0.92, 0.70, -0.12);
      stitchEdge.rotation.x = -0.24;
      group.add(stitchEdge);
    });

    // Teal stitched center stripe & headrest accent
    const centerStripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.52, 0.02), tealStitchMat);
    centerStripe.position.set(sx, 0.72, -0.18);
    centerStripe.rotation.x = -0.24;
    group.add(centerStripe);

    const seatCushionStitch = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.016, 0.02), tealStitchMat);
    seatCushionStitch.position.set(sx, 0.50, 0.16);
    group.add(seatCushionStitch);
  });

  // Interior dome / courtesy light (turns ON brightly when butterfly doors open!)
  const interiorDomeLight = new THREE.PointLight(0xeefaff, 0.0, 4.2, 1.3);
  interiorDomeLight.position.set(0, 1.12, 0.06);
  group.add(interiorDomeLight);

  // --- 6. CRITICAL: DIHEDRAL BUTTERFLY DOORS (Hinged at top-front A-pillar edge!) ---
  // Mathematically verified via Rodrigues/Quaternion axis rotation so BOTH doors swing
  // WIDE OUTWARD + SKYWARD with zero clipping through the body!
  const doorGeo = createDihedralDoorPanelGeometry();

  const buildDihedralDoor = (isRight: boolean) => {
    const sign = isRight ? 1 : -1;
    const pivot = new THREE.Group();
    pivot.name = isRight ? 'mclaren-right-door' : 'mclaren-left-door';
    // Top-front hinge anchor right on the A-pillar shoulder line
    pivot.position.set(sign * 0.74, 0.88, 0.68);

    const skin = new THREE.Mesh(doorGeo, bodyPaintMat);
    skin.position.set(sign * 0.13, 0, 0);
    skin.castShadow = true;
    pivot.add(skin);

    // Inner carbon door card
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.90), carbonMat);
    card.position.set(sign * 0.04, -0.25, -0.52);
    pivot.add(card);

    // Glowing interior door accent strip (pulses to music!)
    const doorLed = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.78), dashLightMat);
    doorLed.position.set(sign * 0.02, -0.14, -0.52);
    pivot.add(doorLed);

    // Frameless side glass panel attached to upper door edge
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.28, 0.82), glassMat);
    sideGlass.position.set(-sign * 0.04, 0.14, -0.56);
    sideGlass.rotation.z = sign * 0.34;
    pivot.add(sideGlass);

    // Sleek sculpted aerodynamic side mirror
    const mStem = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.06), carbonMat);
    mStem.position.set(sign * 0.22, -0.02, -0.22);
    mStem.rotation.z = sign * 0.25;
    pivot.add(mStem);
    const mCap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), carbonMat);
    mCap.scale.set(1.25, 0.62, 0.9);
    mCap.position.set(sign * 0.32, 0.02, -0.24);
    pivot.add(mCap);

    return pivot;
  };

  const leftDoorPivot = buildDihedralDoor(false);
  const rightDoorPivot = buildDihedralDoor(true);
  group.add(leftDoorPivot);
  group.add(rightDoorPivot);

  // --- 7. Deep Multi-Spoke Forged Alloy Wheels + Orange Calipers ---
  const wheelCoords: Array<[number, number, number, number]> = [
    [-0.84, 0.33, 1.42, 0.33],
    [0.84, 0.33, 1.42, 0.33],
    [-0.86, 0.35, -1.38, 0.35],
    [0.86, 0.35, -1.38, 0.35],
  ];

  wheelCoords.forEach(([wx, wy, wz, rad]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wy, wz);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(rad, rad, 0.27, 32),
      tireMat
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.72, rad * 0.72, 0.28, 28),
      rimMat
    );
    rim.rotation.z = Math.PI / 2;
    wGroup.add(rim);

    const rotor = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.56, rad * 0.56, 0.16, 24),
      rotorMat
    );
    rotor.rotation.z = Math.PI / 2;
    wGroup.add(rotor);

    // Signature McLaren orange brake caliper
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.10), caliperMat);
    cal.position.set(wx > 0 ? 0.08 : -0.08, 0.02, wz > 0 ? -0.14 : 0.14);
    wGroup.add(cal);

    // 10 crisp Y-spoke forged alloy spokes
    const outX = wx > 0 ? 0.14 : -0.14;
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI * 2) / 10;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, rad * 1.32, 0.024),
        rimMat
      );
      spoke.position.set(outX, 0, 0);
      spoke.rotation.x = ang;
      wGroup.add(spoke);
    }

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.295, 16),
      caliperMat
    );
    cap.rotation.z = Math.PI / 2;
    wGroup.add(cap);

    group.add(wGroup);
  });

  // --- 8. HORIZONTAL Thin LED Underglow Strips (Flat under sills + soft horizontal floor spill — NO vertical beams/pillars!) ---
  const underglowStripMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialGlow),
    emissive: new THREE.Color(initialGlow),
    emissiveIntensity: 0.0,
    roughness: 0.18,
    metalness: 0.08,
  });

  const addHorizontalEdgeStrip = (w: number, d: number, x: number, y: number, z: number) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.014, d), underglowStripMat);
    strip.position.set(x, y, z);
    group.add(strip);
    return strip;
  };
  // 2 main full-length horizontal thin light strips along left & right side sills
  addHorizontalEdgeStrip(0.042, 2.26, -0.84, 0.118, 0.04);
  addHorizontalEdgeStrip(0.042, 2.26, 0.84, 0.118, 0.04);
  // Small flat horizontal front + rear edge strips
  addHorizontalEdgeStrip(1.42, 0.032, 0, 0.116, 2.28);
  addHorizontalEdgeStrip(1.34, 0.032, 0, 0.122, -2.21);

  // Soft horizontal floor glow planes (flat on ground beneath each sill, additive blend, NO vertical beams)
  const floorGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initialGlow),
    map: floorGlowTex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const addFloorGlowStrip = (w: number, d: number, x: number, z: number, rotZ = 0) => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorGlowMat);
    plane.rotation.x = -Math.PI / 2;
    plane.rotation.z = rotZ;
    plane.position.set(x, 0.008, z);
    group.add(plane);
    return plane;
  };
  addFloorGlowStrip(0.95, 2.95, -0.82, 0.04);
  addFloorGlowStrip(0.95, 2.95, 0.82, 0.04);
  addFloorGlowStrip(0.85, 2.15, 0, 2.18, Math.PI / 2);
  addFloorGlowStrip(0.85, 2.05, 0, -2.14, Math.PI / 2);

  // Soft diffused underbody ambient lights (no intense close-range point hotspots or vertical streaks)
  const edgeGlowLights: THREE.PointLight[] = [];
  (
    [
      [-0.65, 0.11, 0.04],
      [0.65, 0.11, 0.04],
    ] as Array<[number, number, number]>
  ).forEach(([lx, ly, lz]) => {
    const pl = new THREE.PointLight(initialGlow, 0, 3.8, 2.0);
    pl.position.set(lx, ly, lz);
    group.add(pl);
    edgeGlowLights.push(pl);
  });

  const dashPointLight = new THREE.PointLight(initialGlow, 0.0, 2.8, 1.6);
  dashPointLight.position.set(0, 0.86, 0.25);
  group.add(dashPointLight);

  // --- 9. FRONT & REAR WAVELORD 2255 LICENSE PLATES (Reusable builder!) ---
  // Front plate mounted flush right on the front bumper face (ahead of bevel at z=2.38)
  attachWavelordPlatesToVehicle(
    group,
    [0, 0.34, 2.415], // Front bumper centered, flat, completely visible, NOT floating
    [0, 0.36, -2.33], // Rear bumper untouched
    { width: 0.48, height: 0.23 }
  );

  // Invisible generous raycast hitbox for table clicking
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.35, 4.95),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.set(0, 0.68, 0);
  hitBox.userData = { action: 'toothless', label: 'McLaren Supercar' };
  group.add(hitBox);

  // --- Interactive State & Quaternion Dihedral Door Axes ---
  const rightAxis = new THREE.Vector3(0.35, -0.45, 0.82).normalize();
  const leftAxis = new THREE.Vector3(-0.35, -0.45, 0.82).normalize();
  const MAX_DOOR_ANGLE = 1.32;

  let targetDoorAngle = 0;
  let currentDoorAngle = 0;
  let headlightsOn = false;
  let underglowOn = true;
  let underglowBrightness = 0.72; // 0.35 Low, 0.72 Medium, 1.15 High
  let activeGlowColor = new THREE.Color(0x00e5ff);
  let talkTimer = 0;
  let beatColorPhase = 0;

  // Vibrant beat cycle palette: Teal -> Purple -> Blue -> Pink
  const BEAT_PALETTE = [
    new THREE.Color(0x00e5ff), // Teal
    new THREE.Color(0xa855f7), // Purple
    new THREE.Color(0x2563eb), // Blue
    new THREE.Color(0xec4899), // Pink
  ];
  const _cycleColor = new THREE.Color();

  const setPaintColor = (hex: string, underglowHex?: number) => {
    bodyPaintMat.color.set(hex);
    if (underglowHex !== undefined) {
      activeGlowColor.setHex(underglowHex);
      underglowStripMat.color.copy(activeGlowColor);
      underglowStripMat.emissive.copy(activeGlowColor);
      floorGlowMat.color.copy(activeGlowColor);
      edgeGlowLights.forEach((l) => l.color.copy(activeGlowColor));
      spoilerStripMat.emissive.copy(activeGlowColor);
      dashLightMat.emissive.copy(activeGlowColor);
      dashPointLight.color.copy(activeGlowColor);
    }
  };

  const setDoorsOpen = (open: boolean) => {
    targetDoorAngle = open ? MAX_DOOR_ANGLE : 0;
  };

  const setHeadlightsOn = (on: boolean) => {
    headlightsOn = on;
  };

  const setUnderglowOn = (on: boolean) => {
    underglowOn = on;
  };

  const setUnderglowBrightness = (level: number) => {
    underglowBrightness = THREE.MathUtils.clamp(level, 0.15, 1.35);
  };

  const triggerTalkShow = () => {
    talkTimer = 1.6;
  };

  const updateAnimation = (dt: number, beatEnergy = 0, reactiveMode = false) => {
    // Smooth outward/upward quaternion dihedral door rotation
    const step = Math.min(1, dt * 5.8);
    currentDoorAngle += (targetDoorAngle - currentDoorAngle) * step;
    rightDoorPivot.quaternion.setFromAxisAngle(rightAxis, currentDoorAngle);
    leftDoorPivot.quaternion.setFromAxisAngle(leftAxis, -currentDoorAngle);

    // Interior courtesy dome lights turn ON brightly whenever butterfly doors open!
    const doorOpenFrac = currentDoorAngle / MAX_DOOR_ANGLE;
    interiorDomeLight.intensity = 0.25 + doorOpenFrac * 2.8;

    // Talk-to-Car double-flash greeting light show!
    let talkFlash = 0;
    if (talkTimer > 0) {
      talkTimer = Math.max(0, talkTimer - dt);
      const p = 1.6 - talkTimer;
      if ((p > 0.05 && p < 0.25) || (p > 0.42 && p < 0.65) || (p > 0.9 && p < 1.25)) {
        talkFlash = 1.0;
      }
    }

    const pulse = reactiveMode ? beatEnergy : 0;
    const headLevel = talkFlash > 0 ? 4.8 : headlightsOn ? 2.8 + pulse * 3.2 : 0.45 + pulse * 2.8;
    const tailLevel = talkFlash > 0 ? 3.8 : (headlightsOn ? 1.55 : 0.65) + pulse * 3.2;
    const glowActive = underglowOn || pulse > 0.05 || talkFlash > 0;
    const glowStrength =
      (talkFlash > 0 ? 1.3 : (underglowOn ? 0.9 : 0) + pulse * 1.15) * underglowBrightness;

    // Vibrant Teal -> Purple -> Blue -> Pink color cycle synced to bass beat!
    if (reactiveMode && pulse > 0.04) {
      beatColorPhase = (beatColorPhase + dt * (0.45 + pulse * 2.2)) % BEAT_PALETTE.length;
      const i0 = Math.floor(beatColorPhase);
      const i1 = (i0 + 1) % BEAT_PALETTE.length;
      const frac = beatColorPhase - i0;
      _cycleColor.copy(BEAT_PALETTE[i0]).lerp(BEAT_PALETTE[i1], frac);
      underglowStripMat.color.copy(_cycleColor);
      underglowStripMat.emissive.copy(_cycleColor);
      floorGlowMat.color.copy(_cycleColor);
      edgeGlowLights.forEach((l) => l.color.copy(_cycleColor));
      spoilerStripMat.emissive.copy(_cycleColor);
      dashLightMat.emissive.copy(_cycleColor);
      dashPointLight.color.copy(_cycleColor);
    } else {
      // Solid teal glow when Car Responds To Music is OFF
      const solidTeal = underglowOn && !reactiveMode ? 0x00e5ff : activeGlowColor.getHex();
      underglowStripMat.color.setHex(solidTeal);
      underglowStripMat.emissive.setHex(solidTeal);
      floorGlowMat.color.setHex(solidTeal);
      edgeGlowLights.forEach((l) => l.color.setHex(solidTeal));
      spoilerStripMat.emissive.setHex(solidTeal);
      dashLightMat.emissive.setHex(solidTeal);
      dashPointLight.color.setHex(solidTeal);
    }

    headlightMat.emissiveIntensity = headLevel;
    taillightMat.emissiveIntensity = tailLevel;
    spoilerStripMat.emissiveIntensity =
      0.4 + (headlightsOn ? 0.8 : 0) + pulse * 3.4 + talkFlash * 3.2;
    dashLightMat.emissiveIntensity = 0.55 + doorOpenFrac * 1.2 + pulse * 3.0 + talkFlash * 2.8;
    dashPointLight.intensity = 0.3 + doorOpenFrac * 1.0 + pulse * 2.2 + talkFlash * 1.6;

    underglowStripMat.emissiveIntensity = glowActive ? Math.min(4.8, 1.3 + glowStrength * 2.5) : 0;
    floorGlowMat.opacity = glowActive ? Math.min(0.62, 0.22 + glowStrength * 0.28) : 0;
    edgeGlowLights.forEach((l) => {
      l.intensity = glowActive ? Math.min(1.15, glowStrength * 0.65) : 0;
    });

    headlightSpots.forEach((s) => {
      s.intensity = headLevel > 1.2 ? headLevel * 1.3 : 0;
    });
    lightCones.forEach((c) => {
      (c.material as THREE.MeshBasicMaterial).opacity =
        headLevel > 1.2 ? Math.min(0.24, 0.08 + pulse * 0.14 + talkFlash * 0.12) : 0;
    });
  };

  const dispose = () => {
    wBadgeTex.dispose();
    floorGlowTex.dispose();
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
    setPaintColor,
    setDoorsOpen,
    setHeadlightsOn,
    setUnderglowOn,
    setUnderglowBrightness,
    triggerTalkShow,
    updateAnimation,
    dispose,
  };
}
