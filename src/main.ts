import './style.css';
import {
  profile, park, earlier, education, volunteering, projects, moreRepos,
  skills, languages, achievements, stops,
} from './content';
import { createScene, SHOTS } from './scene';

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ext = (href: string, label: string, cls = '') =>
  `<a class="${cls}" href="${href}" target="_blank" rel="noopener noreferrer">${esc(label)}<span aria-hidden="true"> ↗</span></a>`;
const chips = (items: string[]) => `<ul class="chips">${items.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`;
const points = (items: string[]) => `<ul class="points">${items.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`;
/** The title bar of a card: a terminal window running one command. */
const bar = (cmd: string) => `<p class="tbar"><i></i><i></i><i></i><span><b>$</b> ${esc(cmd)}</span></p>`;
const cmd = (id: string) => stops.find((s) => s.id === id)!.cmd;
/** A card bound to camera shot n. It sits on the side the shot leaves empty. */
const at = (n: number, cls = 'sheet') => `class="${cls}${SHOTS[n].side < 0 ? ' r' : ''}" data-cam="${n}"`;

const HISTORY = `
      <div ${at(7)}>
        ${bar('git log --before=2026')}
        <article class="edu">
          <h4>${esc(earlier.role)}, ${esc(earlier.place)}</h4>
          <p class="meta">${esc(earlier.note)} · ${esc(earlier.range)}</p>
          <p>${esc(earlier.text)}</p>
        </article>
        <h3 class="sub">Education</h3>
        ${education.map((e) => `
          <article class="edu">
            <h4>${esc(e.title)}</h4>
            <p class="meta">${esc(e.range)}</p>
            <p>${esc(e.detail)}</p>
          </article>`).join('')}
        <p class="foot"><b>Volunteering</b> ${esc(volunteering)}</p>
      </div>
`;

