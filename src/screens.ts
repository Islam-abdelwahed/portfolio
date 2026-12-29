// Every screen in the room is a 2D canvas drawn here and used as a texture.
// The data on them is illustrative: it shows the kind of thing each system
// does, not real production figures.

import * as THREE from 'three';

const C = {
  bg: '#0a0e22', panel: '#131938', line: '#252d5c', text: '#dfe3f8', muted: '#7d88bb',
  amber: '#ffb238', teal: '#5eead4', red: '#ff6b5e', green: '#6ee7a0', blue: '#6aa5ff',
};
const MONO = '"JetBrains Mono", Consolas, monospace';
const SANS = '"Bricolage Grotesque", system-ui, sans-serif';

type G = CanvasRenderingContext2D;
export interface Screen {
  tex: THREE.CanvasTexture;
  aspect: number;
  draw(t: number): void;
}

function make(w: number, h: number, paint: (g: G, t: number, w: number, h: number) => void): Screen {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const s: Screen = {
    tex,
    aspect: w / h,
    draw(t) {
      g.save();
      paint(g, t, w, h);
      g.restore();
      tex.needsUpdate = true;
    },
  };
  s.draw(0);
  return s;
}

function frame(g: G, w: number, h: number, title: string, accent = C.amber) {
  g.fillStyle = C.bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = C.panel;
  g.fillRect(0, 0, w, 40);
  g.fillStyle = accent;
  g.fillRect(0, 40, w, 2);
  ['#ff6b5e', '#ffb238', '#6ee7a0'].forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(22 + i * 20, 20, 6, 0, 7);
    g.fill();
  });
  g.fillStyle = C.muted;
  g.font = `500 16px ${MONO}`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(title, 92, 21);
}

