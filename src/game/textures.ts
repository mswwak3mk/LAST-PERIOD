import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface SchoolTextureSet {
  terrazzo: THREE.CanvasTexture;
  terrazzoBump: THREE.CanvasTexture;
  schoolWall: THREE.CanvasTexture;
  schoolWallBump: THREE.CanvasTexture;
  basementWall: THREE.CanvasTexture;
  ceiling: THREE.CanvasTexture;
  courtyardSand: THREE.CanvasTexture;
  woodDesk: THREE.CanvasTexture;
  tealDoor: THREE.CanvasTexture;
  saudiFlag: THREE.CanvasTexture;
  calendar1428: THREE.CanvasTexture;
  scheduleBoard: THREE.CanvasTexture;
  honorRoll: THREE.CanvasTexture;
  acUnit: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  chalkboardNormal: THREE.CanvasTexture;
  chalkboardKhalid: THREE.CanvasTexture;
  crtScreen: THREE.CanvasTexture;
  breakerTex: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  createRoomSign: (arabic: string, sub?: string) => THREE.CanvasTexture;
  disposeAll: () => void;
}

export function createSchoolTextures(maxAnisotropy: number): SchoolTextureSet {
  const all: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    all.push(t);
    return t;
  };

  // 1. Authentic Saudi school terrazzo floor tile (بلاط مزايكو قديم)
  const [terCanvas, tctx] = makeCanvas(512, 512);
  tctx.fillStyle = '#9c9689';
  tctx.fillRect(0, 0, 512, 512);
  // Tile grid 4x4
  const tileSize = 128;
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const shade = 148 + (((tx * 7 + ty * 13) % 5) - 2) * 5;
      tctx.fillStyle = `rgb(${shade + 4}, ${shade}, ${shade - 9})`;
      tctx.fillRect(tx * tileSize + 2, ty * tileSize + 2, tileSize - 4, tileSize - 4);
    }
  }
  // Terrazzo speckles
  let seed = 1428;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const speckColors = ['#4d4a44', '#6d695e', '#c8c0ae', '#3a4640', '#7c6551'];
  for (let i = 0; i < 3600; i++) {
    tctx.fillStyle = speckColors[Math.floor(rand() * speckColors.length)];
    const x = rand() * 512;
    const y = rand() * 512;
    const s = 1 + rand() * 4.5;
    tctx.fillRect(x, y, s, s * (0.6 + rand() * 0.6));
  }
  // Grout lines
  tctx.strokeStyle = 'rgba(42, 39, 34, 0.72)';
  tctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    tctx.beginPath();
    tctx.moveTo(i * tileSize, 0);
    tctx.lineTo(i * tileSize, 512);
    tctx.stroke();
    tctx.beginPath();
    tctx.moveTo(0, i * tileSize);
    tctx.lineTo(512, i * tileSize);
    tctx.stroke();
  }
  const terrazzo = track(finalizeTexture(terCanvas, true, maxAnisotropy, 12, 12));

  // Terrazzo bump
  const [tbCanvas, tbctx] = makeCanvas(256, 256);
  tbctx.fillStyle = '#999999';
  tbctx.fillRect(0, 0, 256, 256);
  tbctx.strokeStyle = '#333333';
  tbctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    tbctx.beginPath();
    tbctx.moveTo(i * 64, 0);
    tbctx.lineTo(i * 64, 256);
    tbctx.stroke();
    tbctx.beginPath();
    tbctx.moveTo(0, i * 64);
    tbctx.lineTo(256, i * 64);
    tbctx.stroke();
  }
  const terrazzoBump = track(finalizeTexture(tbCanvas, false, maxAnisotropy, 12, 12));

  // 2. Classic Saudi school two-tone wall (cream plaster upper + olive-green dado lower)
  const [wCanvas, wctx] = makeCanvas(512, 512);
  wctx.fillStyle = '#c8bca2';
  wctx.fillRect(0, 0, 512, 305);
  // Subtle plaster aging
  for (let i = 0; i < 650; i++) {
    const x = rand() * 512;
    const y = rand() * 305;
    wctx.fillStyle = rand() > 0.5 ? 'rgba(92,80,62,0.06)' : 'rgba(255,248,230,0.05)';
    wctx.fillRect(x, y, 6 + rand() * 20, 4 + rand() * 14);
  }
  // Olive institutional dado band
  wctx.fillStyle = '#4e6353';
  wctx.fillRect(0, 305, 512, 207);
  // Dark green trim stripe
  wctx.fillStyle = '#2d3b30';
  wctx.fillRect(0, 298, 512, 10);
  // Baseboard grime
  const gradBase = wctx.createLinearGradient(0, 450, 0, 512);
  gradBase.addColorStop(0, 'rgba(22,22,18,0)');
  gradBase.addColorStop(1, 'rgba(18,17,14,0.65)');
  wctx.fillStyle = gradBase;
  wctx.fillRect(0, 450, 512, 62);
  // Scuff marks
  for (let i = 0; i < 240; i++) {
    const x = rand() * 512;
    const y = 310 + rand() * 195;
    wctx.fillStyle = 'rgba(25,30,24,0.12)';
    wctx.fillRect(x, y, 2 + rand() * 16, 1 + rand() * 4);
  }
  const schoolWall = track(finalizeTexture(wCanvas, true, maxAnisotropy, 1, 1));
  schoolWall.wrapT = THREE.ClampToEdgeWrapping;

  const [wbCanvas, wbctx] = makeCanvas(256, 256);
  wbctx.fillStyle = '#808080';
  wbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const g = 110 + Math.floor(rand() * 35);
    wbctx.fillStyle = `rgb(${g},${g},${g})`;
    wbctx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }
  wbctx.fillStyle = '#b0b0b0';
  wbctx.fillRect(0, 148, 256, 6);
  const schoolWallBump = track(finalizeTexture(wbCanvas, false, maxAnisotropy, 2, 1));

  // 3. Damp concrete basement wall
  const [bwCanvas, bwctx] = makeCanvas(512, 512);
  bwctx.fillStyle = '#53514b';
  bwctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    const v = 52 + Math.floor(rand() * 45);
    bwctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.22)`;
    bwctx.fillRect(rand() * 512, rand() * 512, 8 + rand() * 36, 4 + rand() * 28);
  }
  // Damp seepage streaks
  for (let i = 0; i < 16; i++) {
    const sx = rand() * 512;
    const sg = bwctx.createLinearGradient(sx, 0, sx, 280 + rand() * 200);
    sg.addColorStop(0, 'rgba(20,24,18,0.5)');
    sg.addColorStop(1, 'rgba(20,24,18,0)');
    bwctx.fillStyle = sg;
    bwctx.fillRect(sx, 0, 6 + rand() * 14, 480);
  }
  const basementWall = track(finalizeTexture(bwCanvas, true, maxAnisotropy, 2, 1));

  // 4. Ceiling concrete plaster
  const [cCanvas, cctx] = makeCanvas(256, 256);
  cctx.fillStyle = '#b8b2a4';
  cctx.fillRect(0, 0, 256, 256);
  cctx.strokeStyle = 'rgba(70,66,58,0.22)';
  cctx.lineWidth = 2;
  cctx.strokeRect(2, 2, 124, 124);
  cctx.strokeRect(130, 2, 124, 124);
  cctx.strokeRect(2, 130, 124, 124);
  cctx.strokeRect(130, 130, 124, 124);
  const ceiling = track(finalizeTexture(cCanvas, true, maxAnisotropy, 8, 8));

  // 5. Outdoor Saudi courtyard sand/asphalt
  const [csCanvas, csctx] = makeCanvas(512, 512);
  csctx.fillStyle = '#8b7e65';
  csctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    const c = 110 + Math.floor(rand() * 48);
    csctx.fillStyle = `rgba(${c + 12},${c},${c - 22},0.35)`;
    csctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 3, 2 + rand() * 3);
  }
  csctx.strokeStyle = 'rgba(218,208,184,0.18)';
  csctx.lineWidth = 3;
  for (let i = 0; i < 512; i += 64) {
    csctx.beginPath();
    csctx.moveTo(i, 0);
    csctx.lineTo(i, 512);
    csctx.stroke();
  }
  const courtyardSand = track(finalizeTexture(csCanvas, true, maxAnisotropy, 16, 16));

  // 6. Old classroom wood desk
  const [wdCanvas, wdctx] = makeCanvas(256, 256);
  wdctx.fillStyle = '#9c7849';
  wdctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    wdctx.fillStyle = rand() > 0.5 ? 'rgba(65,42,20,0.14)' : 'rgba(220,185,130,0.1)';
    wdctx.fillRect(0, y, 256, 2);
  }
  // Authentic student pencil doodles
  wdctx.strokeStyle = 'rgba(30,30,30,0.28)';
  wdctx.lineWidth = 1.5;
  wdctx.beginPath();
  wdctx.moveTo(40, 110);
  wdctx.lineTo(95, 118);
  wdctx.stroke();
  const woodDesk = track(finalizeTexture(wdCanvas, true, maxAnisotropy, 1, 1));

  // 7. Teal-gray Saudi school metal door
  const [dCanvas, dctx] = makeCanvas(256, 512);
  dctx.fillStyle = '#364d4d';
  dctx.fillRect(0, 0, 256, 512);
  dctx.strokeStyle = '#1f2c2c';
  dctx.lineWidth = 10;
  dctx.strokeRect(10, 10, 236, 492);
  dctx.strokeStyle = '#4e6969';
  dctx.lineWidth = 4;
  dctx.strokeRect(30, 32, 196, 180);
  dctx.strokeRect(30, 240, 196, 230);
  // Frosted door glass panel
  dctx.fillStyle = '#6f8786';
  dctx.fillRect(62, 62, 132, 116);
  dctx.fillStyle = 'rgba(255,250,235,0.2)';
  dctx.fillRect(62, 62, 32, 116);
  const tealDoor = track(finalizeTexture(dCanvas, true, maxAnisotropy, 1, 1));
  tealDoor.wrapS = THREE.ClampToEdgeWrapping;
  tealDoor.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Saudi flag
  const [fCanvas, fctx] = makeCanvas(512, 320);
  fctx.fillStyle = '#0f5c2e';
  fctx.fillRect(0, 0, 512, 320);
  fctx.fillStyle = '#ecebe2';
  fctx.font = 'bold 42px "Amiri", serif';
  fctx.textAlign = 'center';
  fctx.fillText('لا إله إلا الله محمد رسول الله', 256, 152);
  // Sword silhouette
  fctx.fillRect(118, 196, 276, 9);
  fctx.fillRect(365, 186, 10, 29);
  fctx.beginPath();
  fctx.arc(388, 200, 10, 0, Math.PI * 2);
  fctx.fill();
  const saudiFlag = track(finalizeTexture(fCanvas, true, maxAnisotropy, 1, 1));
  saudiFlag.wrapS = THREE.ClampToEdgeWrapping;
  saudiFlag.wrapT = THREE.ClampToEdgeWrapping;

  // 9. Umm al-Qura Calendar 1428 AH
  const [calCanvas, calctx] = makeCanvas(256, 360);
  calctx.fillStyle = '#dfd8c7';
  calctx.fillRect(0, 0, 256, 360);
  calctx.fillStyle = '#184b32';
  calctx.fillRect(0, 0, 256, 76);
  calctx.fillStyle = '#f2ede1';
  calctx.font = 'bold 26px "Cairo", sans-serif';
  calctx.textAlign = 'center';
  calctx.fillText('تقويم أم القرى', 128, 36);
  calctx.font = 'bold 20px "Cairo", sans-serif';
  calctx.fillText('شوال 1428 هـ', 128, 64);
  calctx.fillStyle = '#7c2520';
  calctx.font = 'bold 96px "IBM Plex Mono", monospace';
  calctx.fillText('18', 128, 215);
  calctx.fillStyle = '#2d2b26';
  calctx.font = 'bold 24px "Cairo", sans-serif';
  calctx.fillText('الاثنين – 2007 م', 128, 275);
  calctx.font = '18px "Cairo", sans-serif';
  calctx.fillText('الحصة الأخيرة: 01:42', 128, 322);
  const calendar1428 = track(finalizeTexture(calCanvas, true, maxAnisotropy, 1, 1));
  calendar1428.wrapS = THREE.ClampToEdgeWrapping;
  calendar1428.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Class schedule board (جدول الحصص)
  const [schCanvas, schctx] = makeCanvas(512, 320);
  schctx.fillStyle = '#e3dccb';
  schctx.fillRect(0, 0, 512, 320);
  schctx.strokeStyle = '#334d3e';
  schctx.lineWidth = 8;
  schctx.strokeRect(4, 4, 504, 312);
  schctx.fillStyle = '#1e3c2b';
  schctx.font = 'bold 26px "Cairo", sans-serif';
  schctx.textAlign = 'center';
  schctx.fillText('جدول الحصص – الصف الثاني متوسط (أ)', 256, 42);
  const subjects = ['قرآن', 'رياضيات', 'علوم', 'لغة عربية', 'تاريخ', 'إنجليزي', 'انتظار'];
  // Column headers 1..7 (with last 3 highlighted for bell schedule clue)
  for (let c = 0; c < 7; c++) {
    const x = 24 + c * 66;
    schctx.fillStyle = c >= 4 ? '#8e2a23' : '#244533';
    schctx.fillRect(x, 54, 66, 22);
    schctx.fillStyle = '#f2ede1';
    schctx.font = 'bold 14px "IBM Plex Mono", monospace';
    schctx.fillText(String(c + 1), x + 33, 70);
  }
  schctx.strokeStyle = '#4f5d52';
  schctx.lineWidth = 2;
  for (let r = 0; r < 5; r++) {
    const y = 78 + r * 42;
    schctx.strokeRect(24, y, 464, 42);
    for (let c = 0; c < 7; c++) {
      const x = 24 + c * 66;
      schctx.beginPath();
      schctx.moveTo(x, y);
      schctx.lineTo(x, y + 42);
      schctx.stroke();
      schctx.fillStyle = r === 0 && c >= 4 ? '#8e2a23' : '#262925';
      schctx.font = 'bold 14px "Cairo", sans-serif';
      schctx.fillText(subjects[(c + r) % 7], x + 33, y + 26);
    }
  }
  const scheduleBoard = track(finalizeTexture(schCanvas, true, maxAnisotropy, 1, 1));
  scheduleBoard.wrapS = THREE.ClampToEdgeWrapping;
  scheduleBoard.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Honor Roll (لوحة الشرف)
  const [hrCanvas, hrctx] = makeCanvas(512, 320);
  hrctx.fillStyle = '#243a30';
  hrctx.fillRect(0, 0, 512, 320);
  hrctx.strokeStyle = '#b99352';
  hrctx.lineWidth = 10;
  hrctx.strokeRect(10, 10, 492, 300);
  hrctx.fillStyle = '#d9b56c';
  hrctx.font = 'bold 34px "Amiri", serif';
  hrctx.textAlign = 'center';
  hrctx.fillText('لوحة الشرف – عام 1428 هـ', 256, 60);
  const names = ['1. خالد المنصور', '2. فيصل الدوسري', '3. فهد القحطاني', '4. سعيد (مُشطب)'];
  names.forEach((n, idx) => {
    hrctx.fillStyle = idx === 3 ? '#c65448' : '#e6dfcf';
    hrctx.font = 'bold 24px "Cairo", sans-serif';
    hrctx.fillText(n, 256, 125 + idx * 46);
  });
  const honorRoll = track(finalizeTexture(hrCanvas, true, maxAnisotropy, 1, 1));
  honorRoll.wrapS = THREE.ClampToEdgeWrapping;
  honorRoll.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Window AC Unit grill (مكيف شباك قديم)
  const [acCanvas, acctx] = makeCanvas(256, 160);
  acctx.fillStyle = '#c8c3b3';
  acctx.fillRect(0, 0, 256, 160);
  acctx.fillStyle = '#333633';
  for (let y = 20; y < 140; y += 10) {
    acctx.fillRect(18, y, 168, 5);
  }
  acctx.fillStyle = '#8b887b';
  acctx.fillRect(198, 22, 42, 116);
  acctx.fillStyle = '#252625';
  acctx.beginPath();
  acctx.arc(219, 52, 12, 0, Math.PI * 2);
  acctx.fill();
  acctx.beginPath();
  acctx.arc(219, 98, 12, 0, Math.PI * 2);
  acctx.fill();
  const acUnit = track(finalizeTexture(acCanvas, true, maxAnisotropy, 1, 1));
  acUnit.wrapS = THREE.ClampToEdgeWrapping;
  acUnit.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Wall clock frozen at 01:42
  const [clkCanvas, clkctx] = makeCanvas(256, 256);
  clkctx.fillStyle = '#e8e2d2';
  clkctx.beginPath();
  clkctx.arc(128, 128, 120, 0, Math.PI * 2);
  clkctx.fill();
  clkctx.strokeStyle = '#2b2b27';
  clkctx.lineWidth = 10;
  clkctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    clkctx.beginPath();
    clkctx.moveTo(128 + Math.sin(a) * 86, 128 - Math.cos(a) * 86);
    clkctx.lineTo(128 + Math.sin(a) * 102, 128 - Math.cos(a) * 102);
    clkctx.stroke();
  }
  // Hour hand at ~1:42
  const hAngle = ((1 + 42 / 60) / 12) * Math.PI * 2;
  clkctx.lineWidth = 9;
  clkctx.beginPath();
  clkctx.moveTo(128, 128);
  clkctx.lineTo(128 + Math.sin(hAngle) * 58, 128 - Math.cos(hAngle) * 58);
  clkctx.stroke();
  // Minute hand at 42
  const mAngle = (42 / 60) * Math.PI * 2;
  clkctx.lineWidth = 6;
  clkctx.beginPath();
  clkctx.moveTo(128, 128);
  clkctx.lineTo(128 + Math.sin(mAngle) * 86, 128 - Math.cos(mAngle) * 86);
  clkctx.stroke();
  clkctx.fillStyle = '#8e2a23';
  clkctx.beginPath();
  clkctx.arc(128, 128, 7, 0, Math.PI * 2);
  clkctx.fill();
  const clockFace = track(finalizeTexture(clkCanvas, true, maxAnisotropy, 1, 1));
  clockFace.wrapS = THREE.ClampToEdgeWrapping;
  clockFace.wrapT = THREE.ClampToEdgeWrapping;

  // 14. Green chalkboard (normal & Khalid reveal)
  const drawChalk = (revealKhalid: boolean) => {
    const [chCanvas, chctx] = makeCanvas(1024, 384);
    chctx.fillStyle = '#1f3b2c';
    chctx.fillRect(0, 0, 1024, 384);
    for (let i = 0; i < 600; i++) {
      chctx.fillStyle = 'rgba(220,235,220,0.04)';
      chctx.fillRect(rand() * 1024, rand() * 384, 18 + rand() * 55, 8 + rand() * 20);
    }
    chctx.strokeStyle = '#6c5234';
    chctx.lineWidth = 18;
    chctx.strokeRect(0, 0, 1024, 384);
    chctx.fillStyle = 'rgba(235,235,225,0.85)';
    chctx.textAlign = 'center';
    chctx.font = 'bold 34px "Cairo", sans-serif';
    chctx.fillText('بسم الله الرحمن الرحيم', 512, 68);
    chctx.font = 'bold 26px "Cairo", sans-serif';
    chctx.textAlign = 'right';
    chctx.fillText('التاريخ: 1428/10/18 هـ', 960, 122);
    chctx.fillText('المادة: رياضيات – ثاني متوسط', 960, 168);
    chctx.textAlign = 'left';
    chctx.fillText('الحصة السابعة: 01:42', 64, 122);
    if (revealKhalid) {
      chctx.fillStyle = 'rgba(218, 92, 78, 0.94)';
      chctx.textAlign = 'center';
      chctx.font = 'bold 72px "Amiri", serif';
      chctx.fillText('خالد... لا تتأخر عن الحصة الأخيرة', 512, 275);
    } else {
      chctx.fillStyle = 'rgba(220, 224, 214, 0.65)';
      chctx.textAlign = 'center';
      chctx.font = 'bold 32px "Cairo", sans-serif';
      chctx.fillText('الواجب: تنظيم دفاتر الفصل قبل الانصراف', 512, 265);
    }
    const tex = track(finalizeTexture(chCanvas, true, maxAnisotropy, 1, 1));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const chalkboardNormal = drawChalk(false);
  const chalkboardKhalid = drawChalk(true);

  // 15. Old CRT Computer screen
  const [crtCanvas, crtctx] = makeCanvas(256, 192);
  crtctx.fillStyle = '#0b1e16';
  crtctx.fillRect(0, 0, 256, 192);
  crtctx.fillStyle = '#53d189';
  crtctx.font = 'bold 14px "IBM Plex Mono", monospace';
  crtctx.fillText('AL-NOOR SCHOOL PC-04', 18, 34);
  crtctx.fillText('YEAR: 1428 AH', 18, 60);
  crtctx.fillText('USER: ADMIN_LAB', 18, 86);
  crtctx.fillText('STATUS: LOCKED [E]', 18, 126);
  crtctx.fillStyle = '#388e5b';
  crtctx.fillRect(18, 146, 120, 12);
  const crtScreen = track(finalizeTexture(crtCanvas, true, maxAnisotropy, 1, 1));
  crtScreen.wrapS = THREE.ClampToEdgeWrapping;
  crtScreen.wrapT = THREE.ClampToEdgeWrapping;

  // 16. Breaker panel texture
  const [bpCanvas, bpctx] = makeCanvas(256, 320);
  bpctx.fillStyle = '#4f5557';
  bpctx.fillRect(0, 0, 256, 320);
  bpctx.strokeStyle = '#1f2324';
  bpctx.lineWidth = 8;
  bpctx.strokeRect(8, 8, 240, 304);
  bpctx.fillStyle = '#d4a038';
  bpctx.fillRect(62, 34, 132, 36);
  bpctx.fillStyle = '#1c1810';
  bpctx.font = 'bold 20px "Cairo", sans-serif';
  bpctx.textAlign = 'center';
  bpctx.fillText('لوحة الكهرباء', 128, 60);
  for (let i = 0; i < 4; i++) {
    bpctx.fillStyle = '#202223';
    bpctx.fillRect(46 + i * 44, 128, 28, 110);
    bpctx.fillStyle = i === 1 ? '#b03227' : '#3a9158';
    bpctx.fillRect(50 + i * 44, 140 + (i === 1 ? 52 : 12), 20, 34);
  }
  const breakerTex = track(finalizeTexture(bpCanvas, true, maxAnisotropy, 1, 1));
  breakerTex.wrapS = THREE.ClampToEdgeWrapping;
  breakerTex.wrapT = THREE.ClampToEdgeWrapping;

  // 17. Soft radial contact shadow disc
  const [shCanvas, shctx] = makeCanvas(128, 128);
  const shGrad = shctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.6)');
  shGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shctx.fillStyle = shGrad;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadow = track(finalizeTexture(shCanvas, true, 1, 1, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  const createRoomSign = (arabic: string, sub?: string): THREE.CanvasTexture => {
    const [sc, sctx] = makeCanvas(512, 128);
    sctx.fillStyle = '#1d3a2c';
    sctx.fillRect(0, 0, 512, 128);
    sctx.strokeStyle = '#c8b37b';
    sctx.lineWidth = 6;
    sctx.strokeRect(6, 6, 500, 116);
    sctx.fillStyle = '#f2ede1';
    sctx.font = 'bold 42px "Cairo", sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText(arabic, 256, sub ? 66 : 80);
    if (sub) {
      sctx.fillStyle = '#c8b37b';
      sctx.font = 'bold 20px "IBM Plex Mono", monospace';
      sctx.fillText(sub, 256, 102);
    }
    const tex = track(finalizeTexture(sc, true, maxAnisotropy, 1, 1));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };

  return {
    terrazzo,
    terrazzoBump,
    schoolWall,
    schoolWallBump,
    basementWall,
    ceiling,
    courtyardSand,
    woodDesk,
    tealDoor,
    saudiFlag,
    calendar1428,
    scheduleBoard,
    honorRoll,
    acUnit,
    clockFace,
    chalkboardNormal,
    chalkboardKhalid,
    crtScreen,
    breakerTex,
    contactShadow,
    createRoomSign,
    disposeAll: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