// `data-cam="n"` on a card means: when this card is in view, the camera is at
// shot n of the walk through the room (see scene.ts).
const html = `

<header class="nav">
  <a class="brand" href="#hello"><span class="hex">${profile.initials}</span>${esc(profile.name)}</a>
  <nav aria-label="Sections">
    ${stops.slice(1, -1).map((s) => `<a href="#${s.id}">${s.label}</a>`).join('')}
  </nav>
  <a class="btn small" href="#contact">Contact</a>
  <div class="bar" aria-hidden="true"><i></i></div>
</header>

<aside class="rail" aria-label="Page progress">
  <ol>
    ${stops.map((s, i) => `<li><a href="#${s.id}" data-i="${i}"><span class="dot"></span><span class="t">${s.label}</span></a></li>`).join('')}
  </ol>
</aside>

<p class="readout" aria-hidden="true"><span id="ro-cmd">${stops[0].cmd}</span><span id="ro-pct">0%</span></p>

<main>
  <section id="hello" class="hero" data-cam="0">
    <div class="hero-in">
      <p class="eyebrow"><span class="live"></span>${stops[0].cmd} · ${esc(profile.location)}</p>
      <h1>${esc(profile.name.split(' ')[0])}<br />${esc(profile.name.split(' ')[1])}</h1>
      <p class="lede">${esc(profile.heroLine)}</p>
      <div class="cta">
        <a class="btn" href="#about">Come in <span aria-hidden="true">↓</span></a>
        <a class="btn ghost" data-cv href="${profile.cv}" target="_blank" rel="noopener">Download CV</a>
      </div>
      <p class="links">${ext(profile.github, 'GitHub')}${ext(profile.linkedin, 'LinkedIn')}<a href="mailto:${profile.email}">Email</a></p>
      <p class="now">${esc(profile.now)}</p>
    </div>
    <p class="hint" aria-hidden="true">Scroll<i></i></p>
  </section>

  <section id="about">
    <div ${at(1)}>
      ${bar(cmd('about'))}
      <h2>What happens after the request</h2>
      <div class="who">
        <img src="./islam.jpg" alt="Portrait of ${esc(profile.fullName)}" width="84" height="84" />
        <div>
          <p class="who-name">${esc(profile.fullName)}</p>
          <p class="who-role">${esc(profile.role)} · ${esc(profile.location)}</p>
          <p class="plate">ISLAM-01</p>
        </div>
      </div>
      <p>${esc(profile.about)}</p>
      <dl class="stats">
        ${profile.stats.map((s) => `<div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}<small>${esc(s.unit)}</small></dd></div>`).join('')}
      </dl>
    </div>
  </section>

  <section id="park">
    <div class="sheet-stack">
      <div ${at(2)}>
        ${bar(cmd('park'))}
        <h2>${esc(park.role)}, ${esc(park.place)}</h2>
        <p class="meta">${esc(park.note)} · ${esc(park.range)}</p>
        <p>${esc(park.intro)}</p>
      </div>
      ${park.systems.map((s, i) => `${i === 3 ? HISTORY : ''}
        <article ${at(s.cam)}>
          ${bar(`cd ${s.path}`)}
          <h3 class="big">${esc(s.title)}</h3>
          <p class="stake">${esc(s.stake)}</p>
          ${points(s.points)}
          ${chips(s.stack)}
        </article>`).join('')}
    </div>
  </section>

  <section id="projects">
    <div class="sheet-stack">
      ${projects.map((p, i) => `
        <article ${at(p.cam, 'sheet project')}>
          ${bar(i === 0 ? cmd('projects') : `cd ~/projects/${p.name.toLowerCase().replace(/\s+/g, '-')}`)}
          <h3 class="big">${esc(p.name)}</h3>
          <p class="kind">${esc(p.kind)}</p>
          <p class="meta">${esc(p.context)}</p>
          <p>${esc(p.summary)}</p>
          ${p.metrics.length ? `<dl class="stats four">${p.metrics.map((m) => `<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}</dd></div>`).join('')}</dl>` : ''}
          ${points(p.points)}
          ${chips(p.stack)}
          <p class="more">${ext(p.href, 'View the code', 'link')}</p>
        </article>`).join('')}
      <div class="sheet">
        ${bar('gh repo list --limit 8')}
        <ul class="repos">
          ${moreRepos.map((r) => `<li><a href="${r.href}" target="_blank" rel="noopener noreferrer"><span>${esc(r.name)}</span><small>${esc(r.lang)}</small></a></li>`).join('')}
        </ul>
        <p class="more">${ext(`${profile.github}?tab=repositories`, 'All 50 repositories', 'link')}</p>
      </div>
    </div>
  </section>

  <section id="skills">
    <div ${at(12)}>
      ${bar(cmd('skills'))}
      <h2>The stack</h2>
      <dl class="skills">
        ${skills.map((g) => `<div><dt>${esc(g.group)}</dt><dd>${chips(g.items)}</dd></div>`).join('')}
      </dl>
      <p class="foot"><b>Languages</b> ${esc(languages)}</p>
    </div>
  </section>

  <section id="awards">
    <div ${at(13)}>
      ${bar(cmd('awards'))}
      <h2>Awards</h2>
      <p class="meta">Rest the pointer on a line, or on a frame on the wall, to walk up to it.</p>
      <ol class="awards">
        ${achievements.map((a) => `<li${a.photo ? ` data-photo="${a.photo}" tabindex="0"` : ''}><span class="yr">${a.year}</span><div><b>${esc(a.title)}</b><span>${esc(a.detail)}</span></div></li>`).join('')}
      </ol>
    </div>
  </section>

  <section id="contact">
    <div ${at(15, 'sheet arrive')}>
      ${bar(cmd('contact'))}
      <h2><span class="ok">200 OK.</span><br />Let's talk.</h2>
      <p>Hiring for a backend role, or have a system that needs building? I answer email fastest.</p>
      <a class="mail" href="mailto:${profile.email}">${profile.email}</a>
      <div class="cta">
        <button class="btn" id="copy" type="button">Copy email</button>
        <a class="btn ghost" data-cv href="${profile.cv}" target="_blank" rel="noopener">Download CV</a>
      </div>
      <ul class="receipt">
        <li><span>Phone</span><a href="${profile.phoneHref}">${profile.phone}</a></li>
        <li><span>LinkedIn</span>${ext(profile.linkedin, 'in/islamelsayed0')}</li>
        <li><span>GitHub</span>${ext(profile.github, 'Islam-abdelwahed')}</li>
        <li><span>Freelance</span><span class="row">${profile.otherLinks.map((l) => ext(l.href, l.label)).join('')}</span></li>
      </ul>
    </div>
    <footer>© ${new Date().getFullYear()} ${esc(profile.fullName)} · Cairo</footer>
  </section>
</main>`;