function rr(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

// ---- terminal: types its lines out, pauses, starts again ----------------------
type Line = [text: string, color?: string];
function terminal(title: string, lines: Line[], speed = 26) {
  const total = lines.reduce((n, l) => n + l[0].length + 6, 0);
  return make(640, 400, (g, t, w, h) => {
    frame(g, w, h, title);
    let budget = t === 0 ? total : (t * speed) % (total + speed * 5);
    g.font = `400 19px ${MONO}`;
    g.textBaseline = 'top';
    let y = 60;
    let cx = 22;
    let cy = y;
    for (const [text, color] of lines) {
      if (budget <= 0) break;
      const isCmd = text.startsWith('$');
      const n = isCmd ? Math.min(text.length, Math.floor(budget)) : text.length;
      budget -= isCmd ? text.length + 6 : 6;
      g.fillStyle = color ?? (isCmd ? C.text : C.muted);
      if (isCmd) {
        g.fillStyle = C.amber;
        g.fillText('$', 22, y);
        g.fillStyle = C.text;
        g.fillText(text.slice(1, n), 34, y);
        cx = 34 + g.measureText(text.slice(1, n)).width;
      } else {
        g.fillText(text, 22, y);
        cx = 22;
      }
      cy = isCmd && n < text.length ? y : y + 26;
      if (!(isCmd && n < text.length)) cx = 22;
      y += 26;
    }
    if (Math.floor(t * 2) % 2 === 0) {
      g.fillStyle = C.amber;
      g.fillRect(cx + 3, cy + 1, 10, 19);
    }
  });
}

export const heroTerminal = () =>
  terminal('islam@prod: ~', [
    ['$ ssh islam@prod'],
    ['Welcome to ISLAM-01 · Cairo, EG', C.teal],
    ['$ whoami'],
    ['backend developer'],
    ['$ kubectl get pods -n park'],
    ['matching-7d9f4    1/1   Running', C.green],
    ['dispatch-9b1e2    1/1   Running', C.green],
    ['payments-5c2a8    1/1   Running', C.green],
    ['$ uptime'],
    ['up since 2024, load: coffee'],
  ]);

export const contactTerminal = () =>
  terminal('islam@prod: ~', [
    ['$ curl -X POST /contact \\'],
    ['    -d \'{"from":"you"}\''],
    [''],
    ['HTTP/1.1 200 OK', C.green],
    ['{', C.text],
    ['  "status": "let\'s talk",', C.amber],
    ['  "via": "email"', C.amber],
    ['}', C.text],
    ['$ exit'],
  ], 20);

// ---- Park: live hex map --------------------------------------------------------
export const dispatchMap = () =>
  make(800, 500, (g, t, w, h) => {
    frame(g, w, h, 'park · live dispatch', C.teal);
    const R = 22;
    const dx = R * Math.sqrt(3);
    const route: [number, number][] = [[90, 430], [210, 360], [330, 380], [450, 280], [560, 300], [680, 180]];
    g.save();
    g.beginPath();
    g.rect(0, 42, w, h - 42);
    g.clip();
    for (let r = 0; r < 14; r++) {
      for (let c = 0; c < 22; c++) {
        const x = c * dx + (r & 1 ? dx / 2 : 0);
        const y = 60 + r * R * 1.5;
        const heat =
          0.5 + 0.5 * Math.sin(c * 0.5 + t * 0.5) * Math.cos(r * 0.6 - t * 0.35) +
          0.6 * Math.exp(-((x - 450) ** 2 + (y - 280) ** 2) / 9000);
        const k = Math.max(0, Math.min(1, heat));
        g.fillStyle = `rgb(${24 + k * 220 | 0},${34 + k * 80 | 0},${90 - k * 30 | 0})`;
        g.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = Math.PI / 6 + (i * Math.PI) / 3;
          g.lineTo(x + Math.cos(a) * (R - 2), y + Math.sin(a) * (R - 2));
        }
        g.fill();
      }
    }
    g.lineWidth = 5;
    g.strokeStyle = C.amber;
    g.lineJoin = 'round';
    g.beginPath();
    route.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    // the trip's own car
    const along = (u: number) => {
      const f = u * (route.length - 1);
      const i = Math.min(route.length - 2, Math.floor(f));
      const k = f - i;
      return [route[i][0] + (route[i + 1][0] - route[i][0]) * k, route[i][1] + (route[i + 1][1] - route[i][1]) * k];
    };
    const [cx, cy] = along((t * 0.08) % 1);
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(cx, cy, 9, 0, 7);
    g.fill();
    g.strokeStyle = C.amber;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, 14 + (t * 14) % 12, 0, 7);
    g.stroke();
    // other captains
    for (let i = 0; i < 9; i++) {
      const x = 80 + ((i * 97 + t * (10 + i * 3)) % 660);
      const y = 90 + ((i * 131) % 360) + Math.sin(t * 0.7 + i) * 14;
      g.fillStyle = C.teal;
      g.beginPath();
      g.arc(x, y, 6, 0, 7);
      g.fill();
    }
    // a captain whose position jumps across the map: flagged, not trusted
    const jump = (t * 0.25) % 1;
    if (jump < 0.6) {
      g.strokeStyle = C.red;
      g.lineWidth = 2;
      g.setLineDash([6, 6]);
      g.beginPath();
      g.moveTo(150, 150);
      g.lineTo(640, 400);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = C.red;
      g.beginPath();
      g.arc(640, 400, 8, 0, 7);
      g.fill();
      rr(g, 556, 420, 200, 30, 8);
      g.fillStyle = 'rgba(10,14,34,.92)';
      g.fill();
      g.fillStyle = C.red;
      g.font = `500 15px ${MONO}`;
      g.textAlign = 'center';
      g.fillText('gps jump · rejected', 656, 436);
    }
    g.restore();
    // surge badge
    rr(g, 400, 208, 104, 34, 8);
    g.fillStyle = 'rgba(10,14,34,.9)';
    g.fill();
    g.fillStyle = C.amber;
    g.font = `500 17px ${MONO}`;
    g.textAlign = 'center';
    g.fillText(`surge ×${(1.3 + 0.2 * Math.sin(t * 0.5)).toFixed(1)}`, 452, 226);
    rr(g, 20, 60, 230, 64, 10);
    g.fillStyle = 'rgba(10,14,34,.88)';
    g.fill();
    g.textAlign = 'left';
    g.fillStyle = C.muted;
    g.font = `400 14px ${MONO}`;
    g.fillText('H3 grid · res 8', 34, 80);
    g.fillStyle = C.teal;
    g.fillText('● captains   ', 34, 104);
    g.fillStyle = C.amber;
    g.fillText('● active trip', 140, 104);
  });

