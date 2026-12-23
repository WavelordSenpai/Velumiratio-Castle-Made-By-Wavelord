import * as THREE from 'three';
import type { MachineConfig } from '../bells/bellsMath';

export interface BellsCabinetAssembly {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  updateConfigDisplay: (cfg: MachineConfig) => void;
  setDarkGothic: (isGothic: boolean) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

function drawMarqueeCanvas(canvas: HTMLCanvasElement, cfg: MachineConfig): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Dark obsidian + castle gold frame
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#09181A');
  bg.addColorStop(0.5, '#120E14');
  bg.addColorStop(1, '#0A080C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Title banner
  ctx.fillStyle = '#F5E096';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('BELLS OF VELUMIRATIO', w / 2, 54);

  ctx.fillStyle = '#5EEAD4';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`${cfg.modeLabel.toUpperCase()}  ·  PROMO CREDITS`, w / 2, 82);

  // GRAND CENTER (BIGGEST — TEAL)
  ctx.fillStyle = 'rgba(20,184,166,0.22)';
  ctx.strokeStyle = '#2DD4BF';
  ctx.lineWidth = 4;
  ctx.fillRect(36, 98, w - 72, 92);
  ctx.strokeRect(36, 98, w - 72, 92);

  ctx.fillStyle = '#5EEAD4';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('TEAL BELL · GRAND POOL', w / 2, 128);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px monospace';
  ctx.fillText(`${Math.round(cfg.grandPool).toLocaleString()} cr`, w / 2, 174);

  // Row of 3 secondary meters: MAJOR (Gold), MINOR (Purple), MINI (Black)
  const boxes = [
    { label: 'GOLD · MAJOR', val: `${Math.round(cfg.majorPool).toLocaleString()}`, border: '#D4AF37', fill: 'rgba(212,175,55,0.18)', text: '#FCE99E' },
    { label: 'PURPLE · MINOR', val: '25× BET', border: '#8B5CF6', fill: 'rgba(124,58,237,0.22)', text: '#DDD6FE' },
    { label: 'BLACK · MINI', val: '10× BET', border: '#94A3B8', fill: 'rgba(24,24,30,0.9)', text: '#E2E8F0' },
  ];
  const bw = (w - 92) / 3;
  boxes.forEach((b, i) => {
    const x = 36 + i * (bw + 10);
    ctx.fillStyle = b.fill;
    ctx.strokeStyle = b.border;
    ctx.lineWidth = 3;
    ctx.fillRect(x, 206, bw, 84);
    ctx.strokeRect(x, 206, bw, 84);

    ctx.fillStyle = b.text;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(b.label, x + bw / 2, 234);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(b.val, x + bw / 2, 270);
  });

  // Footer ticker
  ctx.fillStyle = '#9E9484';
  ctx.font = '15px sans-serif';
  ctx.fillText(`LAST: ${cfg.lastWinnerName} · ${cfg.lastWinnerPrize}`, w / 2, 318);
}

function createParchmentScreenCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Warm parchment background
  const g = ctx.createLinearGradient(0, 0, 0, 360);
  g.addColorStop(0, '#F3E5C5');
  g.addColorStop(0.5, '#E9D6AE');
  g.addColorStop(1, '#DCC393');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 360);

  // 5 columns x 3 rows grid
  const padX = 24;
  const padY = 24;
  const cellW = (512 - padX * 2) / 5;
  const cellH = (360 - padY * 2) / 3;

  const symbols = [
    ['Q', 'B-T', 'P', 'C', 'I'],
    ['I', 'B-G', 'K', 'B-P', 'S'],
    ['S', 'T', 'B-B', 'G', 'Q'],
  ];
  const bgMap: Record<string, string> = {
    'B-T': '#0F766E',
    'B-G': '#B8891F',
    'B-P': '#6D28D9',
    'B-B': '#17151A',
  };
  const labelMap: Record<string, string> = {
    'B-T': 'GRAND',
    'B-G': 'MAJOR',
    'B-P': 'MINOR',
    'B-B': 'MINI',
    Q: 'QUILL',
    P: 'PEN',
    C: 'CROWN',
    I: 'INK',
    K: 'TOWER',
    S: 'SEAL',
    T: 'GEM',
    G: 'COIN',
  };

  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 5; col++) {
      const x = padX + col * cellW;
      const y = padY + r * cellH;
      const code = symbols[r][col];
      ctx.fillStyle = bgMap[code] || 'rgba(20,16,12,0.08)';
      ctx.fillRect(x + 4, y + 4, cellW - 8, cellH - 8);
      ctx.strokeStyle = '#9C7820';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 4, y + 4, cellW - 8, cellH - 8);

      ctx.fillStyle = bgMap[code] ? '#FFF5CF' : '#2E1E0F';
      ctx.font = bgMap[code] ? 'bold 16px sans-serif' : 'bold 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(labelMap[code] || code, x + cellW / 2, y + cellH / 2 + 6);
    }
  }

  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 350);
  return c;
}

function createPaytableSideCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.fillStyle = '#EADAB6';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#B8891F';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 496);

  ctx.fillStyle = '#1E140B';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('PAYTABLE', 128, 54);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = '#0F766E';
  ctx.fillText('5+ BELLS = BONUS', 128, 84);

  const lines = [
    ['TEAL BELL (3×)', 'GRAND POOL'],
    ['GOLD BELL (1×)', 'MAJOR POOL'],
    ['PURPLE BELL', '25× BET'],
    ['BLACK BELL', '10× BET'],
    ['COIN BELL', '1×–100× BET'],
    ['BOOST SCROLL', '5×4 / +CR / 4SP'],
    ['FULL 15 BELLS', '×2 ALL BELLS'],
    ['FULL 20 BELLS', '×3 ALL BELLS'],
    ['DEMO RTP', '92% (NO CASH)'],
    ['BUYER RTP', '96% (POOL)'],
  ];
  ctx.textAlign = 'left';
  lines.forEach(([k, v], i) => {
    const y = 132 + i * 33;
    ctx.fillStyle = '#2A1D10';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(k, 22, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#6D28D9';
    ctx.fillText(v, 234, y);
    ctx.textAlign = 'left';
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#5B4631';
  ctx.font = 'italic 11px Georgia, serif';
  ctx.fillText('18+ · No cash value', 128, 480);
  return c;
}

function createCastleStoneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#241F21';
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) {
      const y = row * 32;
      const offset = row % 2 === 0 ? 0 : 28;
      for (let x = -32; x < 288; x += 64) {
        ctx.fillStyle = (row + Math.floor(x / 64)) % 2 === 0 ? '#2E2726' : '#211C1D';
        ctx.fillRect(x + offset + 2, y + 2, 60, 28);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function buildBellsCabinet(initialConfig: MachineConfig): BellsCabinetAssembly {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Position flush against right wall (Drawing Table side), side-by-side with Rum Bar, facing into room (-X)
  group.position.set(5.00, 0, 2.66);
  group.rotation.y = -Math.PI / 2;

  const stoneTex = trackTex(createCastleStoneTexture());
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x24130b, roughness: 0.42, metalness: 0.1 });
  const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x110f14, roughness: 0.3, metalness: 0.45 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.85, metalness: 0.08 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.88 });
  const neonTealMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x14b8a6,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.1,
  });

  // 1. Stone & gold-trimmed plinth base
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.24, 0.64), stoneMat);
  plinth.position.set(0, 0.12, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const plinthTrim = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.04, 0.67), goldMat);
  plinthTrim.position.set(0, 0.24, 0);
  group.add(plinthTrim);

  // 2. Lower body cabinet (dark wood + stone panels)
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 0.56), woodMat);
  lowerBody.position.set(0, 0.6, -0.02);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  group.add(lowerBody);

  // 3. Upper upright screen housing
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.32, 0.46), obsidianMat);
  upperBody.position.set(0, 1.62, -0.07);
  upperBody.castShadow = true;
  group.add(upperBody);

  // Decorative gold castle crown arch on top
  const crownCap = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.09, 0.52), goldMat);
  crownCap.position.set(0, 2.31, -0.07);
  group.add(crownCap);

  [-0.36, 0, 0.36].forEach((x, idx) => {
    const finH = idx === 1 ? 0.14 : 0.08;
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.06, finH, 4), goldMat);
    fin.position.set(x, 2.36 + finH * 0.5, -0.07);
    group.add(fin);
  });

  // Glowing Teal Neon vertical edge rails (signature cabinet trim!)
  [-0.45, 0.45].forEach((x) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 1.98, 0.03), neonTealMat);
    strip.position.set(x, 1.28, 0.17);
    group.add(strip);
  });

  // 4. Top backlit marquee screen (4 live jackpot meters: Teal / Gold / Purple / Black)
  const marqueeCanvas = document.createElement('canvas');
  marqueeCanvas.width = 512;
  marqueeCanvas.height = 340;
  drawMarqueeCanvas(marqueeCanvas, initialConfig);
  const marqueeTex = trackTex(new THREE.CanvasTexture(marqueeCanvas));
  marqueeTex.colorSpace = THREE.SRGBColorSpace;
  const marqueeMat = new THREE.MeshBasicMaterial({ map: marqueeTex });
  const marqueeMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.52), marqueeMat);
  marqueeMesh.position.set(0, 1.96, 0.165);
  group.add(marqueeMesh);

  // 5. Main 5x3 parchment reel screen
  const reelCanvas = createParchmentScreenCanvas();
  const reelTex = trackTex(new THREE.CanvasTexture(reelCanvas));
  reelTex.colorSpace = THREE.SRGBColorSpace;
  const reelMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.54),
    new THREE.MeshBasicMaterial({ map: reelTex })
  );
  reelMesh.position.set(0, 1.36, 0.165);
  group.add(reelMesh);

  // Gold bezel around reel screen
  const bezelTop = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.03, 0.03), goldMat);
  bezelTop.position.set(0, 1.64, 0.17);
  group.add(bezelTop);
  const bezelBot = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.03, 0.03), goldMat);
  bezelBot.position.set(0, 1.08, 0.17);
  group.add(bezelBot);

  // 6. Side Parchment Paytable plaque (left flank visible from center of room!)
  const payCanvas = createPaytableSideCanvas();
  const payTex = trackTex(new THREE.CanvasTexture(payCanvas));
  payTex.colorSpace = THREE.SRGBColorSpace;
  const payPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.72),
    new THREE.MeshStandardMaterial({ map: payTex, roughness: 0.75 })
  );
  payPlaque.rotation.y = -Math.PI / 2;
  payPlaque.position.set(-0.448, 1.56, -0.07);
  group.add(payPlaque);

  // 7. Slanted Button Deck + Big Gold SPIN button
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.11, 0.24), obsidianMat);
  deck.position.set(0, 0.99, 0.24);
  deck.rotation.x = 0.22;
  group.add(deck);

  const spinBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.06, 0.035, 24),
    new THREE.MeshStandardMaterial({
      color: 0xf0c954,
      emissive: 0xd4af37,
      emissiveIntensity: 0.6,
      roughness: 0.22,
      metalness: 0.75,
    })
  );
  spinBtn.position.set(0.22, 1.055, 0.27);
  spinBtn.rotation.x = 0.22;
  group.add(spinBtn);

  // Small Bet / Boost / Mute buttons along deck
  [-0.28, -0.17, -0.06, 0.05].forEach((bx, i) => {
    const col = i === 2 ? 0x2dd4bf : i === 3 ? 0x7c3aed : 0xd4af37;
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.025, 0.06),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.4 })
    );
    b.position.set(bx, 1.045, 0.27);
    b.rotation.x = 0.22;
    group.add(b);
  });

  // Soft accent light illuminating cabinet face (no heavy shadow overhead!)
  const faceGlow = new THREE.PointLight(0x2dd4bf, 0.85, 2.8, 1.8);
  faceGlow.position.set(0, 1.55, 0.55);
  group.add(faceGlow);

  // 8. Direct clickable hitbox (non-recursive raycast compatible)
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 2.45, 0.78),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, 1.22, 0.04);
  hitMesh.userData = { action: 'bells-cabinet' };
  group.add(hitMesh);

  const updateConfigDisplay = (cfg: MachineConfig) => {
    drawMarqueeCanvas(marqueeCanvas, cfg);
    marqueeTex.needsUpdate = true;
  };

  const setDarkGothic = (isGothic: boolean) => {
    neonTealMat.emissiveIntensity = isGothic ? 2.1 : 1.35;
    faceGlow.color.setHex(isGothic ? 0x2dd4bf : 0x5eead4);
    faceGlow.intensity = isGothic ? 1.15 : 0.7;
  };

  const update = (elapsed: number) => {
    neonTealMat.emissiveIntensity = 1.35 + Math.sin(elapsed * 2.2) * 0.28;
  };

  const dispose = () => {
    textures.forEach((t) => t.dispose());
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => mat?.dispose?.());
      }
    });
  };

  return { group, hitMesh, updateConfigDisplay, setDarkGothic, update, dispose };
}
