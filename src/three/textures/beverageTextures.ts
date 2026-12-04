import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalizeTexture(canvas: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function drawNutritionAndBarcode(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(x, y, 66, 36);
  ctx.fillStyle = '#0f172a';
  for (let bx = x + 5; bx < x + 61; bx += 4) {
    ctx.fillRect(bx, y + 5, bx % 3 === 0 ? 2 : 1.5, 24);
  }
}

function drawCanMetallicBands(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.16);
  topGrad.addColorStop(0, '#94a3b8');
  topGrad.addColorStop(0.6, '#e2e8f0');
  topGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, h * 0.14);

  const botGrad = ctx.createLinearGradient(0, h * 0.86, 0, h);
  botGrad.addColorStop(0, '#cbd5e1');
  botGrad.addColorStop(0.5, '#e2e8f0');
  botGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, h * 0.88, w, h * 0.12);
}

// ---------------------------------------------------------------------------
// 330ml & Slim Energy Can Textures (512x512, artwork centered at x = 256)
// ---------------------------------------------------------------------------

export function createCocaColaCanTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 64, 0, 448);
  grad.addColorStop(0, '#dc2626');
  grad.addColorStop(0.5, '#b91c1c');
  grad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Iconic swooping white dynamic ribbon
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, 315);
  ctx.bezierCurveTo(150, 255, 340, 365, 512, 295);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 330);
  ctx.bezierCurveTo(150, 275, 340, 382, 512, 312);
  ctx.stroke();

  // Brand Script
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 60px Georgia, serif';
  ctx.fillText('Coca-Cola', 256, 232);

  ctx.fillStyle = '#fecaca';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('ORIGINAL TASTE · 330ml', 256, 266);

  drawNutritionAndBarcode(ctx, 22, 295);
  drawCanMetallicBands(ctx, 512, 512);
  return finalizeTexture(c);
}