// ---- Park: event stream ---------------------------------------------------------
const EVENTS: Line[] = [
  ['ride.requested', C.amber], ['offer.sent ×3', C.teal], ['captain.location', C.muted],
  ['offer.accepted', C.green], ['captain.location', C.muted], ['surge.updated', C.red],
  ['trip.started', C.amber], ['captain.location', C.muted], ['payment.authorized', C.blue],
  ['captain.location', C.muted], ['trip.completed', C.green], ['payment.captured', C.blue],
  ['push.sent (FCM)', C.teal], ['ledger.posted', C.blue],
];
export const eventStream = () =>
  make(420, 520, (g, t, w, h) => {
    frame(g, w, h, 'kafka · mqtt', C.teal);
    g.font = `400 18px ${MONO}`;
    g.textBaseline = 'middle';
    const rowH = 32;
    const shift = t * 1.6;
    const first = Math.floor(shift);
    const off = (shift - first) * rowH;
    g.save();
    g.beginPath();
    g.rect(0, 44, w, h - 44);
    g.clip();
    for (let i = 0; i < 17; i++) {
      const [text, color] = EVENTS[(first + i) % EVENTS.length];
      const y = 62 + i * rowH - off;
      g.fillStyle = C.line;
      g.fillText(String((first + i) % 1000).padStart(3, '0'), 16, y);
      g.fillStyle = color!;
      g.fillRect(62, y - 5, 8, 8);
      g.fillText(text, 82, y);
    }
    g.restore();
  });

// ---- Park: phone ----------------------------------------------------------------
export const phoneUi = () =>
  make(300, 600, (g, t, w, h) => {
    g.fillStyle = '#10163a';
    g.fillRect(0, 0, w, h);
    for (let r = 0; r < 9; r++)
      for (let c = 0; c < 6; c++) {
        g.fillStyle = (r + c) % 3 ? '#1a2250' : '#222c66';
        g.beginPath();
        g.arc(c * 56 + (r & 1 ? 28 : 0), 30 + r * 46, 24, 0, 7);
        g.fill();
      }
    g.strokeStyle = C.amber;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(60, 330);
    g.lineTo(140, 250);
    g.lineTo(200, 270);
    g.lineTo(240, 120);
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(240, 120, 10, 0, 7);
    g.fill();
    rr(g, 14, 380, w - 28, 204, 22);
    g.fillStyle = '#f2f3fa';
    g.fill();
    g.fillStyle = '#10142c';
    g.font = `700 24px ${SANS}`;
    g.textBaseline = 'top';
    g.fillText('Finding a captain', 32, 400);
    g.fillStyle = '#5b648f';
    g.font = `400 17px ${SANS}`;
    g.fillText('Offer sent to 3 nearby', 32, 436);
    const k = (t * 0.6) % 1;
    g.fillStyle = '#d8dcee';
    rr(g, 32, 474, w - 64, 8, 4);
    g.fill();
    g.fillStyle = C.amber;
    rr(g, 32, 474, (w - 64) * k, 8, 4);
    g.fill();
    rr(g, 32, 506, w - 64, 56, 28);
    g.fillStyle = '#10142c';
    g.fill();
    g.fillStyle = '#fff';
    g.font = `700 21px ${SANS}`;
    g.textAlign = 'center';
    g.fillText('Cancel request', w / 2, 523);
  });

