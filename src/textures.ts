// Procedural surface textures (floor, paint, wood, the whiteboard drawing),
// painted on canvases so the site ships no image files for them.

import * as THREE from 'three';

function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const v = rnd() > 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${rnd() * alpha})`;
    const s = 1 + rnd() * 2;
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
  for (let i = 0; i < 40; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 40 + rnd() * 160;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const v = rnd() > 0.5 ? 255 : 0;
    gr.addColorStop(0, `rgba(${v},${v},${v},${alpha * 0.5})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

/** Raised-floor tiles: 4 x 4 tiles per texture, each 0.6 m. */
export const floorTexture = (rx: number, rz: number) =>
  canvasTex(1024, 1024, (g) => {
    g.fillStyle = '#3b3f47';
    g.fillRect(0, 0, 1024, 1024);
    speckle(g, 1024, 1024, 9000, 0.07);
    g.strokeStyle = 'rgba(0,0,0,.55)';
    g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      g.beginPath();
      g.moveTo(i * 256, 0);
      g.lineTo(i * 256, 1024);
      g.moveTo(0, i * 256);
      g.lineTo(1024, i * 256);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,.05)';
    g.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      g.beginPath();
      g.moveTo(i * 256 + 3, 0);
      g.lineTo(i * 256 + 3, 1024);
      g.moveTo(0, i * 256 + 3);
      g.lineTo(1024, i * 256 + 3);
      g.stroke();
    }
  }, [rx / 2.4, rz / 2.4]);

export const paintTexture = (base: string, rx: number, ry: number) =>
  canvasTex(512, 512, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    speckle(g, 512, 512, 5000, 0.035);
  }, [rx, ry]);

export const woodTexture = () =>
  canvasTex(1024, 512, (g) => {
    g.fillStyle = '#6b4a2f';
    g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 260; i++) {
      const y = rnd() * 512;
      g.strokeStyle = `rgba(${rnd() > 0.5 ? '30,18,8' : '190,140,90'},${0.05 + rnd() * 0.16})`;
      g.lineWidth = 0.5 + rnd() * 2.5;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x * 0.006 + i) * 5 + (rnd() - 0.5) * 2);
      g.stroke();
    }
  });