document.querySelector<HTMLDivElement>('#app')!.innerHTML = html;

// ---- scroll → camera ---------------------------------------------------------
const root = document.documentElement;
const sections = stops.map((s) => document.getElementById(s.id)!);
const camEls = [...document.querySelectorAll<HTMLElement>('[data-cam]')];
const railLinks = [...document.querySelectorAll<HTMLAnchorElement>('.rail a')];
const roCmd = document.getElementById('ro-cmd')!;
const roPct = document.getElementById('ro-pct')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const scene = createScene(document.querySelector<HTMLCanvasElement>('#scene')!, reduced);
if (!scene) root.classList.add('no-webgl');

const pageTop = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;

// Scroll positions at which each card (camera) and each section (rail) is "reached".
let camAt: number[] = [];
let secAt: number[] = [];
let holdAt: number[] = [];
let maxScroll = 1;
function measure() {
  const vh = innerHeight;
  maxScroll = Math.max(1, root.scrollHeight - vh);
  const lead = innerWidth < 900 ? 0.62 : 0.4;
  const at = (els: HTMLElement[]) =>
    els.map((el, i) => (i === 0 ? 0 : i === els.length - 1 ? maxScroll : Math.min(maxScroll, pageTop(el) - vh * lead)));
  camAt = at(camEls);
  secAt = at(sections);
  // On a phone a card can be taller than the screen. The camera stays on a card's
  // scene until most of that card has been read, then walks to the next one.
  const phone = innerWidth < 900;
  holdAt = camEls.map((el, i) => {
    if (!phone || i === camEls.length - 1) return camAt[i];
    const read = pageTop(el) + el.offsetHeight - vh * 0.8; // the card's foot is well up the screen
    return Math.max(camAt[i], Math.min(read, camAt[i + 1] - vh * 0.3));
  });
}

/** Where `y` falls between anchors, as a fractional index. */
function indexAt(anchors: number[], y: number) {
  const n = anchors.length;
  if (y <= anchors[0]) return 0;
  for (let i = 0; i < n - 1; i++) {
    if (y < anchors[i + 1]) return i + (y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]);
  }
  return n - 1;
}

// On a phone the cards are as wide as the screen and often taller than it, so a
// card scrolling up would cover the whole scene. The top of the screen is kept as
// a window onto the room: a card fades out as it rises past that line.
const cards = [...document.querySelectorAll<HTMLElement>('.sheet, .hero-in')];
const WINDOW = 0.42; // share of the screen height kept clear
function keepWindow() {
  const phone = innerWidth < 900;
  const line = innerHeight * WINDOW;
  for (const el of cards) {
    const top = el.getBoundingClientRect().top;
    const over = phone ? line - top : 0;
    const mask = over > 0 ? `linear-gradient(to bottom, transparent ${Math.round(over - 36)}px, #000 ${Math.round(over)}px)` : '';
    if (el.dataset.mask === mask) continue;
    el.dataset.mask = mask;
    el.style.setProperty('-webkit-mask-image', mask);
    el.style.setProperty('mask-image', mask);
  }
}