// ---- Park: access + audit log ---------------------------------------------------
const AUDIT: [string, string, string, string][] = [
  ['admin', 'payout.approve', 'ALLOW', C.green],
  ['ops', 'captain.suspend', 'ALLOW', C.green],
  ['viewer', 'wallet.adjust', 'DENY', C.red],
  ['ops', 'refund.create', 'ALLOW', C.green],
  ['anon', 'POST /auth ×40', '429', C.amber],
  ['admin', 'role.update', 'ALLOW', C.green],
  ['viewer', 'rider.pii.read', 'DENY', C.red],
];
export const auditLog = () =>
  make(640, 400, (g, t, w, h) => {
    frame(g, w, h, 'keycloak · rbac · audit', C.green);
    g.font = `500 14px ${MONO}`;
    g.textBaseline = 'middle';
    g.fillStyle = C.muted;
    g.fillText('ROLE', 22, 66);
    g.fillText('ACTION', 130, 66);
    g.fillText('RESULT', 470, 66);
    g.fillStyle = C.line;
    g.fillRect(22, 80, w - 44, 1);
    const first = Math.floor(t * 0.8);
    g.font = `400 18px ${MONO}`;
    for (let i = 0; i < 7; i++) {
      const [role, action, res, col] = AUDIT[(first + i) % AUDIT.length];
      const y = 104 + i * 36;
      if (i === 6) {
        g.fillStyle = 'rgba(255,255,255,.06)';
        g.fillRect(14, y - 16, w - 28, 32);
      }
      g.fillStyle = C.text;
      g.fillText(role, 22, y);
      g.fillStyle = C.muted;
      g.fillText(action, 130, y);
      rr(g, 462, y - 13, 84, 26, 6);
      g.fillStyle = col + '33';
      g.fill();
      g.fillStyle = col;
      g.fillText(res, 474, y);
    }
    g.fillStyle = C.muted;
    g.font = `400 14px ${MONO}`;
    g.fillText('card_ref: ●●●●●●●●  (field-level encryption)', 22, 376);
  });

// ---- Park: delivery pipeline ----------------------------------------------------
export const pipeline = () =>
  make(640, 400, (g, t, w, h) => {
    frame(g, w, h, 'github actions · deploy', C.blue);
    const stages = ['lint', 'test', 'build', 'deploy'];
    const cyc = (t * 0.45) % (stages.length + 1.5);
    g.textBaseline = 'middle';
    stages.forEach((s, i) => {
      const x = 28 + i * 150;
      const done = cyc > i + 1;
      const run = !done && cyc > i;
      rr(g, x, 70, 132, 76, 12);
      g.fillStyle = done ? '#12301f' : C.panel;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = done ? C.green : run ? C.amber : C.line;
      g.stroke();
      g.fillStyle = done ? C.green : run ? C.amber : C.muted;
      g.font = `500 20px ${MONO}`;
      g.textAlign = 'center';
      g.fillText(s, x + 66, 98);
      g.font = `400 15px ${MONO}`;
      g.fillText(done ? '✓ passed' : run ? 'running…' : 'queued', x + 66, 124);
      if (i < 3) {
        g.fillStyle = done ? C.green : C.line;
        g.fillRect(x + 134, 107, 14, 2);
      }
    });
    g.textAlign = 'left';
    g.font = `400 18px ${MONO}`;
    const ready = Math.max(0, Math.min(3, Math.floor((cyc - 3) * 3)));
    const rows: Line[] = [
      ['$ terraform apply', C.text],
      ['  Apply complete. 0 to destroy.', C.muted],
      ['$ kubectl rollout status deploy/api', C.text],
      [`  ${ready} of 3 updated replicas available`, ready === 3 ? C.green : C.amber],
      [ready === 3 ? '  deployment "api" successfully rolled out' : '  waiting for rollout…', ready === 3 ? C.green : C.muted],
    ];
    rows.forEach(([text, col], i) => {
      g.fillStyle = col!;
      g.fillText(text, 28, 200 + i * 34);
    });
  });