export function createPepsiCanTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 64, 0, 448);
  grad.addColorStop(0, '#1d4ed8');
  grad.addColorStop(0.5, '#004b93');
  grad.addColorStop(1, '#001f4d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Pepsi Globe Emblem centered at (256, 220)
  ctx.save();
  ctx.beginPath();
  ctx.arc(256, 215, 62, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(190, 150, 132, 66);
  ctx.fillStyle = '#004b93';
  ctx.fillRect(190, 216, 132, 66);
  // White curved wave across globe
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(188, 224);
  ctx.bezierCurveTo(230, 195, 282, 238, 324, 200);
  ctx.lineTo(324, 226);
  ctx.bezierCurveTo(282, 258, 230, 220, 188, 244);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 215, 62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('PEPSI', 256, 326);
  ctx.fillStyle = '#bfdbfe';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('COLA · 330ml', 256, 352);

  drawNutritionAndBarcode(ctx, 22, 295);
  drawCanMetallicBands(ctx, 512, 512);
  return finalizeTexture(c);
}

export function createSpriteCanTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 64, 0, 448);
  grad.addColorStop(0, '#16a34a');
  grad.addColorStop(0.55, '#008b47');
  grad.addColorStop(1, '#14532d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Yellow-lime citrus burst
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.ellipse(256, 240, 126, 60, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#84cc16';
  ctx.beginPath();
  ctx.ellipse(256, 240, 114, 50, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // Effervescent bubbles
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  [
    [130, 160, 10],
    [380, 175, 13],
    [145, 340, 8],
    [365, 330, 11]
  ].forEach(([bx, by, br]) => {
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 58px system-ui, sans-serif';
  ctx.fillText('Sprite', 256, 256);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('LEMON-LIME · 330ml', 256, 326);

  drawNutritionAndBarcode(ctx, 22, 295);
  drawCanMetallicBands(ctx, 512, 512);
  return finalizeTexture(c);
}

export function createFantaCanTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 64, 0, 448);
  grad.addColorStop(0, '#fb923c');
  grad.addColorStop(0.5, '#ff6f00');
  grad.addColorStop(1, '#c2410c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Royal blue splash badge
  ctx.save();
  ctx.translate(256, 236);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(-108, -42, 216, 84);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeRect(-108, -42, 216, 84);

  // Green leaf accent
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.ellipse(68, -48, 22, 10, -0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('FANTA', 0, 18);
  ctx.restore();

  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('ORANGE · 330ml', 256, 330);

  drawNutritionAndBarcode(ctx, 22, 295);
  drawCanMetallicBands(ctx, 512, 512);
  return finalizeTexture(c);
}

export function createRedBullCanTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  // Iconic 2x2 blue & silver checkerboard quadrants
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillRect(256, 256, 256, 256);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(256, 0, 256, 256);
  ctx.fillRect(0, 256, 256, 256);

  // Subtle diagonal split accent across middle
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, 198, 512, 116);

  // Golden sun disc + twin red bulls silhouette
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(256, 260, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.ellipse(234, 262, 20, 11, -0.15, 0, Math.PI * 2);
  ctx.ellipse(278, 262, 20, 11, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Brand title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dc2626';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.fillText('Red Bull', 256, 178);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(166, 326, 180, 28);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('ENERGY DRINK', 256, 345);

  drawCanMetallicBands(ctx, 512, 512);
  return finalizeTexture(c);
}

export function createMonsterCanTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle carbon pattern
  ctx.fillStyle = 'rgba(132, 204, 22, 0.06)';
  for (let y = 72; y < 440; y += 16) {
    ctx.fillRect(0, y, 512, 3);
  }

  // Iconic 3 jagged neon-green claw marks
  ctx.fillStyle = '#84cc16';
  [-38, 0, 38].forEach((ox, idx) => {
    ctx.beginPath();
    ctx.moveTo(256 + ox - 13, 128 + idx * 4);
    ctx.lineTo(256 + ox + 12, 134 + idx * 4);
    ctx.lineTo(256 + ox + 4, 262);
    ctx.lineTo(256 + ox - 9, 256);
    ctx.closePath();
    ctx.fill();
  });

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('MONSTER', 256, 324);

  ctx.fillStyle = '#84cc16';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('E N E R G Y', 256, 354);

  drawCanMetallicBands(ctx, 512, 512);
  return finalizeTexture(c);
}

// ---------------------------------------------------------------------------
// PET Bottle Wrap-Around Label Sleeves (512x256)
// ---------------------------------------------------------------------------

export function createCocaColaBottleLabel(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, 198);
  ctx.bezierCurveTo(160, 140, 350, 225, 512, 178);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 62px Georgia, serif';
  ctx.fillText('Coca-Cola', 256, 138);
  ctx.font = 'bold 16px monospace';
  ctx.fillText('ORIGINAL TASTE', 256, 172);
  drawNutritionAndBarcode(ctx, 20, 108);
  return finalizeTexture(c);
}

export function createPepsiBottleLabel(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#004b93';
  ctx.fillRect(0, 0, 512, 256);

  ctx.save();
  ctx.beginPath();
  ctx.arc(176, 128, 52, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(120, 74, 112, 54);
  ctx.fillStyle = '#004b93';
  ctx.fillRect(120, 128, 112, 54);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(120, 118, 112, 20);
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('PEPSI', 246, 146);
  return finalizeTexture(c);
}

export function createSpriteBottleLabel(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#008b47';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#84cc16';
  ctx.beginPath();
  ctx.ellipse(256, 128, 130, 58, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 58px system-ui, sans-serif';
  ctx.fillText('Sprite', 256, 146);
  return finalizeTexture(c);
}

export function createFantaBottleLabel(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#ff6f00';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(136, 56, 240, 144);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(136, 56, 240, 144);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText('FANTA', 256, 148);
  return finalizeTexture(c);
}

export function createStingBottleLabel(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#18181b');
  grad.addColorStop(0.5, '#be123c');
  grad.addColorStop(1, '#18181b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Golden lightning bolt behind brand
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(276, 24);
  ctx.lineTo(212, 134);
  ctx.lineTo(256, 134);
  ctx.lineTo(232, 232);
  ctx.lineTo(308, 114);
  ctx.lineTo(262, 114);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 58px system-ui, sans-serif';
  ctx.fillText('STING', 256, 148);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('ENERGY · BERRY BLAST', 256, 196);
  return finalizeTexture(c);
}

export function createTeaPlusLabel(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#fef3c7');
  grad.addColorStop(1, '#fde68a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#78350f';
  ctx.fillRect(0, 0, 512, 28);
  ctx.fillRect(0, 228, 512, 28);

  // Tea leaf icon
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.ellipse(152, 128, 26, 14, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#78350f';
  ctx.textAlign = 'center';
  ctx.font = '900 46px Georgia, serif';
  ctx.fillText('TEA+', 274, 124);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('TRÀ Ô LONG', 274, 162);
  return finalizeTexture(c);
}

export function createAquafinaLabel(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 512, 34);
  ctx.fillRect(0, 222, 512, 34);

  // Mountain wave silhouette
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(150, 120);
  ctx.lineTo(220, 62);
  ctx.lineTo(270, 96);
  ctx.lineTo(310, 72);
  ctx.lineTo(362, 120);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0369a1';
  ctx.textAlign = 'center';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText('AQUAFINA', 256, 174);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('PURE WATER · 500ml', 256, 202);
  return finalizeTexture(c);
}

// ---------------------------------------------------------------------------
// Chilled Condensation Water-Droplet Bump/Roughness Map (256x256)
// ---------------------------------------------------------------------------

export function createCondensationBumpMap(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 256, 256);

  // Deterministic scattered cold droplets
  for (let i = 0; i < 260; i++) {
    const x = (i * 73 + 19) % 256;
    const y = (i * 137 + 43) % 256;
    const r = 1.2 + (i % 4) * 0.9;
    const g = ctx.createRadialGradient(x, y, 0.2, x, y, r);
    g.addColorStop(0, '#f4f4f4');
    g.addColorStop(0.7, '#b4b4b4');
    g.addColorStop(1, '#787878');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}