let active = -1;
function onScroll() {
  keepWindow();
  const k = indexAt(camAt, scrollY);
  const i = Math.min(camEls.length - 2, Math.floor(k));
  const a = Number(camEls[i].dataset.cam);
  const b = Number(camEls[i + 1].dataset.cam);
  const from = holdAt[i] ?? camAt[i];
  const f = scrollY <= from ? 0 : Math.min(1, (scrollY - from) / Math.max(1, camAt[i + 1] - from));
  scene?.setProgress(a + (b - a) * f);

  const s = indexAt(secAt, scrollY);
  root.style.setProperty('--p', (s / (stops.length - 1)).toFixed(4));
  roPct.textContent = `${Math.round((scrollY / maxScroll) * 100)}%`;
  const now = Math.min(stops.length - 1, Math.floor(s + 0.08));
  if (now !== active) {
    active = now;
    roCmd.textContent = stops[now].cmd;
    railLinks.forEach((link, n) => {
      link.classList.toggle('done', n < now);
      link.classList.toggle('on', n === now);
      if (n === now) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });
  }
  root.classList.toggle('scrolled', scrollY > 40);
}

measure();
onScroll();
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { measure(); onScroll(); });
new ResizeObserver(() => { measure(); onScroll(); }).observe(document.body);

// ---- the CV lives on Drive ---------------------------------------------------
// The buttons start on the link known when the site was built. When Drive answers
// with the newest CV in the folder, they switch to it, so replacing the file there is enough.
fetch(profile.cvApi)
  .then((r) => r.json())
  .then((d: { url?: unknown }) => {
    if (typeof d.url !== 'string' || !d.url.startsWith('https://drive.google.com/')) return;
    document.querySelectorAll<HTMLAnchorElement>('a[data-cv]').forEach((a) => {
      a.href = d.url as string;
    });
  })
  .catch(() => {}); // the API is down: the buttons keep the link from the build

// ---- menus cut straight to a section -----------------------------------------
// Following a link by scrolling would walk the camera through every shot on the
// way. Instead: fade out, put the page and the camera there, fade back in.
const cut = document.createElement('div');
cut.className = 'cut';
document.querySelector('#app')!.append(cut);
let cutting = 0;
document.addEventListener('click', (e) => {
  const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
  const section = link && document.getElementById(link.getAttribute('href')!.slice(1));
  // the hero's own button keeps the walk through the door
  if (!link || !section || link.closest('.hero') || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  const land = () => {
    // stop with the section's first card where the camera expects it
    const card = section.matches('[data-cam]') ? section : section.querySelector<HTMLElement>('[data-cam]') ?? section;
    const top = section === sections[0] ? 0 : pageTop(card) - innerHeight * (innerWidth < 900 ? 0.55 : 0.32);
    scrollTo({ top: Math.max(0, Math.min(maxScroll, top)), behavior: 'instant' });
    onScroll();
    scene?.snap();
    history.replaceState(null, '', link.getAttribute('href'));
    section.querySelectorAll('.sheet').forEach((el) => el.classList.add('in'));
  };
  clearTimeout(cutting);
  if (reduced || !scene) return land();
  cut.classList.add('on');
  cutting = window.setTimeout(() => {
    land();
    cutting = window.setTimeout(() => cut.classList.remove('on'), 90);
  }, 190);
});

// ---- cards slide in as they enter ---------------------------------------------
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
  { threshold: 0.06 },
);
document.querySelectorAll('.sheet').forEach((el) => io.observe(el));

// ---- awards: pointing at a line sends the camera to that framed photo ------------
document.querySelectorAll<HTMLElement>('.awards li[data-photo]').forEach((li) => {
  const on = () => scene?.setFocus(li.dataset.photo!);
  let wait = 0;
  const off = () => { clearTimeout(wait); scene?.setFocus(null); };
  // the mouse has to rest on the line for a second; a tap or the keyboard acts at once
  li.addEventListener('pointerenter', (e) => {
    clearTimeout(wait);
    if (e.pointerType === 'mouse') wait = window.setTimeout(on, 1000);
    else on();
  });
  li.addEventListener('pointerleave', off);
  li.addEventListener('focus', on);
  li.addEventListener('blur', off);
});

// ---- copy email ---------------------------------------------------------------
const copyBtn = document.getElementById('copy')!;
copyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(profile.email);
    copyBtn.textContent = 'Copied';
  } catch {
    copyBtn.textContent = 'Press Ctrl+C on the address';
  }
  setTimeout(() => (copyBtn.textContent = 'Copy email'), 1800);
});