// ---- Park: payments -------------------------------------------------------------
export const payments = () =>
  make(640, 400, (g, t, w, h) => {
    frame(g, w, h, 'stripe · ledger', C.blue);
    const steps = ['authorize', 'capture', 'settle'];
    const cyc = (t * 0.4) % 4.5;
    g.textBaseline = 'middle';
    steps.forEach((s, i) => {
      const x = 28 + i * 200;
      const on = cyc > i + 0.6;
      g.fillStyle = on ? C.blue : C.line;
      g.beginPath();
      g.arc(x + 14, 78, 12, 0, 7);
      g.fill();
      g.fillStyle = C.bg;
      g.font = `700 15px ${MONO}`;
      g.textAlign = 'center';
      g.fillText(on ? '✓' : String(i + 1), x + 14, 79);
      g.textAlign = 'left';
      g.fillStyle = on ? C.text : C.muted;
      g.font = `500 18px ${MONO}`;
      g.fillText(s, x + 36, 79);
      if (i < 2) {
        g.fillStyle = cyc > i + 1.3 ? C.blue : C.line;
        g.fillRect(x + 150, 77, 40, 2);
      }
    });
    g.font = `500 14px ${MONO}`;
    g.fillStyle = C.muted;
    g.fillText('ACCOUNT', 28, 128);
    g.fillText('DEBIT', 380, 128);
    g.fillText('CREDIT', 500, 128);
    g.fillStyle = C.line;
    g.fillRect(28, 142, w - 56, 1);
    const rows = [
      ['rider:card', '86.00', ''], ['trip:escrow', '', '86.00'],
      ['trip:escrow', '86.00', ''], ['captain:wallet', '', '68.80'], ['platform:fee', '', '17.20'],
    ];
    g.font = `400 18px ${MONO}`;
    rows.forEach(([acc, d, c], i) => {
      const y = 168 + i * 34;
      const show = cyc > 0.6 + i * 0.5;
      g.globalAlpha = show ? 1 : 0.18;
      g.fillStyle = C.text;
      g.fillText(acc, 28, y);
      g.fillStyle = C.red;
      g.fillText(d, 380, y);
      g.fillStyle = C.green;
      g.fillText(c, 500, y);
    });
    g.globalAlpha = 1;
    g.fillStyle = C.line;
    g.fillRect(28, 340, w - 56, 1);
    g.fillStyle = C.muted;
    g.fillText('balanced', 28, 366);
    g.fillStyle = C.green;
    g.fillText('172.00 = 172.00  ✓', 380, 366);
  });