/** The whiteboard: Park's backend, drawn in marker. */
export const whiteboardTexture = () =>
  canvasTex(1760, 960, (g) => {
    g.fillStyle = '#f4f5f3';
    g.fillRect(0, 0, 1760, 960);
    // old, half-wiped marker
    g.strokeStyle = 'rgba(60,80,140,.06)';
    g.lineWidth = 26;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(rnd() * 1760, rnd() * 960);
      g.lineTo(rnd() * 1760, rnd() * 960);
      g.stroke();
    }
    const hand = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
    const ink = { k: '#1d2433', b: '#1f4fbf', r: '#c2332b', g: '#1f8a4c' };
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const wob = () => (rnd() - 0.5) * 5;
    const box = (x: number, y: number, w: number, h: number, label: string, c = ink.k, sub?: string) => {
      g.strokeStyle = c;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x + wob(), y + wob());
      g.lineTo(x + w + wob(), y + wob());
      g.lineTo(x + w + wob(), y + h + wob());
      g.lineTo(x + wob(), y + h + wob());
      g.closePath();
      g.stroke();
      g.fillStyle = c;
      g.font = `600 30px ${hand}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, x + w / 2, y + h / 2 - (sub ? 14 : 0));
      if (sub) {
        g.font = `400 21px ${hand}`;
        g.fillText(sub, x + w / 2, y + h / 2 + 20);
      }
    };
    const arrow = (x1: number, y1: number, x2: number, y2: number, c = ink.k, label?: string) => {
      g.strokeStyle = c;
      g.fillStyle = c;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
      const a = Math.atan2(y2 - y1, x2 - x1);
      g.beginPath();
      g.moveTo(x2, y2);
      g.lineTo(x2 - 20 * Math.cos(a - 0.4), y2 - 20 * Math.sin(a - 0.4));
      g.lineTo(x2 - 20 * Math.cos(a + 0.4), y2 - 20 * Math.sin(a + 0.4));
      g.closePath();
      g.fill();
      if (label) {
        g.font = `400 22px ${hand}`;
        g.textAlign = 'center';
        g.fillText(label, (x1 + x2) / 2, (y1 + y2) / 2 - 18);
      }
    };
    g.fillStyle = ink.k;
    g.font = `700 46px ${hand}`;
    g.textAlign = 'left';
    g.fillText('PARK  backend', 60, 70);
    g.strokeStyle = ink.r;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(58, 98);
    g.lineTo(420, 94);
    g.stroke();

    box(60, 190, 210, 90, 'Rider app', ink.b, 'Flutter');
    box(60, 330, 210, 90, 'Captain app', ink.b, 'Flutter');
    box(60, 470, 210, 90, 'Admin', ink.b, 'dashboard');
    box(390, 300, 210, 130, 'API', ink.k, 'NestJS');
    arrow(274, 235, 386, 330, ink.k, 'REST');
    arrow(274, 375, 386, 366);
    arrow(274, 515, 386, 404, ink.k);
    g.font = `400 22px ${hand}`;
    g.fillStyle = ink.g;
    g.fillText('Keycloak + RBAC', 495, 470);
    arrow(170, 424, 170, 640, ink.r);
    g.fillStyle = ink.r;
    g.fillText('MQTT  (live location)', 300, 610);

    // k8s boundary
    g.setLineDash([16, 12]);
    g.strokeStyle = ink.b;
    g.lineWidth = 3;
    g.strokeRect(700, 130, 760, 560);
    g.setLineDash([]);
    g.fillStyle = ink.b;
    g.font = `600 28px ${hand}`;
    g.textAlign = 'left';
    g.fillText('Kubernetes', 716, 162);
    box(740, 200, 200, 84, 'matching');
    box(980, 200, 200, 84, 'dispatch', ink.k, 'multi-offer');
    box(1220, 200, 200, 84, 'pricing', ink.k, 'H3 surge');
    box(740, 330, 200, 84, 'payments', ink.k, 'Stripe');
    box(980, 330, 200, 84, 'wallet', ink.k, 'ledger');
    box(1220, 330, 200, 84, 'notify', ink.k, 'FCM / email');
    arrow(604, 365, 696, 365, ink.k);
    // bus
    g.strokeStyle = ink.r;
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(740, 490);
    g.lineTo(1420, 490);
    g.stroke();
    g.fillStyle = ink.r;
    g.font = `600 30px ${hand}`;
    g.textAlign = 'center';
    g.fillText('K A F K A', 1080, 528);
    for (const x of [840, 1080, 1320]) arrow(x, 418, x, 480, ink.r);
    arrow(170, 640, 736, 492, ink.r);
    box(790, 580, 220, 84, 'PostgreSQL', ink.g);
    box(1150, 580, 220, 84, 'Redis', ink.g, 'cache / geo');

    g.fillStyle = ink.k;
    g.font = `400 26px ${hand}`;
    g.textAlign = 'left';
    g.fillText('→ no lost location updates', 60, 770);
    g.fillText('→ every pound adds up (debit = credit)', 60, 815);
    g.fillText('→ zero-downtime deploys', 60, 860);
    g.fillStyle = ink.g;
    g.fillText('GitHub Actions → Terraform → k8s', 1000, 790);
    g.fillStyle = ink.r;
    g.font = `700 30px ${hand}`;
    g.fillText('DO NOT ERASE!', 1180, 880);
  });

/** The wrap of a thermal mug: a name in script lettering, gold on matte black. */
export const mugTexture = (name: string) =>
  canvasTex(1024, 640, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, 640);
    bg.addColorStop(0, '#1d1a29');
    bg.addColorStop(1, '#0f0e16');
    g.fillStyle = bg;
    g.fillRect(0, 0, 1024, 640);
    g.fillStyle = '#e8c36a';
    g.strokeStyle = '#e8c36a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'italic 700 118px "Segoe Script", "Lucida Handwriting", "Brush Script MT", cursive';
    g.fillText(name, 512, 290);
    // a flourish under the name
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(372, 386);
    g.bezierCurveTo(440, 420, 540, 350, 600, 384);
    g.bezierCurveTo(630, 400, 650, 392, 664, 376);
    g.stroke();
    g.font = '500 26px "JetBrains Mono", monospace';
    g.fillText('200 OK', 512, 452);
    // bands at the rim and the base
    g.fillRect(0, 40, 1024, 5);
    g.fillRect(0, 596, 1024, 5);
  });

const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';

/** The big winner's cheque from NASA Space Apps Cairo 2024, redrawn from the photo. */
export const chequeTexture = () =>
  canvasTex(1400, 668, (g) => {
    g.fillStyle = '#f6f6f2';
    g.fillRect(0, 0, 1400, 668);
    const band = g.createLinearGradient(0, 0, 1400, 0);
    band.addColorStop(0, '#0b1a44');
    band.addColorStop(0.55, '#1c4fa8');
    band.addColorStop(1, '#0d2a6b');
    g.fillStyle = band;
    g.fillRect(0, 0, 1400, 168);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.5})`;
      g.fillRect(rnd() * 1400, rnd() * 168, 2, 2);
    }
    g.fillStyle = '#fff';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = '800 50px "Bricolage Grotesque", sans-serif';
    g.fillText('SPACE APPS', 70, 78);
    g.font = '500 22px "JetBrains Mono", monospace';
    g.fillText('CAIRO · 2024', 72, 122);
    g.textAlign = 'center';
    g.font = '800 64px "Bricolage Grotesque", sans-serif';
    g.fillText('10', 640, 76);
    g.font = '500 19px "Bricolage Grotesque", sans-serif';
    g.fillText('years', 640, 122);
    g.textAlign = 'right';
    g.font = '700 40px "Bricolage Grotesque", sans-serif';
    g.fillText('Innovation University', 1330, 84);

    const rows: [string, string][] = [['AWARD', 'Space Apps Cairo 2024 Winner'], ['TEAM', 'SkyBounds'], ['PRIZE', '20,000']];
    rows.forEach(([label, value], i) => {
      const y = 268 + i * 118;
      g.textAlign = 'left';
      g.fillStyle = '#14161c';
      g.font = '800 46px "Bricolage Grotesque", sans-serif';
      g.fillText(label, 70, y);
      g.strokeStyle = '#14161c';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(300, y + 30);
      g.lineTo(i === 0 ? 1330 : 980, y + 30);
      g.stroke();
      g.fillStyle = '#1f3fae';
      g.font = `600 ${i === 0 ? 58 : 64}px ${HAND}`;
      g.fillText(value, 330, y - 8);
    });
    g.fillStyle = '#5b6170';
    g.font = '600 24px "Bricolage Grotesque", sans-serif';
    g.textAlign = 'left';
    g.fillText('IEEE     ·     Innovation University     ·     Computer Society', 70, 622);
  });

