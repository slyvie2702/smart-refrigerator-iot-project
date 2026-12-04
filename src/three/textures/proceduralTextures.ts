import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export function createFloorTileTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [rc, rctx] = makeCanvas(512, 512);

  // Cream ceramic tile base
  ctx.fillStyle = '#d6d3cd';
  ctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#7a7a7a'; // ~0.48 roughness on tiles
  rctx.fillRect(0, 0, 512, 512);

  // Subtle terrazzo speckles
  for (let i = 0; i < 650; i++) {
    const x = (i * 197) % 512;
    const y = (i * 313) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(120,113,108,0.14)' : 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, y, 2, 2);
  }

  // 2x2 tiles per repeat (60cm x 60cm each -> 1.2m repeat)
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 6;
  rctx.strokeStyle = '#dcdcdc'; // matte grout
  rctx.lineWidth = 6;
  [0, 256].forEach((pos) => {
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, 512);
    ctx.moveTo(0, pos);
    ctx.lineTo(512, pos);
    ctx.stroke();

    rctx.beginPath();
    rctx.moveTo(pos, 0);
    rctx.lineTo(pos, 512);
    rctx.moveTo(0, pos);
    rctx.lineTo(512, pos);
    rctx.stroke();
  });

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 6);

  return { map, roughnessMap };
}

export function createSubwayTileTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 512, 256);

  const rows = 4;
  const cols = 4;
  const w = 512 / cols;
  const h = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : w / 2;
    for (let col = -1; col <= cols; col++) {
      const x = col * w + offset;
      const y = r * h;
      ctx.fillStyle = (r + col) % 2 === 0 ? '#f8fafc' : '#f1f5f9';
      ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  return tex;
}

export function createFoilTapeTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(256, 128);
  const [bc, bctx] = makeCanvas(256, 128);

  const grad = ctx.createLinearGradient(0, 0, 256, 128);
  grad.addColorStop(0, '#cbd5e1');
  grad.addColorStop(0.5, '#f1f5f9');
  grad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 128);

  // Subtle foil crinkle creases
  for (let i = 0; i < 40; i++) {
    const x1 = (i * 47) % 256;
    const y1 = (i * 29) % 128;
    const x2 = x1 + ((i % 2 === 0 ? 1 : -1) * 28);
    const y2 = y1 + ((i % 3 === 0 ? 1 : -1) * 18);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(51,65,85,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    bctx.strokeStyle = i % 2 === 0 ? '#b0b0b0' : '#505050';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.moveTo(x1, y1);
    bctx.lineTo(x2, y2);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bc);
  return { map, bumpMap };
}

export function createDrinkLabelTexture(
  brand: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  textHex = '#ffffff'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal stripe accent
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(0, 82);
  ctx.lineTo(256, 54);
  ctx.lineTo(256, 118);
  ctx.lineTo(0, 146);
  ctx.closePath();
  ctx.fill();

  // Top & bottom metallic rims
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillRect(0, 242, 256, 14);

  // Brand typography (centered twice around circumference for visibility from all angles)
  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(brand, 128, 114);
  ctx.font = 'bold 14px monospace';
  ctx.fillText(subtitle, 128, 140);

  // Nutrition / barcode block on back
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(88, 174, 80, 34);
  ctx.fillStyle = '#0f172a';
  for (let x = 94; x < 162; x += 5) {
    ctx.fillRect(x, 180, x % 2 === 0 ? 2 : 3, 22);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

export function createPriceRailTexture(prices: string[]): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 48);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 48);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 512, 8);

  const slotW = 512 / prices.length;
  prices.forEach((p, idx) => {
    const cx = idx * slotW + slotW / 2;
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(idx * slotW + 10, 12, slotW - 20, 30);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(p, cx, 33);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAisleSignTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ĐỒ UỐNG LẠNH', 256, 58);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('COLD BEVERAGES · 2°C – 6°C', 256, 94);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnackBoxTexture(title: string, colorHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(16, 16, 224, 224);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 124);
  ctx.font = 'bold 14px monospace';
  ctx.fillText('N02 MART', 128, 162);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPullDecalTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 128);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 64, 128);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, 58, 122);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PULL', 32, 54);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('MỞ', 32, 86);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createEsp32AntennaTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 64);
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 128, 64);
  // Gold meander PCB WiFi trace
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(14, 52);
  ctx.lineTo(14, 16);
  ctx.lineTo(36, 16);
  ctx.lineTo(36, 44);
  ctx.lineTo(58, 44);
  ctx.lineTo(58, 16);
  ctx.lineTo(80, 16);
  ctx.lineTo(80, 44);
  ctx.lineTo(106, 44);
  ctx.lineTo(106, 16);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