export const cardReader = () =>
  make(240, 150, (g, _t, w, h) => {
    g.fillStyle = '#0d1a14';
    g.fillRect(0, 0, w, h);
    g.fillStyle = C.green;
    g.font = `500 30px ${MONO}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('EGP 86.00', w / 2, 58);
    g.font = `400 20px ${MONO}`;
    g.fillText('✓ authorized', w / 2, 100);
  });

// ---- FinTech Wallet -------------------------------------------------------------
export const wallet = () =>
  make(640, 400, (g, t, w, h) => {
    frame(g, w, h, 'fintech-wallet · services', C.amber);
    const svc = ['auth', 'balances', 'transfers', 'compliance'];
    const active = Math.floor(t * 0.9) % 4;
    g.textBaseline = 'middle';
    svc.forEach((s, i) => {
      const x = 24 + i * 152;
      rr(g, x, 64, 138, 58, 10);
      g.fillStyle = i === active ? '#3a2a08' : C.panel;
      g.fill();
      g.strokeStyle = i === active ? C.amber : C.line;
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = i === active ? C.amber : C.text;
      g.font = `500 17px ${MONO}`;
      g.textAlign = 'center';
      g.fillText(s, x + 69, 86);
      g.fillStyle = C.muted;
      g.font = `400 13px ${MONO}`;
      g.fillText('gRPC', x + 69, 106);
    });
    g.textAlign = 'left';
    g.fillStyle = C.teal;
    g.fillRect(24, 150, w - 48, 3);
    g.fillStyle = C.teal;
    g.font = `500 14px ${MONO}`;
    g.fillText('KAFKA', 24, 172);
    const px = 24 + ((t * 120) % (w - 60));
    g.fillStyle = '#fff';
    g.fillRect(px, 145, 14, 13);
    const rows: Line[] = [
      ['transfer.created      EGP 250.00', C.text],
      ['kyc.check             approved', C.green],
      ['sanctions.screen      clear', C.green],
      ['ledger.posted         debit = credit', C.blue],
      ['token.blacklisted     redis', C.muted],
    ];
    g.font = `400 18px ${MONO}`;
    rows.forEach(([text, col], i) => {
      g.globalAlpha = i <= Math.floor(t * 1.2) % 6 ? 1 : 0.2;
      g.fillStyle = col!;
      g.fillText(text, 24, 214 + i * 34);
    });
    g.globalAlpha = 1;
  });

// ---- Inboxa: hiring pipeline ----------------------------------------------------
export const kanban = () =>
  make(640, 400, (g, t, w, h) => {
    frame(g, w, h, 'inboxa · candidates', C.teal);
    const cols = ['Applied', 'Screened', 'Interview', 'Offer'];
    const counts = [3, 2, 2, 1];
    const mover = Math.floor(t * 0.5) % 3;
    const k = (t * 0.5) % 1;
    cols.forEach((name, i) => {
      const x = 16 + i * 154;
      rr(g, x, 56, 146, 330, 10);
      g.fillStyle = C.panel;
      g.fill();
      g.fillStyle = C.muted;
      g.font = `500 15px ${MONO}`;
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillText(name, x + 12, 78);
      for (let j = 0; j < counts[i]; j++) {
        let cx = x + 10;
        const cy = 98 + j * 78;
        if (j === counts[i] - 1 && i === mover) cx += k * 154;
        rr(g, cx, cy, 126, 66, 8);
        g.fillStyle = '#1d2550';
        g.fill();
        g.fillStyle = '#3b4688';
        g.beginPath();
        g.arc(cx + 20, cy + 22, 10, 0, 7);
        g.fill();
        g.fillRect(cx + 38, cy + 15, 60 + ((i * 7 + j * 13) % 20), 6);
        g.fillStyle = '#2c3670';
        g.fillRect(cx + 38, cy + 27, 44, 5);
        const score = 62 + ((i * 17 + j * 29) % 35);
        rr(g, cx + 12, cy + 42, 58, 17, 5);
        g.fillStyle = score > 80 ? '#12301f' : '#3a2a08';
        g.fill();
        g.fillStyle = score > 80 ? C.green : C.amber;
        g.font = `500 12px ${MONO}`;
        g.fillText(`AI ${score}`, cx + 18, cy + 51);
      }
    });
  });

export const cvPaper = () =>
  make(300, 400, (g, _t, w, h) => {
    g.fillStyle = '#f6f7fb';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#10142c';
    g.font = `700 22px ${SANS}`;
    g.textBaseline = 'top';
    g.fillText('Curriculum Vitae', 24, 24);
    g.fillStyle = C.amber;
    g.fillRect(24, 56, 60, 4);
    g.fillStyle = '#c3c8de';
    for (let i = 0; i < 13; i++) g.fillRect(24, 84 + i * 22, i % 4 === 3 ? 120 : 200 + ((i * 37) % 50), 7);
  });

// ---- SAMS: camera wall ----------------------------------------------------------
export const cameraGrid = () =>
  make(640, 400, (g, t, w, h) => {
    frame(g, w, h, 'sams · edge: jetson-nano', C.red);
    const tw = 300;
    const th = 164;
    for (let i = 0; i < 4; i++) {
      const x = 14 + (i % 2) * 312;
      const y = 54 + Math.floor(i / 2) * 172;
      g.fillStyle = '#141a38';
      g.fillRect(x, y, tw, th);
      // a corridor in perspective
      g.strokeStyle = '#2b3568';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y + th);
      g.lineTo(x + tw * 0.38, y + th * 0.42);
      g.lineTo(x + tw * 0.62, y + th * 0.42);
      g.lineTo(x + tw, y + th);
      g.moveTo(x + tw * 0.38, y + th * 0.42);
      g.lineTo(x + tw * 0.38, y);
      g.moveTo(x + tw * 0.62, y + th * 0.42);
      g.lineTo(x + tw * 0.62, y);
      g.stroke();
      g.fillStyle = C.muted;
      g.font = `400 13px ${MONO}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(`CAM ${String(i + 1).padStart(2, '0')}`, x + 8, y + 8);
      if (Math.floor(t * 1.5) % 2 === 0) {
        g.fillStyle = C.red;
        g.beginPath();
        g.arc(x + tw - 46, y + 15, 5, 0, 7);
        g.fill();
      }
      g.fillStyle = C.red;
      g.fillText('REC', x + tw - 36, y + 8);
      // a detection walking through two of the feeds
      if (i === 0 || i === 3) {
        const u = (t * 0.22 + i * 0.4) % 1;
        const bx = x + tw * (0.2 + u * 0.5);
        const s = 0.55 + u * 0.5;
        const bw = 44 * s;
        const bh = 96 * s;
        const by = y + th - bh - 8;
        g.fillStyle = '#4a5596';
        g.beginPath();
        g.arc(bx + bw / 2, by + bw * 0.3, bw * 0.24, 0, 7);
        g.fill();
        g.fillRect(bx + bw * 0.22, by + bw * 0.56, bw * 0.56, bh - bw * 0.6);
        g.strokeStyle = C.amber;
        g.lineWidth = 2;
        g.strokeRect(bx, by, bw, bh);
        g.fillStyle = C.amber;
        g.fillRect(bx, by - 17, 92, 17);
        g.fillStyle = '#111';
        g.font = `500 12px ${MONO}`;
        g.fillText('person 0.93', bx + 4, by - 15);
      }
    }
  });