/** A competition ID card on a lanyard. */
export const badgeTexture = (event: string, line: string, name: string, color: string) =>
  canvasTex(380, 568, (g) => {
    g.fillStyle = '#f4f3ee';
    g.fillRect(0, 0, 380, 568);
    g.fillStyle = color;
    g.fillRect(0, 0, 380, 190);
    g.fillRect(0, 528, 380, 40);
    // the slot the clip goes through
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.beginPath();
    g.roundRect(140, 22, 100, 20, 10);
    g.fill();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 44;
    do g.font = `800 ${size}px "Bricolage Grotesque", sans-serif`; while (g.measureText(event).width > 340 && (size -= 2) > 20);
    g.fillText(event, 190, 104);
    g.font = '500 24px "JetBrains Mono", monospace';
    g.fillText(line, 190, 152);
    g.fillStyle = '#14161c';
    g.font = '800 46px "Bricolage Grotesque", sans-serif';
    const [first, ...rest] = name.split(' ');
    g.fillText(first, 190, 286);
    g.fillText(rest.join(' '), 190, 340);
    g.fillStyle = '#5b6170';
    g.font = '500 22px "JetBrains Mono", monospace';
    g.fillText('PARTICIPANT', 190, 410);
    // a barcode, as these always have
    g.fillStyle = '#14161c';
    for (let x = 96, i = 0; x < 284; i++) {
      const w = 2 + ((i * 7) % 5);
      if (i % 2 === 0) g.fillRect(x, 446, w, 52);
      x += w;
    }
  });

// ---- greyscale data maps: bump (surface relief) and roughness (where a surface is shiny or dull) ----
function dataTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, repeat: [number, number]) {
  const tex = canvasTex(w, h, paint, repeat);
  tex.colorSpace = THREE.NoColorSpace; // numbers, not colours
  return tex;
}
const grey = (v: number, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

/** Rolled wall paint: fine orange-peel grain with faint roller bands. */
export const plasterBump = (rx: number, ry: number) =>
  dataTex(512, 512, (g) => {
    g.fillStyle = grey(128);
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16000; i++) {
      g.fillStyle = grey(70 + rnd() * 120, 0.5);
      const s = 1 + rnd() * 2.5;
      g.fillRect(rnd() * 512, rnd() * 512, s, s);
    }
    for (let i = 0; i < 10; i++) {
      g.fillStyle = grey(rnd() > 0.5 ? 150 : 106, 0.12);
      g.fillRect(rnd() * 512, 0, 20 + rnd() * 50, 512);
    }
  }, [rx, ry]);

/** Woven cloth: threads going over and under. */
export const weaveBump = (rx: number, ry: number) =>
  dataTex(64, 64, (g) => {
    g.fillStyle = grey(70);
    g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const over = (i + j) % 2 === 0;
        g.fillStyle = grey(over ? 190 : 120);
        if (over) g.fillRect(i * 8, j * 8 + 1, 8, 6);
        else g.fillRect(i * 8 + 1, j * 8, 6, 8);
      }
    }
  }, [rx, ry]);

/** Wear: patches rubbed shinier or duller, and fine scratches. `base` (0-255) is the average roughness. */
export const wearMap = (rx: number, ry: number, base: number) =>
  dataTex(512, 512, (g) => {
    g.fillStyle = grey(base);
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const r = 20 + rnd() * 110;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, grey(rnd() > 0.5 ? base + 70 : base - 70, 0.4));
      gr.addColorStop(1, grey(base, 0));
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 160; i++) {
      g.strokeStyle = grey(base + 60 + rnd() * 40, 0.3);
      g.lineWidth = 0.6 + rnd();
      const x = rnd() * 512;
      const y = rnd() * 512;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 90, y + (rnd() - 0.5) * 90);
      g.stroke();
    }
  }, [rx, ry]);

/** Brushed metal: long fine streaks. */
export const brushedMap = () =>
  dataTex(256, 256, (g) => {
    g.fillStyle = grey(120);
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = grey(50 + rnd() * 150, 0.25);
      g.fillRect(0, rnd() * 256, 256, 0.5 + rnd() * 1.2);
    }
  }, [1, 1]);
