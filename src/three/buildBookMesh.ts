import * as THREE from 'three';
import type { LibraryBook } from '../types';

export interface Book3DAssembly {
  book: LibraryBook;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  coverMat: THREE.MeshStandardMaterial;
  basePos: THREE.Vector3;
  baseRotY: number;
  hoverAmount: number;
  pullAmount: number;
  dispose: () => void;
}

function drawBookCoverCanvas(book: LibraryBook, side: 'front' | 'spine'): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = side === 'front' ? 256 : 96;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Leather gradient
  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  if (book.cover.leatherType === 'blood-red-leather') {
    grad.addColorStop(0, '#4A1019');
    grad.addColorStop(0.5, '#2B080D');
    grad.addColorStop(1, '#150407');
  } else if (book.cover.leatherType === 'dark-wood-leather') {
    grad.addColorStop(0, '#2B1B12');
    grad.addColorStop(0.5, '#170F0A');
    grad.addColorStop(1, '#0B0705');
  } else {
    grad.addColorStop(0, '#1B1A18');
    grad.addColorStop(0.5, '#100F0E');
    grad.addColorStop(1, '#060606');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle leather pebble grain
  ctx.fillStyle = 'rgba(255, 225, 160, 0.03)';
  for (let i = 0; i < 160; i++) {
    const gx = (i * 53) % canvas.width;
    const gy = (i * 97) % canvas.height;
    ctx.fillRect(gx, gy, 2, 2);
  }

  ctx.strokeStyle = '#D4AF37';
  ctx.fillStyle = '#D4AF37';

  if (side === 'spine') {
    // Raised gold spine bands
    [32, 74, 290, 344].forEach((y) => {
      ctx.fillStyle = '#B89226';
      ctx.fillRect(4, y, canvas.width - 8, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(4, y + 5, canvas.width - 8, 2);
    });

    // Gold gothic W on top of spine
    ctx.strokeStyle = '#EBD078';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(28, 44);
    ctx.lineTo(35, 64);
    ctx.lineTo(48, 50);
    ctx.lineTo(61, 64);
    ctx.lineTo(68, 44);
    ctx.stroke();

    // Vertical spine title
    ctx.save();
    ctx.translate(canvas.width / 2, 184);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#EBD078';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shortTitle = book.title.length > 20 ? `${book.title.slice(0, 18)}…` : book.title;
    ctx.fillText(shortTitle, 0, 0);
    ctx.restore();

    // Bottom author initials
    ctx.fillStyle = '#D4AF37';
    ctx.font = '10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('VELUMIRATIO', canvas.width / 2, 368);
    return canvas;
  }

  // Front cover gold filigree frame
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(212,175,55,0.45)';
  ctx.strokeRect(22, 22, canvas.width - 44, canvas.height - 44);

  // Top: Gold W monogram
  ctx.strokeStyle = '#EBD078';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(96, 48);
  ctx.lineTo(108, 86);
  ctx.lineTo(128, 62);
  ctx.lineTo(148, 86);
  ctx.lineTo(160, 48);
  ctx.stroke();

  // Middle: Title + Author
  ctx.fillStyle = '#F2DA8B';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  const words = book.title.split(' ');
  let line = '';
  let yPos = 154;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 186) {
      ctx.fillText(line, canvas.width / 2, yPos);
      line = w;
      yPos += 24;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, canvas.width / 2, yPos);

  ctx.fillStyle = '#D8CEBE';
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText(book.author, canvas.width / 2, yPos + 32);

  // Bottom: Tiny Castle Sketch + Label
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(86, 336);
  ctx.lineTo(170, 336);
  ctx.moveTo(100, 336);
  ctx.lineTo(100, 314);
  ctx.lineTo(108, 304);
  ctx.lineTo(116, 314);
  ctx.lineTo(116, 336);
  ctx.moveTo(120, 336);
  ctx.lineTo(120, 306);
  ctx.lineTo(128, 294);
  ctx.lineTo(136, 306);
  ctx.lineTo(136, 336);
  ctx.moveTo(140, 336);
  ctx.lineTo(140, 314);
  ctx.lineTo(148, 304);
  ctx.lineTo(156, 314);
  ctx.lineTo(156, 336);
  ctx.stroke();

  ctx.fillStyle = '#D4AF37';
  ctx.font = '10px Georgia, serif';
  ctx.fillText("VELUMIRATIO'S CASTLE", canvas.width / 2, 354);

  return canvas;
}

export function buildInteractiveBookMesh(
  book: LibraryBook,
  width = 0.09,
  height = 0.44,
  depth = 0.31
): Book3DAssembly {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const group = new THREE.Group();

  const frontTex = track(new THREE.CanvasTexture(drawBookCoverCanvas(book, 'front')));
  frontTex.colorSpace = THREE.SRGBColorSpace;
  const spineTex = track(new THREE.CanvasTexture(drawBookCoverCanvas(book, 'spine')));
  spineTex.colorSpace = THREE.SRGBColorSpace;

  const leatherHex =
    book.cover.leatherType === 'blood-red-leather'
      ? 0x3a0b12
      : book.cover.leatherType === 'dark-wood-leather'
      ? 0x22160f
      : 0x151413;

  const coverMat = track(
    new THREE.MeshStandardMaterial({
      color: leatherHex,
      roughness: 0.52,
      metalness: 0.14,
      emissive: 0x3b2a08,
      emissiveIntensity: 0,
    })
  );
  const frontMat = track(
    new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: 0.46,
      metalness: 0.22,
      emissive: 0x453108,
      emissiveIntensity: 0,
    })
  );
  if (book.coverImageUrl) {
    const loader = new THREE.TextureLoader();
    loader.load(book.coverImageUrl, (loadedTex) => {
      loadedTex.colorSpace = THREE.SRGBColorSpace;
      disposables.push(loadedTex);
      frontMat.map = loadedTex;
      frontMat.needsUpdate = true;
    });
  }
  const spineMat = track(
    new THREE.MeshStandardMaterial({
      map: spineTex,
      roughness: 0.45,
      metalness: 0.22,
      emissive: 0x453108,
      emissiveIntensity: 0,
    })
  );
  const pageMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe9dec8,
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  // Page block recessed slightly between front/back boards
  const pagesMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(width * 0.78, height * 0.94, depth * 0.94)),
    pageMat
  );
  pagesMesh.position.set(0, 0, -0.008);
  pagesMesh.castShadow = true;
  group.add(pagesMesh);

  // Spine facing viewer (+Z)
  const spineMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(width, height, 0.018)),
    spineMat
  );
  spineMesh.position.set(0, 0, depth / 2 - 0.006);
  spineMesh.castShadow = true;
  group.add(spineMesh);

  // Left & Right boards (so when pulled and rotated you see the ornate front cover!)
  const frontBoard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, height, depth)),
    frontMat
  );
  frontBoard.position.set(-width / 2 + 0.006, 0, 0);
  frontBoard.castShadow = true;
  group.add(frontBoard);

  const backBoard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, height, depth)),
    coverMat
  );
  backBoard.position.set(width / 2 - 0.006, 0, 0);
  backBoard.castShadow = true;
  group.add(backBoard);

  // Invisible generous hit box for easy touch tapping on mobile
  const hitMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(width + 0.06, height + 0.06, depth + 0.14)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitMesh.position.set(0, 0, 0.04);
  group.add(hitMesh);

  return {
    book,
    group,
    hitMesh,
    coverMat: frontMat,
    basePos: new THREE.Vector3(),
    baseRotY: 0,
    hoverAmount: 0,
    pullAmount: 0,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