// ---- skills: an editor ----------------------------------------------------------
export const editor = () =>
  make(640, 400, (g, t, w, h) => {
    frame(g, w, h, 'rides.controller.ts', C.blue);
    const K = C.blue;
    const S = C.green;
    const P = C.text;
    const D = C.amber;
    const code: [string, string][][] = [
      [['@Controller', D], ["('rides')", S]],
      [['export class ', K], ['RidesController', P], [' {', P]],
      [['  @Post', D], ['()', P]],
      [['  @UseGuards', D], ['(RolesGuard)', P]],
      [['  async ', K], ['request', P], ['(@Body() dto: ', P], ['RideDto', D], [') {', P]],
      [['    const ', K], ['ride = ', P], ['await this', K], ['.rides.create(dto);', P]],
      [['    this', K], ['.kafka.emit(', P], ["'ride.requested'", S], [', ride);', P]],
      [['    return ', K], ['ride;', P]],
      [['  }', P]],
      [['}', P]],
    ];
    g.font = `400 18px ${MONO}`;
    g.textBaseline = 'top';
    code.forEach((line, i) => {
      const y = 62 + i * 30;
      g.fillStyle = C.line;
      g.textAlign = 'right';
      g.fillText(String(i + 1), 40, y);
      g.textAlign = 'left';
      let x = 58;
      for (const [text, col] of line) {
        g.fillStyle = col;
        g.fillText(text, x, y);
        x += g.measureText(text).width;
      }
      if (i === 6 && Math.floor(t * 2) % 2 === 0) {
        g.fillStyle = C.amber;
        g.fillRect(x + 2, y, 9, 20);
      }
    });
  });

// ---- rack fronts: rows of units with blinking LEDs --------------------------------
export const rackFront = (seed: number) =>
  make(256, 704, (g, t, w, h) => {
    g.fillStyle = '#070912';
    g.fillRect(0, 0, w, h);
    const tick = Math.floor(t * 2.5);
    for (let u = 0; u < 16; u++) {
      const y = 8 + u * 43.5;
      const kind = (u * 7 + seed * 3) % 4;
      g.fillStyle = kind === 0 ? '#1a2040' : '#12162c';
      g.fillRect(10, y, w - 20, 38);
      g.fillStyle = '#232a52';
      if (kind === 1) for (let i = 0; i < 12; i++) g.fillRect(70 + i * 13, y + 8, 7, 22);
      else if (kind === 2) for (let i = 0; i < 4; i++) g.fillRect(70 + i * 42, y + 7, 36, 24);
      else g.fillRect(70, y + 16, 150, 6);
      for (let i = 0; i < 3; i++) {
        const n = Math.sin((u * 12.9 + i * 78.2 + seed * 37.7 + tick * (1 + ((u + i) % 3))) * 43758.5) * 0.5 + 0.5;
        g.fillStyle = n > 0.35 ? (i === 2 && n > 0.9 ? '#ffb238' : '#6ee7a0') : '#1d3a2c';
        g.fillRect(20 + i * 14, y + 15, 8, 8);
      }
    }
  });

// ---- small text plates (nameplates, labels, book spines) --------------------------
export function plateTexture(
  text: string,
  w: number,
  h: number,
  o: { bg?: string; fg?: string; font?: 'mono' | 'sans'; weight?: number; size?: number } = {},
) {
  const scale = 256;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const g = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const paint = () => {
    g.fillStyle = o.bg ?? '#f2f3fa';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = o.fg ?? '#10142c';
    const lines = text.split('\n');
    let size = (o.size ?? 0.5) * canvas.height / lines.length;
    const font = () => `${o.weight ?? 700} ${size}px ${o.font === 'sans' ? SANS : MONO}`;
    g.font = font();
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    if (widest > canvas.width * 0.9) {
      size *= (canvas.width * 0.9) / widest;
      g.font = font();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, canvas.width / 2, (canvas.height * (i + 0.5)) / lines.length + size * 0.04));
    tex.needsUpdate = true;
  };
  paint();
  document.fonts?.ready.then(paint);
  return tex;
}
