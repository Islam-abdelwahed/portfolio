// The 3D scene: Islam's room, walked through in first person. A corridor and
// a door, a small programmer's room (desk, whiteboard, benches, a wall of
// photos), and a locked door that opens onto the server room. Units are metres.
// Scrolling moves the camera along SHOTS.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import * as S from './screens';
import type { Screen } from './screens';
import * as T from './textures';
import { profile } from './content';

// Each shot: where the eye is, what it looks at, and which way the picture is
// pushed to leave room for the text card (side +1 = subject on the right,
// -1 = on the left). Shots with side 0 have no card: they are steps on the walk.
// `my` (optional) is the height to look at on a phone instead of l[1]: there the
// scene only shows in a band at the top of the screen, so the aim has to be higher.
interface Shot { p: [number, number, number]; l: [number, number, number]; side: number; my?: number }
export const SHOTS: Shot[] = [
  { p: [-6.75, 1.55, 1.5], l: [-3, 1.45, 1.3], side: 1 }, //     0  corridor, the door
  { p: [-1.9, 1.55, 1.25], l: [0.7, 1.1, -1.3], side: -1 }, //   1  inside: the room
  { p: [-1.75, 1.55, -0.2], l: [-1.85, 1.5, -2.3], side: 1 }, // 2  whiteboard
  { p: [0.0, 1.22, -0.95], l: [0.28, 1.1, -2.1], side: -1 }, //  3  the desk: live dispatch
  { p: [1.5, 1.55, 0.75], l: [3, 1.4, 0.78], side: 0 }, //       4  the locked door
  { p: [3.75, 1.48, 1.05], l: [4.35, 1.36, 0.0], side: 1 }, //   5  server room: access
  { p: [5.2, 1.55, 0.45], l: [5.5, 1.56, 1.5], side: -1 }, //    6  server room: deploy
  { p: [3.6, 1.6, 0.75], l: [-1.0, 1.15, 0.3], side: 1 }, //     7  walking back out
  { p: [1.5, 1.42, -0.55], l: [2.7, 1.0, -1.3], side: -1 }, //   8  payments
  { p: [1.75, 1.05, 0.2], l: [2.7, 0.5, -0.35], side: 1 }, //    9  the vault
  { p: [1.9, 1.5, 0.4], l: [2.1, 1.4, 2.3], side: -1 }, //       10 Inboxa
  { p: [0.65, 1.42, 0.55], l: [0.5, 1.15, 2.2], side: 1, my: 1.27 }, //    11 SAMS
  { p: [-0.9, 1.5, -0.25], l: [-3, 1.25, -0.3], side: -1, my: 1.5 }, //   12 bookshelf
  { p: [-1.55, 1.55, -0.35], l: [-1.42, 1.42, 2.3], side: 1, my: 1.8 }, //  13 the photo wall
  { p: [-0.6, 1.5, -0.4], l: [0.9, 1.0, -1.9], side: 0 }, //     14 walking back
  { p: [1.0, 1.15, -1.0], l: [1.16, 0.9, -1.9], side: -1 }, //   15 the laptop
];
/** The server-room door opens after shot DOOR_AT and shuts again after DOOR_OUT. */
const DOOR_AT = 4;
const DOOR_OUT = 7;

// Light colours. Switch MOOD to 'warm' to get the white/yellow light back.
const MOODS = {
  warm: { tube: '#fff1dc', fill: '#fff1e0', key: '#ffeeda', aisle: '#7fb0ff', strip: '#3d7dff' },
  violet: { tube: '#c9adff', fill: '#bfa2ff', key: '#e4d9ff', aisle: '#9a63ff', strip: '#8a4dff' },
};
const MOOD: keyof typeof MOODS = 'violet';
const L = MOODS[MOOD];

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const smooth = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const ease = (t: number) => smooth(t, 0.1, 0.9);

export interface SceneApi {
  /** Camera position in shot units: 2.5 is halfway between shots 2 and 3. */
  setProgress(s: number): void;
  /** Put the camera where setProgress last asked for, at once, with no walk in between. */
  snap(): void;
  /** Walk up to one framed photo (by its file name) and look at it; null lets go. */
  setFocus(name: string | null): void;
}

export function createScene(canvas: HTMLCanvasElement, reducedMotion: boolean): SceneApi | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  const DPR = Math.min(window.devicePixelRatio, 1.75);
  renderer.setPixelRatio(DPR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // nothing that casts a shadow moves: drawn once

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050608');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.2, 30);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  // Depth of field: what the camera looks at is sharp, nearer and farther things soften.
  /** Haze, light shafts and dust: see-through, so they are hidden while depth is measured. */
  const fx = new THREE.Group();
  scene.add(fx);
  const bokeh = new BokehPass(scene, camera, { focus: 2.5, aperture: 0.0022, maxblur: 0.005 });
  // Nothing within a metre of the focus distance is blurred at all, so a whole
  // wall of photos stays sharp, not only the one point the camera aims at.
  let dofOk = true;
  {
    const m = (bokeh as unknown as { materialBokeh: THREE.ShaderMaterial }).materialBokeh;
    const line = 'float factor = ( focus + viewZ );';
    if (m.fragmentShader.includes(line)) {
      m.fragmentShader = m.fragmentShader.replace(line, 'float factor = ( focus + viewZ ); factor = sign( factor ) * max( abs( factor ) - 1.0, 0.0 );');
      m.needsUpdate = true;
    } else dofOk = false; // the shader changed under us: no blur is better than blurred photos
  }
  const bokehRender = bokeh.render.bind(bokeh);
  bokeh.render = (...a: Parameters<typeof bokehRender>) => {
    fx.visible = false;
    bokehRender(...a);
    fx.visible = true;
  };
  composer.addPass(bokeh);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.4, 0.7, 1.1));
  composer.addPass(new OutputPass());
  // Colour grade, on the finished picture: cool shadows and warm highlights,
  // a little more contrast, darker corners, fine grain.
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float t; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c += mix(vec3(-0.010, -0.004, 0.018), vec3(0.018, 0.008, -0.012), smoothstep(0.15, 0.8, l));
        c = clamp(c, 0.0, 1.0);
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.3);
        c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.08);
        vec2 d = vUv - 0.5;
        c *= 1.0 - dot(d, d) * 0.5;
        float n = fract(sin(dot(vUv * vec2(1920.0, 1080.0) + t * 60.0, vec2(12.9898, 78.233))) * 43758.5453);
        c += (n - 0.5) * 0.02;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  composer.addPass(grade);
  scene.fog = new THREE.FogExp2('#221a3a', 0.05); // a little haze in the air
  RectAreaLightUniformsLib.init();

  // ---- materials ---------------------------------------------------------------
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const planks = T.woodTexture();
  planks.wrapS = planks.wrapT = THREE.RepeatWrapping;
  planks.repeat.set(2, 6);
  // Bump maps give a surface relief (paint grain, wood grain, cloth weave);
  // roughness maps make it shiny in some places and dull in others (wear, smudges, brushing).
  const grain = T.woodTexture();
  const plaster = T.plasterBump(5, 3);
  const brushed = T.brushedMap();
  const M = {
    wall: std({ map: T.paintTexture('#3a3d4a', 3, 2), roughness: 0.92, bumpMap: plaster, bumpScale: 0.7 }),
    hall: std({ map: T.paintTexture('#4a4640', 3, 2), roughness: 0.92, bumpMap: plaster, bumpScale: 0.7 }),
    ceil: std({ color: '#15151a', roughness: 1 }),
    wood: std({ map: grain, bumpMap: grain, bumpScale: 0.6, roughness: 0.85, roughnessMap: T.wearMap(1, 1, 150) }),
    planks: std({ map: planks, bumpMap: planks, bumpScale: 0.9, roughness: 0.8, roughnessMap: T.wearMap(1.5, 1.2, 135), color: '#8d8d8d' }),
    black: std({ color: '#0c0d10', roughness: 0.75, roughnessMap: T.wearMap(1, 1, 145) }),
    rubber: std({ color: '#17181c', roughness: 0.85, bumpMap: T.plasterBump(2, 2), bumpScale: 0.5 }),
    fabric: std({ color: '#2b2d3a', roughness: 0.95, bumpMap: T.weaveBump(16, 16), bumpScale: 1.2 }),
    rack: std({ color: '#15171c', roughness: 0.8, roughnessMap: brushed, metalness: 0.75 }),
    metal: std({ color: '#9da2ab', roughness: 0.6, roughnessMap: brushed, metalness: 0.95 }),
    white: std({ color: '#e9e8e4', roughness: 0.55 }),
    paper: std({ color: '#cfccc3', roughness: 0.9 }),
    brass: std({ color: '#c8a45a', roughness: 0.32, metalness: 0.9 }),
    steel: std({ color: '#474c57', roughness: 0.75, roughnessMap: brushed, metalness: 0.85 }),
    board: std({ map: T.whiteboardTexture(), roughness: 0.3, color: '#c9c9c9' }),
    pcb: std({ color: '#0e3d2a', roughness: 0.5 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, transparent: true, opacity: 0.04, envMapIntensity: 1.2 }),
  };
  /** Something that emits light: screens, LEDs, light fittings. */
  const lit = (color: string, k = 1) =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });

  /** Things that move every frame; each gets the time in seconds. */
  const animated: ((t: number) => void)[] = [];
  type P = THREE.Object3D;
  const world = new THREE.Group();
  scene.add(world);
  function put<O extends THREE.Object3D>(p: P, o: O, x: number, y: number, z: number, shadow = true) {
    o.position.set(x, y, z);
    if ((o as unknown as THREE.Mesh).isMesh) {
      o.castShadow = shadow;
      o.receiveShadow = true;
    }
    p.add(o);
    return o;
  }
  const box = (p: P, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, shadow = true) =>
    put(p, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z, shadow);
  /** A box with softened edges: what makes furniture read as real. */
  const rbox = (p: P, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0.008) =>
    put(p, new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m), x, y, z);
  const cyl = (p: P, rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 28) =>
    put(p, new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), x, y, z);
  const group = (p: P, x: number, y: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    p.add(g);
    return g;
  };
  /** A flat label. `matte` makes it a printed surface that takes the room's light. */
  function plate(p: P, text: string, w: number, h: number, x: number, y: number, z: number, o: Parameters<typeof S.plateTexture>[3] = {}, matte = false) {
    const map = S.plateTexture(text, w, h, o);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      matte ? std({ map, roughness: 0.4, metalness: 0.3 }) : new THREE.MeshBasicMaterial({ map, toneMapped: false }),
    );
    return put(p, m, x, y, z, false);
  }

  // ---- screens ---------------------------------------------------------------------
  const screens: { s: Screen; m: THREE.Mesh; at: THREE.Vector3 | null }[] = [];
  function screenMesh(p: P, s: Screen, w: number, x: number, y: number, z: number) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / s.aspect), new THREE.MeshBasicMaterial({ map: s.tex, toneMapped: false, color: '#d6d6d6' }));
    put(p, m, x, y, z, false);
    screens.push({ s, m, at: null });
    return m;
  }
  /** A display. `y` is the screen centre; `surfaceY` (if given) is the desk it stands on. */
  function display(p: P, s: Screen | THREE.Texture, w: number, x: number, y: number, z: number, rotY = 0, surfaceY = 0) {
    const g = group(p, x, y, z, rotY);
    const isTex = (s as THREE.Texture).isTexture;
    const h = w / (isTex ? 16 / 9 : (s as Screen).aspect);
    rbox(g, w + 0.018, h + 0.018, 0.022, M.black, 0, 0, -0.012, 0.006);
    if (isTex) put(g, new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: s as THREE.Texture, toneMapped: false, color: '#cfcfcf' })), 0, 0, 0.001, false);
    else screenMesh(g, s as Screen, w, 0, 0, 0.001);
    if (surfaceY) {
      const len = Math.max(0.02, y - h / 2 - surfaceY);
      box(g, 0.05, len + 0.06, 0.03, M.black, 0, -h / 2 - len / 2 + 0.03, -0.035);
      rbox(g, 0.24, 0.012, 0.18, M.black, 0, -h / 2 - len + 0.006, -0.02, 0.004);
    }
    return g;
  }

  const loader = new THREE.TextureLoader();
  const image = (url: string) => {
    const t = loader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const photo = (name: string) => image(`./photos/${name}.jpg`);
  /** Frames the camera can be sent to look at, by photo name (see setFocus). */
  const focusable: Record<string, THREE.Object3D> = {};
  /** A framed picture: moulding, mat, print, glass. `w` is the print width. */
  function frame(p: P, map: THREE.Texture, w: number, aspect: number, x: number, y: number, z: number, rotY = 0, o: { mat?: number; dark?: boolean; lean?: number; paper?: boolean } = {}) {
    const g = group(p, x, y, z, rotY);
    const h = w / aspect;
    const mt = o.mat ?? 0.035;
    const W = w + mt * 2;
    const H = h + mt * 2;
    const moulding = o.dark ? M.black : M.wood;
    const b = 0.018;
    box(g, W + b * 2, b, 0.028, moulding, 0, H / 2 + b / 2, 0);
    box(g, W + b * 2, b, 0.028, moulding, 0, -H / 2 - b / 2, 0);
    box(g, b, H, 0.028, moulding, -W / 2 - b / 2, 0, 0);
    box(g, b, H, 0.028, moulding, W / 2 + b / 2, 0, 0);
    box(g, W, H, 0.006, M.paper, 0, 0, -0.008, false);
    put(g, new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map, roughness: 0.55, color: o.paper ? '#7d7d7d' : '#ffffff', emissive: '#ffffff', emissiveMap: map, emissiveIntensity: o.paper ? 0.3 : 0.1 })), 0, 0, 0.002, false);
    put(g, new THREE.Mesh(new THREE.PlaneGeometry(W, H), M.glass), 0, 0, 0.009, false);
    if (o.lean) g.rotation.x = -o.lean;
    return g;
  }
  const flat = (p: P, w: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const f = put(p, new THREE.Mesh(new THREE.PlaneGeometry(w, d), m), x, y, z, false);
    f.rotation.x = -Math.PI / 2;
    return f;
  };

  // ---- shell: corridor, the room, the server room ------------------------------------
  const RX = 3; //   the room is 6 m x 4.6 m
  const RZ = 2.3;
  const H = 2.7;
  const WX = -RX - 0.08; // centre of the west wall (entry door, z 0.9..1.8)
  const EX = RX + 0.08; //  centre of the east wall (server door, z 0.3..1.2)
  flat(world, RX * 2, RZ * 2, M.planks, 0, 0, 0);
  flat(world, 4, 3.4, std({ map: T.floorTexture(4, 3.4), color: '#8f8a9c', roughness: 0.6, roughnessMap: T.wearMap(2, 2, 105), metalness: 0.1 }), -5.08, 0, 1.35);
  flat(world, 3.6, 3.6, std({ map: T.floorTexture(3.6, 3.6), roughness: 0.7, roughnessMap: T.wearMap(1.5, 1.5, 110), metalness: 0.1 }), 4.96, 0, 0.75);
  box(world, 14.4, 0.1, 6.4, M.ceil, -0.2, H + 0.05, 0.3, false);
  box(world, RX * 2 + 0.2, H, 0.2, M.wall, 0, H / 2, -RZ - 0.1); // north
  box(world, RX * 2 + 0.2, H, 0.2, M.wall, 0, H / 2, RZ + 0.1); //  south
  // west wall, with the entry doorway
  box(world, 0.16, H, 3.28, M.wall, WX, H / 2, -0.76);
  box(world, 0.16, H, 1.38, M.wall, WX, H / 2, 2.51);
  box(world, 0.16, H - 2.12, 0.94, M.wall, WX, 2.12 + (H - 2.12) / 2, 1.35);
  // east wall, with the server-room doorway
  box(world, 0.16, H, 2.68, M.wall, EX, H / 2, -1.06);
  box(world, 0.16, H, 1.48, M.wall, EX, H / 2, 1.96);
  box(world, 0.16, H - 2.12, 0.94, M.wall, EX, 2.12 + (H - 2.12) / 2, 0.75);
  // corridor
  // they stop inside the west wall: flush with its room side, their ends showed through as a strip of wood
  box(world, 4.1, H, 0.14, M.hall, -5.15, H / 2, -0.42);
  box(world, 4.1, H, 0.14, M.hall, -5.15, H / 2, 3.12);
  box(world, 0.14, H, 3.7, M.hall, -7.15, H / 2, 1.35);
  box(world, 0.02, H, 1.26, M.hall, WX - 0.09, H / 2, 0.24, false);
  box(world, 0.02, H, 1.26, M.hall, WX - 0.09, H / 2, 2.46, false);
  box(world, 0.02, 0.56, 0.92, M.hall, WX - 0.09, 2.42, 1.35, false);
  // server room
  const dark = std({ color: '#1b1c22', roughness: 0.8 });
  box(world, 3.7, H, 0.14, dark, 4.95, H / 2, -1.02);
  box(world, 3.7, H, 0.14, dark, 4.95, H / 2, 2.52);
  box(world, 0.14, H, 3.6, dark, 6.75, H / 2, 0.75);
  // skirting
  box(world, RX * 2, 0.08, 0.015, M.black, 0, 0.04, -RZ + 0.01, false);
  box(world, RX * 2, 0.08, 0.015, M.black, 0, 0.04, RZ - 0.01, false);

  /** A door leaf hinged at z = z0, 0.9 m wide; it swings toward +x. */
  function doorway(x: number, z0: number, leaf: THREE.Material, lever = true) {
    box(world, 0.26, 2.14, 0.05, M.black, x, 1.07, z0 - 0.025);
    box(world, 0.26, 2.14, 0.05, M.black, x, 1.07, z0 + 0.925);
    box(world, 0.26, 0.05, 1.0, M.black, x, 2.125, z0 + 0.45);
    const d = group(world, x, 0, z0);
    rbox(d, 0.045, 2.08, 0.88, leaf, 0, 1.05, 0.45, 0.004);
    for (const sx of lever ? [-1, 1] : []) {
      cyl(d, 0.012, 0.012, 0.05, M.metal, sx * 0.045, 1.02, 0.8, 12).rotation.z = Math.PI / 2;
      box(d, 0.014, 0.02, 0.12, M.metal, sx * 0.07, 1.02, 0.75);
    }
    return d;
  }
  // the entry door: grain running top to bottom, a frosted pane, long pull bars, a kick plate
  const upright = grain.clone();
  upright.center.set(0.5, 0.5);
  upright.rotation = Math.PI / 2;
  const door = doorway(WX, 0.9, std({ map: upright, bumpMap: upright, bumpScale: 0.6, color: '#efe2d6', roughness: 0.8, roughnessMap: T.wearMap(1, 2, 150) }), false);
  {
    // frosted glass: bright where the room's lamp is behind it, dimmer toward the ends, with a blurred shape or two
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 512;
    const g2 = c.getContext('2d')!;
    const gr = g2.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#3b2670');
    gr.addColorStop(0.3, '#b58cff');
    gr.addColorStop(0.55, '#8d63e8');
    gr.addColorStop(1, '#2c1c57');
    g2.fillStyle = gr;
    g2.fillRect(0, 0, 64, 512);
    g2.filter = 'blur(14px)';
    g2.fillStyle = 'rgba(20,10,50,.55)';
    g2.fillRect(-10, 300, 50, 230); // the edge of the desk and chair, out of focus
    g2.fillStyle = 'rgba(255,240,255,.5)';
    g2.fillRect(18, 110, 60, 60); //   a monitor
    const pane = new THREE.CanvasTexture(c);
    pane.colorSpace = THREE.SRGBColorSpace;
    box(door, 0.047, 1.3, 0.12, new THREE.MeshBasicMaterial({ map: pane, toneMapped: false, color: '#d9d9d9' }), 0, 1.25, 0.66, false);
    for (const sx of [-1, 1]) {
      cyl(door, 0.011, 0.011, 0.6, M.metal, sx * 0.065, 1.08, 0.8, 14);
      for (const y of [0.84, 1.32]) cyl(door, 0.006, 0.006, 0.045, M.metal, sx * 0.045, y, 0.8, 8).rotation.z = Math.PI / 2;
    }
    box(door, 0.049, 0.2, 0.86, M.steel, 0, 0.13, 0.45, false); // kick plate
  }
  // a badge reader by the door: red until you step up to it
  const entryReader = group(world, WX - 0.105, 1.15, 1.97, -Math.PI / 2);
  rbox(entryReader, 0.07, 0.11, 0.02, M.black, 0, 0, 0, 0.006);
  const entryLed = box(entryReader, 0.034, 0.008, 0.004, new THREE.MeshBasicMaterial({ toneMapped: false }), 0, 0.035, 0.011, false);
  const underDoor = box(world, 0.2, 0.006, 0.86, lit(L.aisle, 1.3), WX, 0.004, 1.35, false); //   and under the door
  // the light spilling under the door: kept at floor level so it lands on the floor, not on the door
  const leak = new THREE.PointLight(L.aisle, 0.5, 1.8, 1.8);
  leak.position.set(WX - 0.4, 0.12, 1.35); // not right on the tiles, or it shows as a bright dot in them
  scene.add(leak);
  // nameplate + portrait outside the entry door
  const portrait = image('./islam.jpg');
  plate(world, `${profile.name.toUpperCase()}\n${profile.role}`, 0.42, 0.13, WX - 0.105, 1.17, 2.36, { bg: '#a88a4c', fg: '#1c1408', size: 0.72 }, true).rotation.y = -Math.PI / 2;
  // the portrait: cropped closer to the face, a wide mat, and a picture light that washes down it
  const closeUp = portrait.clone();
  closeUp.repeat.set(0.64, 0.8);
  closeUp.offset.set(0.18, 0);
  frame(world, closeUp, 0.4, 0.8, WX - 0.115, 1.63, 2.36, -Math.PI / 2, { dark: true, mat: 0.06 });
  box(world, 0.1, 0.012, 0.012, M.brass, WX - 0.14, 2.09, 2.36); //                         arm from the wall
  cyl(world, 0.017, 0.017, 0.3, M.brass, WX - 0.2, 2.09, 2.36, 16).rotation.x = Math.PI / 2; // shade
  box(world, 0.012, 0.004, 0.26, lit('#ffe2b0', 0.75), WX - 0.2, 2.072, 2.36, false); //    the lamp under it
  {
    const wash = new THREE.SpotLight('#ffd9aa', 2.2, 1.6, 0.75, 0.95, 1.4);
    wash.position.set(WX - 0.24, 2.08, 2.36);
    wash.target.position.set(WX - 0.1, 1.5, 2.36);
    scene.add(wash, wash.target);
  }
  box(world, 0.9, 0.03, 0.07, lit('#ffe6c4', 1.2), -5, H - 0.02, 1.35, false);
  // LED strips along the foot of both walls, leading to the door
  for (const z of [-0.335, 3.035]) box(world, 3.9, 0.012, 0.012, lit(L.aisle, 1.15), -5.12, 0.035, z, false);

  // the server-room door: steel, a slit window, a badge reader beside it
  const serverDoor = doorway(EX, 0.3, new THREE.MeshPhysicalMaterial({ color: '#cbb8ff', roughness: 0.06, transparent: true, opacity: 0.16, envMapIntensity: 1.5 }));
  serverDoor.children[0].castShadow = false;
  const doorSteel = std({ color: '#3a3f4a', roughness: 0.4, metalness: 0.8 });
  box(serverDoor, 0.066, 0.08, 0.88, doorSteel, 0, 2.05, 0.45);
  box(serverDoor, 0.066, 0.12, 0.88, doorSteel, 0, 0.07, 0.45);
  box(serverDoor, 0.066, 2.08, 0.07, doorSteel, 0, 1.05, 0.045);
  box(serverDoor, 0.066, 2.08, 0.07, doorSteel, 0, 1.05, 0.855);
  box(serverDoor, 0.066, 0.06, 0.88, doorSteel, 0, 0.98, 0.45);
  plate(serverDoor, 'SERVER ROOM\nAUTHORIZED ONLY', 0.36, 0.11, -0.03, 1.3, 0.45, { bg: '#ffb238', fg: '#14161c', size: 0.66 }, true).rotation.y = -Math.PI / 2;
  const reader = group(world, RX - 0.012, 1.2, 1.42, -Math.PI / 2);
  rbox(reader, 0.07, 0.11, 0.02, M.black, 0, 0, 0, 0.006);
  const readerLed = box(reader, 0.034, 0.008, 0.004, new THREE.MeshBasicMaterial({ toneMapped: false }), 0, 0.035, 0.011, false);
  const ledRed = new THREE.Color('#ff3b30').multiplyScalar(1.8);
  const ledGreen = new THREE.Color('#3dff8a').multiplyScalar(1.6);

  // ---- lights -------------------------------------------------------------------------
  /** A cone of lit haze: brightest at the fitting, fading down its length and toward its edge. */
  const shaft = (color: string, k: number) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { c: { value: new THREE.Color(color) }, k: { value: k } },
      vertexShader: 'varying float vH; varying vec3 vN; varying vec3 vV; void main() { vH = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 c; uniform float k; varying float vH; varying vec3 vN; varying vec3 vV; void main() { float e = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(c, e * e * pow(max(vH, 0.0), 1.5) * k); }',
    });
  const spot = (x: number, z: number, tx: number, ty: number, tz: number, color: string, power: number, shadow = true, angle = 0.9) => {
    const l = new THREE.SpotLight(color, power, 9, angle, 0.7, 1.6);
    l.position.set(x, H - 0.06, z);
    l.target.position.set(tx, ty, tz);
    if (shadow) {
      l.castShadow = true;
      l.shadow.mapSize.set(1024, 1024);
      l.shadow.bias = -0.0008;
      l.shadow.radius = 5;
    }
    scene.add(l, l.target);
    // the fitting it comes from
    cyl(world, 0.05, 0.06, 0.05, M.black, x, H - 0.025, z, 16);
    cyl(world, 0.04, 0.04, 0.004, lit(color, 1.6), x, H - 0.052, z, 16);
    // the shaft of light it throws through the haze
    const from = new THREE.Vector3(x, H - 0.06, z);
    const dir = new THREE.Vector3(tx, ty, tz).sub(from);
    const len = Math.min(dir.length(), 1.9);
    dir.normalize();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(angle * 0.5) * len, len, 40, 1, true), shaft(color, 0.01 + power * 0.0022));
    cone.position.copy(from).addScaledVector(dir, len / 2);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    cone.raycast = () => {};
    fx.add(cone);
  };
  spot(0.3, -0.7, 0.3, 0.7, -1.8, L.key, 13, true, 0.6); //  desk: narrow, so it stays off the certificates above
  spot(-1.7, -0.7, -1.85, 1.5, -2.3, L.key, 3, false); //    whiteboard
  spot(0.5, 0.7, 0.5, 0.9, 2.0, L.key, 13); //               SAMS bench
  spot(-1.6, 0.5, -1.7, 1.4, 2.3, '#fff3e6', 6.5); //        photos: neutral, so faces keep their colour
  spot(2.0, 0.9, 2.1, 1.3, 2.3, L.key, 7, false); //         Inboxa
  spot(1.8, -0.8, 2.7, 0.6, -1.0, L.key, 11); //             payments and the vault
  spot(-1.6, -0.3, -3, 1.2, -0.3, L.key, 6, false); //       bookshelf
  const point = (x: number, y: number, z: number, color: string, power: number, dist = 7) => {
    const l = new THREE.PointLight(color, power, dist, 1.8);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };
  point(0, 2.3, 0, L.fill, 7, 7); //            the room's own glow
  point(0.3, 1.1, -2.0, L.aisle, 2.2, 2.6); //  LED strip behind the monitors
  point(-1.7, 1.0, 2.0, '#ffb86a', 1.2, 2); //  under the photo shelf
  point(-5, 2.3, 1.35, '#ffcf99', 6, 5); //     corridor
  point(-5.6, 0.2, -0.1, L.aisle, 0.9, 2.2); // floor strips
  point(-4.4, 0.2, 2.8, L.aisle, 0.9, 2.2);
  point(4.9, 2.2, 0.75, L.aisle, 9, 5); //      server room
  point(5.9, 1.2, 0.75, L.aisle, 4, 3.5);
  // LED strips: along the top of the north wall and behind the desk
  box(world, RX * 2 - 0.1, 0.012, 0.02, lit(L.strip, 1.3), 0, H - 0.03, -RZ + 0.02, false);
  box(world, RX * 2 - 0.1, 0.012, 0.02, lit(L.strip, 1.3), 0, H - 0.03, RZ - 0.02, false);

  // a rug in the middle of the room
  flat(world, 2.6, 1.7, std({ color: '#23202f', roughness: 1 }), 0.1, 0.004, 0.1).receiveShadow = true;
  flat(world, 2.4, 1.5, std({ color: '#2f2a45', roughness: 1 }), 0.1, 0.012, 0.1).receiveShadow = true;

  // ---- area lights: light from a surface, not a point, so its edges and shadows fall off softly ----
  const area = (color: string, power: number, w: number, h: number, x: number, y: number, z: number, tx: number, ty: number, tz: number) => {
    const l = new THREE.RectAreaLight(color, power, w, h);
    l.position.set(x, y, z);
    l.lookAt(tx, ty, tz);
    scene.add(l);
  };
  area('#b7a4ff', 2.6, 1.6, 0.4, 0.1, 1.12, -2.08, 0.1, 0.7, 0); //     the three monitors, onto the desk and the chair
  area('#a9c4ff', 4, 1.0, 0.55, 2.1, 1.4, RZ - 0.08, 2.1, 1.0, 0); // the Inboxa TV
  area(L.aisle, 2.5, 0.8, 1.9, EX - 0.12, 1.1, 0.75, 0, 0.8, 0.75); // the server room, through its glass door

  // ---- dust in the air, drifting ----
  {
    const n = 320;
    const at = new Float32Array(n * 3);
    let k = 5;
    const rr = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) at.set([(rr() - 0.5) * RX * 1.9, rr() * 2.5, (rr() - 0.5) * RZ * 1.9], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 } },
      vertexShader: 'uniform float t; varying float vA; void main() { vec3 p = position; float s = fract(position.x * 7.31 + position.z * 3.17); p.y = mod(p.y + t * (0.004 + s * 0.008), 2.5); p.x += sin(t * 0.21 + s * 40.0) * 0.06; p.z += cos(t * 0.17 + s * 25.0) * 0.06; vec4 mv = modelViewMatrix * vec4(p, 1.0); vA = 0.25 + 0.75 * s; gl_PointSize = (1.5 + s * 2.5) / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(0.85, 0.8, 1.0, smoothstep(0.5, 0.1, d) * 0.22 * vA); }',
    });
    const dust = new THREE.Points(geo, mat);
    dust.frustumCulled = false;
    dust.raycast = () => {};
    fx.add(dust);
    animated.push((t) => { mat.uniforms.t.value = t; });
  }

  // ---- scatter: the small things a used room collects ----
  {
    let k = 23;
    const rr = () => (k = (k * 16807) % 2147483647) / 2147483647;
    // sticky notes on the wall over the left monitor
    const noteGeo = new THREE.PlaneGeometry(0.072, 0.072);
    ['#e8d36a', '#e58fb1', '#8fd0a8', '#e8d36a', '#8fb8e8', '#e8d36a', '#e58fb1', '#8fd0a8'].forEach((c, i) => {
      const n = put(world, new THREE.Mesh(noteGeo, std({ color: c, roughness: 0.9 })), -0.74 + (i % 4) * 0.085 + (rr() - 0.5) * 0.03, 1.72 - Math.floor(i / 4) * 0.09 + (rr() - 0.5) * 0.03, -RZ + 0.004 + i * 0.0006, false);
      n.rotation.set(-0.05 - rr() * 0.08, 0, (rr() - 0.5) * 0.35);
    });
    // a notebook and pens on the desk
    const nb = rbox(world, 0.15, 0.012, 0.21, std({ color: '#1d2433', roughness: 0.7 }), 0.6, 0.764, -1.62, 0.004);
    nb.rotation.y = 0.22;
    ['#1f4fbf', '#c2332b', '#111318'].forEach((c, i) => {
      const pen = cyl(world, 0.0045, 0.0045, 0.14, std({ color: c, roughness: 0.35 }), 0.58 + i * 0.03 + rr() * 0.02, 0.775 + (i === 2 ? -0.011 : 0), -1.63 + rr() * 0.05, 10);
      pen.rotation.set(Math.PI / 2, 0, (rr() - 0.5) * 1.2);
      if (i === 2) pen.position.x = 0.73;
    });
    // a paper bin by the desk, and the shots that missed it
    const bin = cyl(world, 0.13, 0.1, 0.3, std({ color: '#22242c', roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide }), 1.66, 0.15, -1.98, 20);
    (bin.geometry as THREE.CylinderGeometry).dispose();
    bin.geometry = new THREE.CylinderGeometry(0.13, 0.1, 0.3, 20, 1, true);
    cyl(world, 0.1, 0.1, 0.006, M.black, 1.66, 0.004, -1.98, 20);
    const ball = new THREE.IcosahedronGeometry(0.032, 0);
    const ballMat = std({ color: '#77746c', roughness: 0.95, flatShading: true });
    [[1.66, 0.2, -1.98], [1.63, 0.24, -2.0], [1.45, 0.03, -1.7], [1.78, 0.03, -1.62], [1.36, 0.03, -1.52], [1.9, 0.03, -1.86]].forEach(([x, y, z]) => {
      put(world, new THREE.Mesh(ball, ballMat), x, y, z).rotation.set(rr() * 6, rr() * 6, rr() * 6);
    });
  }

  // ---- 3 / 15: the desk --------------------------------------------------------------------
  {
    const g = group(world, 0.3, 0, -1.88);
    const top = 0.758;
    rbox(g, 2.2, 0.035, 0.8, M.wood, 0, 0.74, 0, 0.01);
    for (const sx of [-1.04, 1.04]) {
      box(g, 0.05, 0.72, 0.05, M.black, sx, 0.36, -0.32);
      box(g, 0.05, 0.72, 0.05, M.black, sx, 0.36, 0.32);
      box(g, 0.05, 0.04, 0.7, M.black, sx, 0.02, 0);
    }
    box(g, 2.1, 0.012, 0.02, lit(L.strip, 1.6), 0, 0.775, -0.39, false); // LED strip on the back edge
    rbox(g, 0.42, 0.55, 0.6, M.steel, -0.78, 0.31, 0, 0.01);
    for (const y of [0.16, 0.34, 0.5]) box(g, 0.2, 0.012, 0.01, M.metal, -0.78, y, 0.305);
    // three monitors: the terminal, Park's live dispatch, the event stream
    display(g, S.heroTerminal(), 0.5, -0.88, 1.09, -0.2, 0.32, top);
    display(g, S.dispatchMap(), 0.74, -0.25, 1.13, -0.3, 0, top);
    display(g, S.eventStream(), 0.3, 0.3, 1.13, -0.26, -0.3, top);
    rbox(g, 0.86, 0.004, 0.32, M.rubber, -0.2, 0.76, 0.16, 0.002); // desk mat
    // mechanical keyboard with lit keys, mouse
    rbox(g, 0.36, 0.022, 0.13, M.black, -0.25, 0.773, 0.14, 0.005);
    for (let r = 0; r < 4; r++) box(g, 0.33, 0.004, 0.018, lit(['#9a63ff', '#c46bff', '#6b8cff', '#9a63ff'][r], 0.55), -0.25, 0.786, 0.095 + r * 0.03, false);
    rbox(g, 0.06, 0.03, 0.1, M.black, 0.06, 0.775, 0.16, 0.012);
    // a phone running the rider app, on a stand
    rbox(g, 0.07, 0.04, 0.07, M.metal, -0.62, 0.778, 0.02, 0.01);
    const ph = group(g, -0.62, 0.87, 0.03, 0.3);
    ph.rotation.x = -0.32;
    rbox(ph, 0.075, 0.155, 0.009, M.black, 0, 0, 0, 0.004);
    screenMesh(ph, S.phoneUi(), 0.068, 0, 0, 0.0052);
    // laptop: the walk ends here
    const lap = group(g, 0.86, top, 0.02, -0.12);
    rbox(lap, 0.33, 0.014, 0.23, M.steel, 0, 0.007, 0, 0.005);
    box(lap, 0.28, 0.002, 0.11, M.black, 0, 0.015, -0.035, false);
    const lid = group(lap, 0, 0.014, -0.115);
    lid.rotation.x = -0.28;
    rbox(lid, 0.33, 0.22, 0.008, M.steel, 0, 0.11, 0, 0.004);
    box(lid, 0.322, 0.212, 0.002, M.black, 0, 0.11, 0.0036, false);
    screenMesh(lid, S.contactTerminal(), 0.305, 0, 0.112, 0.006);
    // business card, mug, a small framed photo
    plate(g, `${profile.name}\n${profile.role}\n${profile.email}`, 0.09, 0.055, 0.47, 0.7605, 0.3, { bg: '#b9b6ae', fg: '#14161c', size: 0.6, font: 'sans', weight: 600 }, true)
      .rotation.set(-Math.PI / 2, 0, 0.35);
    // his thermal mug: name in script lettering, turned toward the last shot
    const mug = group(g, 0.63, top, 0.14, Math.PI + 0.08);
    put(mug, new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.034, 0.17, 48, 1, true), std({ map: T.mugTexture(profile.name.split(' ')[0]), roughness: 0.38, metalness: 0.35 })), 0, 0.085, 0);
    cyl(mug, 0.034, 0.034, 0.004, M.black, 0, 0.002, 0);
    cyl(mug, 0.044, 0.043, 0.02, M.black, 0, 0.18, 0, 40);
    rbox(mug, 0.022, 0.008, 0.014, M.steel, 0, 0.193, -0.02, 0.003);
    // between the monitor and the mug: behind the laptop the lid hid it, and right of it the text card does
    frame(g, image('./islam-desk.jpg'), 0.1, 1, 0.45, 0.835, -0.16, 0.3, { dark: true, mat: 0.012, lean: 0.16 });
    // the PC under the desk: glass side, lit fans
    const pc = group(g, 0.8, 0, 0.02);
    rbox(pc, 0.22, 0.46, 0.44, M.black, 0, 0.25, 0, 0.01);
    box(pc, 0.004, 0.4, 0.38, lit('#1a1030', 1), -0.111, 0.25, 0, false);
    for (let i = 0; i < 3; i++) {
      const ring = put(pc, new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 8, 28), lit(['#9a63ff', '#ff5fd2', '#6b8cff'][i], 1.5)), -0.114, 0.13 + i * 0.12, 0.05, false);
      ring.rotation.y = Math.PI / 2;
    }
    // certificates, in a row on the wall above the monitors
    const certs: [string, number][] = [['c_nasa_global', 1.391], ['c_nasa_local', 1.417], ['c_iot', 1.415], ['c_gdsc', 1.779], ['c_itida', 1.415]];
    certs.forEach(([name, a], i) => { focusable[name] = frame(g, photo(name), 0.33, a, -0.9 + i * 0.44, 2.02, -0.4, 0, { dark: true, mat: 0.018, paper: true }); });
    // gaming chair, turned as if he just stood up
    const ch = group(world, -0.35, 0, -0.95, 2.6);
    rbox(ch, 0.5, 0.09, 0.48, M.rubber, 0, 0.47, 0, 0.035);
    const back = group(ch, 0, 0.5, -0.22);
    back.rotation.x = -0.14;
    rbox(back, 0.48, 0.8, 0.07, M.rubber, 0, 0.42, 0, 0.035);
    for (const sx of [-0.19, 0.19]) rbox(back, 0.05, 0.7, 0.075, std({ color: '#6a3fd6', roughness: 0.7 }), sx, 0.42, 0.002, 0.02);
    rbox(back, 0.24, 0.12, 0.06, M.rubber, 0, 0.74, 0.05, 0.03);
    for (const sx of [-0.28, 0.28]) rbox(ch, 0.05, 0.03, 0.26, M.black, sx, 0.66, 0.02, 0.01);
    cyl(ch, 0.028, 0.028, 0.34, M.metal, 0, 0.27, 0, 14);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566;
      box(ch, 0.3, 0.025, 0.04, M.black, Math.cos(a) * 0.15, 0.085, Math.sin(a) * 0.15).rotation.y = -a;
      put(ch, new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), M.black), Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3);
    }
  }

  // ---- 2: whiteboard ------------------------------------------------------------------------
  {
    const g = group(world, -1.85, 1.5, -RZ + 0.02);
    g.scale.setScalar(0.86);
    box(g, 2.26, 1.26, 0.02, M.metal, 0, 0, 0);
    put(g, new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.2), M.board), 0, 0, 0.012, false);
    box(g, 1.6, 0.02, 0.07, M.metal, 0, -0.65, 0.04);
    ['#1d2433', '#1f4fbf', '#c2332b', '#1f8a4c'].forEach((c, i) => {
      cyl(g, 0.009, 0.009, 0.13, std({ color: c, roughness: 0.4 }), -0.3 + i * 0.17, -0.63, 0.05, 10).rotation.z = Math.PI / 2;
    });
    rbox(g, 0.12, 0.035, 0.05, M.rubber, 0.55, -0.625, 0.05, 0.008);
  }

  // ---- 5 / 6: the server room, behind the door ---------------------------------------------------
  const RD = 0.9; // rack depth
  const F = RD / 2; // local z of a rack's front face
  const rackTex = [S.rackFront(1), S.rackFront(2), S.rackFront(3)];
  const rackFace = rackTex.map((r) => new THREE.MeshBasicMaterial({ map: r.tex, toneMapped: false, color: '#b8b8b8' }));
  function rack(x: number, z: number, facing: 1 | -1, variant: number, face = true) {
    const g = group(world, x, 0, z, facing === 1 ? 0 : Math.PI);
    rbox(g, 0.6, 2.05, RD, M.rack, 0, 1.025, 0, 0.006);
    if (face) put(g, new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.88), rackFace[variant % 3]), 0, 1.03, F + 0.003, false);
    box(g, 0.03, 1.96, 0.012, M.steel, -0.27, 1.03, F + 0.006, false);
    box(g, 0.03, 1.96, 0.012, M.steel, 0.27, 1.03, F + 0.006, false);
    box(g, 0.56, 0.02, 0.2, lit(L.strip, 0.6), 0, 0.012, F + 0.06, false);
    return g;
  }
  {
    const rowA: THREE.Group[] = [];
    const rowB: THREE.Group[] = [];
    for (let i = 0; i < 5; i++) {
      rowA.push(rack(3.7 + i * 0.6, -0.45, 1, i, i !== 1));
      rowB.push(rack(3.7 + i * 0.6, 1.95, -1, i + 1, i !== 3));
    }
    box(world, 2.6, 0.012, 0.06, lit(L.tube, 1.4), 4.9, H - 0.02, 0.75, false);
    // overhead tray and cables
    box(world, 3.0, 0.03, 0.5, M.steel, 4.9, 2.3, 0.75);
    ['#ffb238', '#2f7de1', '#e9e8e4', '#2f7de1', '#d6402f'].forEach((c, i) => {
      cyl(world, 0.012, 0.012, 2.9, std({ color: c, roughness: 0.5 }), 4.9, 2.33, 0.59 + i * 0.08, 8).rotation.z = Math.PI / 2;
    });
    for (const x of [3.7, 4.9, 6.1]) for (const z of [0.53, 0.97]) cyl(world, 0.008, 0.008, 0.4, M.steel, x, 2.5, z, 6);

    // access: a console with the audit log
    const a = rowA[1];
    box(a, 0.5, 0.5, 0.02, M.black, 0, 1.42, F, false);
    display(a, S.auditLog(), 0.44, 0, 1.44, F + 0.03, 0);
    rbox(a, 0.46, 0.02, 0.2, M.black, 0, 1.13, F + 0.1, 0.004);
    box(a, 0.5, 0.6, 0.01, rackFace[1], 0, 0.72, F + 0.003, false);
    box(a, 0.5, 0.26, 0.01, rackFace[2], 0, 1.84, F + 0.003, false);
    plate(a, 'KEYCLOAK · AUTH', 0.3, 0.035, 0, 1.725, F + 0.012, { bg: '#e9e8e4', fg: '#14161c', size: 0.62 });

    // deploy: a blade chassis whose nodes fail and recover, and the pipeline console
    const b = rowB[3];
    box(b, 0.5, 0.42, 0.02, M.black, 0, 1.42, F, false);
    display(b, S.pipeline(), 0.44, 0, 1.43, F + 0.03, 0);
    box(b, 0.5, 0.66, 0.01, rackFace[0], 0, 0.76, F + 0.003, false);
    box(b, 0.5, 0.36, 0.02, M.black, 0, 1.86, F, false);
    plate(b, 'K8S · NODE POOL', 0.3, 0.035, 0, 1.66, F + 0.012, { bg: '#e9e8e4', fg: '#14161c', size: 0.62 });
    const pods = Array.from({ length: 12 }, (_, i) => {
      const x = -0.19 + (i % 6) * 0.076;
      const y = 1.93 - Math.floor(i / 6) * 0.15;
      rbox(b, 0.066, 0.13, 0.02, M.steel, x, y, F + 0.012, 0.004);
      return box(b, 0.03, 0.012, 0.004, new THREE.MeshBasicMaterial({ color: '#3dff8a', toneMapped: false }), x, y + 0.04, F + 0.024, false);
    });
    const cG = new THREE.Color('#3dff8a').multiplyScalar(1.5);
    const cR = new THREE.Color('#ff3b30').multiplyScalar(1.8);
    const cA = new THREE.Color('#ffb238').multiplyScalar(1.6);
    animated.push((t) => {
      const cyc = t * 0.3;
      const victim = Math.floor(cyc) % 12;
      const k = cyc % 1;
      pods.forEach((p, i) => {
        const c = (p.material as THREE.MeshBasicMaterial).color;
        p.visible = true;
        if (i !== victim || k >= 0.65) c.copy(cG);
        else if (k < 0.35) { c.copy(cR); p.visible = Math.floor(t * 6) % 2 === 0; }
        else c.copy(cA);
      });
    });
  }

  // ---- 8 / 9: payments table and the vault ---------------------------------------------------------
  {
    const g = group(world, 2.64, 0, -1.3, -Math.PI / 2); // local +z points west, into the room; local +x runs south
    const top = 0.758;
    rbox(g, 1.1, 0.035, 0.68, M.wood, 0, 0.74, 0, 0.01);
    for (const sx of [-0.5, 0.5]) for (const sz of [-0.28, 0.28]) box(g, 0.04, 0.72, 0.04, M.black, sx, 0.36, sz);
    display(g, S.payments(), 0.46, -0.27, 1.07, -0.16, 0.12, top);
    display(g, S.wallet(), 0.46, 0.25, 1.07, -0.16, -0.12, top);
    // card reader with its own little screen, and a card
    const r = group(g, -0.12, top, 0.16, 0.25);
    rbox(r, 0.08, 0.03, 0.17, M.black, 0, 0.015, 0, 0.01);
    screenMesh(r, S.cardReader(), 0.06, 0, 0.0312, -0.045).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 12; i++) rbox(r, 0.014, 0.004, 0.011, M.steel, -0.02 + (i % 3) * 0.02, 0.032, 0.012 + Math.floor(i / 3) * 0.016, 0.002);
    rbox(g, 0.0856, 0.0012, 0.054, std({ color: '#1b2a5c', roughness: 0.3, metalness: 0.4 }), 0.1, 0.7592, 0.22, 0.0005).rotation.y = -0.5;
    box(g, 0.011, 0.0016, 0.009, M.brass, 0.085, 0.7596, 0.215, false).rotation.y = -0.5;
    // the wire that carries the money from payments into the vault
    const wire = std({ color: '#ffb238', roughness: 0.4 });
    const run = new THREE.CatmullRomCurve3([[0.28, 0.763, -0.24], [0.4, 0.763, -0.2], [0.5, 0.763, -0.25], [0.545, 0.76, -0.24], [0.575, 0.72, -0.235], [0.6, 0.6, -0.22], [0.65, 0.5, -0.19], [0.7, 0.46, -0.16]].map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
    put(g, new THREE.Mesh(new THREE.TubeGeometry(run, 60, 0.0045, 8), wire), 0, 0, 0);
    cyl(g, 0.007, 0.007, 0.03, M.black, 0.69, 0.466, -0.166, 8).rotation.set(0.5, 0, -1.0); // strain relief where it enters the vault
    // the vault, door ajar
    const v = group(g, 0.95, 0, 0.0);
    rbox(v, 0.52, 0.62, 0.5, M.steel, 0, 0.31, 0, 0.012);
    const dr = group(v, -0.25, 0, 0.25, -0.45);
    rbox(dr, 0.5, 0.58, 0.05, std({ color: '#565c69', roughness: 0.3, metalness: 0.9 }), 0.25, 0.31, 0.02, 0.008);
    cyl(dr, 0.05, 0.05, 0.03, M.metal, 0.2, 0.36, 0.06).rotation.x = Math.PI / 2;
    box(dr, 0.012, 0.11, 0.014, M.brass, 0.36, 0.33, 0.065);
    plate(dr, 'LEDGER', 0.16, 0.035, 0.25, 0.53, 0.047, { bg: '#14161c', fg: '#ffb238', size: 0.66 });
    // an open ledger on top
    const bk = group(v, 0, 0.622, 0.02, 0.2);
    rbox(bk, 0.36, 0.012, 0.25, std({ color: '#7a2e2e', roughness: 0.7 }), 0, 0.006, 0, 0.004);
    for (const s of [-1, 1]) {
      box(bk, 0.165, 0.014, 0.23, M.paper, s * 0.086, 0.018, 0).rotation.z = s * -0.05;
      for (let i = 0; i < 7; i++) box(bk, 0.13, 0.0008, 0.004, std({ color: i === 6 ? '#1f8a4c' : '#5b6170' }), s * 0.086, 0.0262, -0.085 + i * 0.027, false);
    }
  }

  // ---- 10: Inboxa -------------------------------------------------------------------------------------
  {
    display(world, S.kanban(), 1.1, 2.1, 1.55, RZ - 0.05, Math.PI);
    plate(world, 'INBOXA', 0.3, 0.06, 2.1, 1.96, RZ - 0.03, { bg: '#0c0d10', fg: '#5eead4', size: 0.7 }).rotation.y = Math.PI;
    const g = group(world, 2.1, 0, RZ - 0.24, Math.PI);
    rbox(g, 1.3, 0.62, 0.42, M.wood, 0, 0.36, 0, 0.012);
    box(g, 1.32, 0.05, 0.36, M.black, 0, 0.025, 0);
    for (const x of [-0.32, 0.32]) box(g, 0.004, 0.56, 0.01, M.black, x, 0.36, 0.212, false);
    // letter tray with envelopes, printed CVs
    const tray = group(g, -0.4, 0.67, 0.0, 0.15);
    box(tray, 0.26, 0.008, 0.34, M.steel, 0, 0.004, 0);
    box(tray, 0.26, 0.05, 0.008, M.steel, 0, 0.03, -0.17);
    for (const s of [-1, 1]) box(tray, 0.008, 0.05, 0.34, M.steel, s * 0.13, 0.03, 0);
    for (let i = 0; i < 5; i++) box(tray, 0.22, 0.004, 0.11, M.paper, (i % 2) * 0.012, 0.012 + i * 0.0045, -0.04 + i * 0.012).rotation.y = (i - 2) * 0.07;
    const cvMat = std({ map: S.cvPaper().tex, roughness: 0.85, color: '#cfcfcf' });
    [[0.02, 0.05, 0.2], [0.26, 0.0, -0.25], [0.12, 0.02, 0.05]].forEach(([x, zz, rot], i) => {
      put(g, new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), cvMat), x, 0.675 + i * 0.003, zz, false).rotation.set(-Math.PI / 2, 0, rot);
    });
    cyl(g, 0.006, 0.006, 0.14, std({ color: '#1f4fbf' }), 0.46, 0.676, 0.08, 8).rotation.set(0, 0.6, Math.PI / 2);
  }

  // ---- 11: SAMS workbench ---------------------------------------------------------------------------------
  {
    const g = group(world, 0.5, 0, RZ - 0.4, Math.PI);
    const top = 0.92;
    rbox(g, 1.4, 0.04, 0.72, M.wood, 0, 0.9, 0, 0.01);
    for (const sx of [-0.65, 0.65]) for (const sz of [-0.3, 0.3]) box(g, 0.05, 0.88, 0.05, M.steel, sx, 0.44, sz);
    box(g, 1.3, 0.03, 0.6, M.steel, 0, 0.25, 0);
    rbox(g, 0.8, 0.003, 0.46, std({ color: '#1d5c4a', roughness: 0.8 }), -0.15, 0.922, 0.08, 0.001); // cutting mat
    display(g, photo('shot_sams'), 0.5, 0.38, 1.27, -0.2, -0.16, top); // a real screenshot of the API
    display(g, S.cameraGrid(), 0.44, -0.36, 1.25, -0.22, 0.2, top);
    // the Jetson Nano, true to size
    const j = group(g, -0.1, 0.924, 0.14, 0.3);
    box(j, 0.1, 0.004, 0.08, M.pcb, 0, 0.014, 0);
    for (const sx of [-0.044, 0.044]) for (const sz of [-0.034, 0.034]) cyl(j, 0.003, 0.003, 0.012, M.brass, sx, 0.006, sz, 8);
    box(j, 0.06, 0.004, 0.06, M.black, -0.008, 0.018, 0);
    const fin = std({ color: '#1a1c21', roughness: 0.35, metalness: 0.8 });
    for (let i = 0; i < 11; i++) box(j, 0.058, 0.02, 0.0025, fin, -0.008, 0.03, -0.027 + i * 0.0054);
    box(j, 0.016, 0.014, 0.02, M.metal, 0.04, 0.023, -0.026);
    box(j, 0.016, 0.016, 0.014, M.metal, 0.04, 0.024, 0.0);
    box(j, 0.014, 0.012, 0.014, M.metal, 0.04, 0.022, 0.024);
    box(j, 0.004, 0.002, 0.004, lit('#3dff8a', 2), -0.044, 0.017, 0.03, false);
    plate(g, 'JETSON NANO · edge-07', 0.11, 0.016, -0.1, 0.9265, 0.22, { bg: '#f1efe8', fg: '#14161c', size: 0.62 }).rotation.x = -Math.PI / 2;
    cyl(g, 0.035, 0.035, 0.03, M.metal, 0.2, 0.936, 0.22);
    rbox(g, 0.07, 0.03, 0.13, std({ color: '#e0a82e', roughness: 0.6 }), -0.5, 0.936, 0.18, 0.01).rotation.y = 0.3;
    // the camera, on the wall above, looking back at you
    // the wall is 0.4 behind the bench centre: plate on the wall, arm out, ball joint, then the head
    const cam = group(g, 0.05, 2.1, -0.4);
    cyl(cam, 0.045, 0.045, 0.012, M.white, 0, 0, 0.006, 20).rotation.x = Math.PI / 2;
    cyl(cam, 0.011, 0.011, 0.13, M.white, 0, 0, 0.07, 10).rotation.x = Math.PI / 2;
    put(cam, new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 10), M.white), 0, 0, 0.14);
    cyl(cam, 0.011, 0.011, 0.05, M.white, 0, -0.025, 0.14, 10);
    const head = group(cam, 0, -0.085, 0.17);
    head.rotation.x = 0.42;
    rbox(head, 0.075, 0.075, 0.2, M.white, 0, 0, 0, 0.012);
    box(head, 0.085, 0.008, 0.23, M.white, 0, 0.042, 0.01);
    cyl(head, 0.026, 0.026, 0.012, M.black, 0, 0, 0.103).rotation.x = Math.PI / 2;
    cyl(head, 0.014, 0.014, 0.014, std({ color: '#101838', roughness: 0.05, metalness: 1 }), 0, 0, 0.105).rotation.x = Math.PI / 2;
    const rec = put(head, new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 8), lit('#ff3b30', 3)), 0.026, 0.024, 0.101, false);
    animated.push((t) => { rec.visible = Math.floor(t * 1.4) % 2 === 0; });
  }

  // ---- 12: bookshelf -------------------------------------------------------------------------------------------
  {
    const g = group(world, -RX + 0.17, 0, -0.3, Math.PI / 2);
    box(g, 1.04, 2.1, 0.02, M.wood, 0, 1.05, -0.15);
    for (const sx of [-0.51, 0.51]) box(g, 0.022, 2.1, 0.3, M.wood, sx, 1.05, 0);
    const shelves = [0.06, 0.48, 0.9, 1.3, 1.7, 2.09];
    shelves.forEach((y) => box(g, 1.0, 0.022, 0.3, M.wood, 0, y, 0));
    const titled = ['CLEAN CODE', 'DESIGN PATTERNS', 'TEST-DRIVEN DEVELOPMENT', 'NODE.JS', 'NESTJS', 'TYPESCRIPT', 'POSTGRESQL', 'KAFKA', 'REDIS', 'DOCKER', 'KUBERNETES', 'TERRAFORM', 'gRPC', 'SOLID'];
    const palette = ['#1b2a5c', '#7a2e2e', '#e9e8e4', '#2e4a3a', '#c8a45a', '#14161c', '#2f5d8a', '#8a4b2f', '#d9d2c0', '#3b3f47'];
    const cover = palette.map((color) => std({ color, roughness: 0.7 }));
    let n = 0;
    let k = 7;
    const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (let s = 0; s < 5; s++) {
      let x = -0.47;
      const tall = shelves[s + 1] - shelves[s] - 0.04;
      const eye = s === 2 || s === 3;
      while (x < 0.4) {
        const bw = eye ? 0.04 + r() * 0.022 : 0.024 + r() * 0.03;
        const h = Math.min(tall, 0.2 + r() * 0.12);
        const ci = Math.floor(r() * palette.length);
        const y = shelves[s] + 0.011 + h / 2;
        rbox(g, bw, h, 0.2 + r() * 0.04, cover[ci], x + bw / 2, y, 0.02, 0.003);
        if (eye && n < titled.length) {
          const light = [2, 4, 8].includes(ci);
          plate(g, titled[n++], h - 0.03, bw - 0.008, x + bw / 2, y, 0.142, { bg: palette[ci], fg: light ? '#14161c' : '#f1efe8', size: 0.6, font: 'sans' }, true).rotation.z = Math.PI / 2;
        }
        x += bw + 0.003;
        if (r() < 0.08) x += 0.08;
      }
    }
  }

  // ---- 13: the photo wall, over the sofa ---------------------------------------------------------------------------
  {
    const g = group(world, -1.7, 0.12, RZ - 0.02, Math.PI); // local +x runs toward the west
    focusable.nasa2 = frame(g, photo('nasa2'), 0.62, 1.779, -0.72, 2.05, 0);
    focusable.mie2 = frame(g, photo('mie2'), 0.5, 1.5, 0.02, 2.07, 0, 0, { dark: true });
    focusable.nile = frame(g, photo('nile'), 0.5, 1.5, 0.7, 2.07, 0);
    focusable.nasa1 = frame(g, photo('nasa1'), 0.52, 1.333, -0.8, 1.58, 0, 0, { dark: true });
    focusable.gdsc = frame(g, photo('gdsc'), 0.46, 1.5, 0.72, 1.6, 0, 0, { dark: true });
    // the shelf, lit from below, with frames leaning on it
    rbox(g, 2.5, 0.035, 0.17, M.wood, 0, 1.04, 0.085, 0.006);
    box(g, 2.4, 0.006, 0.012, lit('#ffb86a', 1.6), 0, 1.019, 0.15, false);
    focusable.mie1 = frame(g, photo('mie1'), 0.3, 0.75, -0.02, 1.3, 0.075, 0, { lean: 0.1 });
    focusable.rally1 = frame(g, photo('rally1'), 0.36, 1.333, -0.42, 1.225, 0.085, 0.08, { dark: true, lean: 0.12 });
    focusable.rally2 = frame(g, photo('rally2'), 0.21, 0.75, 0.33, 1.235, 0.085, -0.1, { lean: 0.12 });
    focusable.nasa3 = frame(g, photo('nasa3'), 0.2, 0.75, -1.02, 1.225, 0.08, 0.12, { lean: 0.12 });
    focusable.c_mie = frame(g, photo('c_mie'), 0.17, 0.692, 1.02, 1.215, 0.08, -0.14, { dark: true, mat: 0.012, lean: 0.12, paper: true });
    // the award itself: a crystal block on a base
    rbox(g, 0.09, 0.02, 0.06, M.black, 0.75, 1.068, 0.09, 0.003);
    rbox(g, 0.07, 0.11, 0.02, new THREE.MeshPhysicalMaterial({ color: '#dff3ff', roughness: 0.03, transmission: 0.9, thickness: 0.02, ior: 1.5 }), 0.75, 1.133, 0.09, 0.004);
    plate(g, 'BEST IDEA · MIE 2025', 0.075, 0.012, 0.75, 1.068, 0.121, { bg: '#c8a45a', fg: '#1c1408', size: 0.66 }, true);
    // the winner's cheque from the NASA photo, standing on the sofa back under the shelf
    const printed = (map: THREE.Texture) => std({ map, roughness: 0.6, color: '#6f6f6f', emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.2 });
    const cq = group(g, -0.45, 0.795, 0.07);
    cq.rotation.x = -0.12;
    box(cq, 0.86, 0.41, 0.006, M.white, 0, 0, 0);
    put(cq, new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.41), printed(T.chequeTexture())), 0, 0, 0.006, false);
    cq.userData.dist = 0.95;
    focusable.cheque = cq;
    // his ID cards from each competition, hung by their lanyards from hooks under the shelf
    const ids: [string, string, string][] = [
      ['NASA SPACE APPS', 'CAIRO 2024', '#1f4fbf'],
      ['MADE IN EGYPT', 'MIE 2025', '#c2332b'],
      ['EGYPT IoT & AI', 'CHALLENGE 2025', '#1f8a4c'],
      ['EGYPT RALLY', '2024', '#d1911c'],
      ['GEN Z HACKATHON', '2023', '#6a3fd6'],
    ];
    ids.forEach(([event, line, color], i) => {
      const b = group(g, 0.1 + i * 0.14, 1.02, 0.12);
      b.rotation.z = [-0.04, 0.03, -0.02, 0.05, -0.03][i];
      cyl(b, 0.004, 0.004, 0.014, M.metal, 0, -0.005, 0, 8);
      box(b, 0.014, 0.24, 0.0015, std({ color, roughness: 0.8 }), 0, -0.13, 0);
      box(b, 0.02, 0.014, 0.005, M.metal, 0, -0.255, 0);
      const card = group(b, 0, -0.325, 0.001);
      rbox(card, 0.085, 0.125, 0.003, M.white, 0, 0, 0, 0.001);
      put(card, new THREE.Mesh(new THREE.PlaneGeometry(0.081, 0.121), printed(T.badgeTexture(event, line, profile.name, color))), 0, 0, 0.004, false);
      card.userData.dist = 0.36;
      focusable['id' + i] = card;
    });
    // the sofa under it
    const s = group(world, -1.6, 0, 1.84, Math.PI);
    rbox(s, 1.6, 0.22, 0.8, M.fabric, 0, 0.2, 0, 0.05);
    rbox(s, 1.6, 0.4, 0.2, M.fabric, 0, 0.5, -0.3, 0.06); // low back: the cheque stands on it
    for (const sx of [-0.86, 0.86]) rbox(s, 0.16, 0.42, 0.8, M.fabric, sx, 0.33, 0, 0.05);
    for (const sx of [-0.39, 0.39]) rbox(s, 0.76, 0.12, 0.6, std({ color: '#343647', roughness: 0.95 }), sx, 0.36, 0.08, 0.05);
    rbox(s, 0.38, 0.38, 0.12, std({ color: '#6a3fd6', roughness: 0.9 }), -0.6, 0.5, -0.02, 0.05).rotation.set(-0.75, 0, 0.12);
    for (const sx of [-0.7, 0.7]) for (const sz of [-0.3, 0.3]) cyl(s, 0.02, 0.02, 0.09, M.black, sx, 0.045, sz, 10);
  }

  // ---- sizing --------------------------------------------------------------------------------------------------------
  let narrow = false;
  let vw = 1;
  let vh = 1;
  function resize() {
    vw = canvas.clientWidth || window.innerWidth;
    vh = canvas.clientHeight || window.innerHeight;
    renderer.setSize(vw, vh, false);
    composer.setPixelRatio(DPR);
    composer.setSize(vw, vh);
    narrow = vw < 900;
    bokeh.enabled = dofOk && !narrow; // phones skip depth of field: it costs a second pass over the scene
    camera.aspect = vw / vh;
    camera.fov = narrow ? 64 : vw / vh < 1.5 ? 58 : 52;
  }
  resize();
  window.addEventListener('resize', resize);

  // ---- frame -----------------------------------------------------------------------------------------------------------
  const path = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.p)), false, 'catmullrom', 0.3);
  const N = SHOTS.length;
  let target = 0;
  let cur = 0;
  let walked = 0;
  let frameNo = 0;
  let shadowFrames = 90; // keep redrawing shadows while photos and fonts arrive
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const clock = new THREE.Clock();
  let focusOn = false;
  let fz = 0;
  const fPos = new THREE.Vector3();
  const fLook = new THREE.Vector3();
  let focusDist = 2.5;
  /** Walk up to a framed picture and face it; null lets go. */
  function focus(o: THREE.Object3D | null) {
    focusOn = !!o;
    if (!o) return;
    o.getWorldPosition(fLook);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));
    n.y = 0;
    fPos.copy(fLook).addScaledVector(n.normalize(), (o.userData.dist as number) ?? 0.78);
  }

  // Hovering (or tapping) a frame in the picture itself does the same. The page
  // sits on top of the canvas, so the pointer is read from the window and
  // ignored while it is over a card or a control.
  const frames = new Set(Object.values(focusable));
  const ray = new THREE.Raycaster();
  ray.far = 6;
  let px = -1;
  let py = -1;
  let pointerMoved = false;
  let byHover = false;
  let letGoAt = 0;
  const DWELL = 1000; // ms the pointer must rest on a frame before the camera goes to it
  let pending: THREE.Object3D | null = null;
  let held: THREE.Object3D | null = null;
  let dwellAt = 0;
  let tapped = false;
  const onPointer = (e: PointerEvent) => {
    const overUi = (e.target as Element | null)?.closest?.('.sheet, .nav, .rail, .hero-in, a, button');
    px = overUi ? -1 : e.clientX;
    py = e.clientY;
    pointerMoved = true;
    if (e.type === 'pointerdown' && e.pointerType !== 'mouse') tapped = true;
  };
  window.addEventListener('pointermove', onPointer);
  window.addEventListener('pointerdown', onPointer);
  window.addEventListener('scroll', () => { px = -1; pointerMoved = true; }, { passive: true });
  function frameUnderPointer() {
    if (px < 0) return null;
    ray.setFromCamera(new THREE.Vector2((px / vw) * 2 - 1, 1 - (py / vh) * 2), camera);
    // first thing the ray meets, so walls and furniture hide what is behind them
    for (let o: THREE.Object3D | null = ray.intersectObject(world, true)[0]?.object ?? null; o; o = o.parent) if (frames.has(o)) return o;
    return null;
  }

  function tick() {
    requestAnimationFrame(tick);
    if (document.hidden) return;
    const t = reducedMotion ? 0 : clock.getElapsedTime();
    const prev = cur;
    cur = reducedMotion ? target : cur + (target - cur) * 0.07;
    if (Math.abs(target - cur) < 0.0004) cur = target;
    walked += Math.abs(cur - prev);

    const i = clamp(Math.floor(cur), 0, N - 2);
    const f = ease(cur - i);
    path.getPoint((i + f) / (N - 1), pos);
    const a = SHOTS[i];
    const b = SHOTS[i + 1];
    const ay = narrow ? a.my ?? a.l[1] : a.l[1];
    const by = narrow ? b.my ?? b.l[1] : b.l[1];
    look.set(a.l[0] + (b.l[0] - a.l[0]) * f, ay + (by - ay) * f, a.l[2] + (b.l[2] - a.l[2]) * f);
    if (!reducedMotion) {
      // a footstep's worth of bob while moving, a slow breath while standing
      const moving = clamp(Math.abs(target - cur) * 3, 0, 1);
      pos.y += Math.sin(walked * 26) * 0.012 * moving + Math.sin(t * 0.9) * 0.004;
      look.x += Math.sin(t * 0.23) * 0.02;
      look.y += Math.cos(t * 0.31) * 0.012;
    }
    if (pointerMoved) {
      pointerMoved = false;
      const hit = frameUnderPointer();
      document.documentElement.style.cursor = hit ? 'zoom-in' : '';
      if (hit) {
        letGoAt = 0;
        if (hit !== pending) {
          pending = hit;
          dwellAt = performance.now() + (tapped ? 0 : DWELL); // a tap is deliberate; a passing mouse is not
        }
      } else {
        pending = null;
      }
      tapped = false;
      if (hit) {
        // wait for the dwell below
      } else if (byHover && !letGoAt) letGoAt = performance.now() + 220; // a short grace, so the edge of a frame does not flicker
    }
    if (pending && pending !== held && performance.now() >= dwellAt) {
      focus(pending);
      held = pending;
      byHover = true;
    }
    if (letGoAt && performance.now() > letGoAt) {
      focus(null);
      held = null;
      byHover = false;
      letGoAt = 0;
    }
    fz = reducedMotion ? +focusOn : fz + (+focusOn - fz) * 0.085;
    if (fz > 0.002) {
      const e = smooth(fz, 0, 1);
      pos.lerp(fPos, e);
      look.lerp(fLook, e);
    }
    camera.position.copy(pos);
    camera.lookAt(look);
    // keep whatever is being looked at in focus
    focusDist += (pos.distanceTo(look) - focusDist) * 0.08;
    (bokeh.uniforms as Record<string, THREE.IUniform>).focus.value = focusDist;
    grade.uniforms.t.value = t;
    // shift the picture away from wherever the text card sits
    const side = a.side + (b.side - a.side) * f;
    if (narrow) camera.setViewOffset(vw, vh, 0, vh * 0.23, vw, vh); // phones keep the top 42% of the screen for the scene
    else camera.setViewOffset(vw, vh, -vw * 0.2 * side, 0, vw, vh);
    camera.updateProjectionMatrix();

    // the entry door swings open as you walk up to it and stays open
    door.rotation.y = smooth(cur, 0.1, 0.7) * 1.7;
    // light only squeezes out under a shut door: once it is open there is no slit to glow
    const shut = 1 - smooth(cur, 0.1, 0.5);
    leak.intensity = 0.5 * shut;
    underDoor.visible = shut > 0.03;
    (entryLed.material as THREE.MeshBasicMaterial).color.copy(cur > 0.06 ? ledGreen : ledRed);
    // the server-room door: badge in, it opens; it shuts behind you on the way out
    const open = smooth(cur, DOOR_AT + 0.12, DOOR_AT + 0.6) * (1 - smooth(cur, DOOR_OUT + 0.45, DOOR_OUT + 0.9));
    serverDoor.rotation.y = open * 1.75;
    (readerLed.material as THREE.MeshBasicMaterial).color.copy(open > 0.02 ? ledGreen : ledRed);

    for (const fn of animated) fn(t);
    if (!reducedMotion) {
      frameNo++;
      if (frameNo % 24 === 0) rackTex[(frameNo / 24) % 3].draw(t);
      screens.forEach((sc, n) => {
        if ((frameNo + n) % 4) return;
        sc.at ??= sc.m.getWorldPosition(new THREE.Vector3());
        if (sc.at.distanceToSquared(pos) < 30) sc.s.draw(t);
      });
    }
    if (shadowFrames > 0) {
      shadowFrames--;
      renderer.shadowMap.needsUpdate = true;
    }
    composer.render();
  }
  document.fonts?.ready.then(() => {
    screens.forEach((sc) => sc.s.draw(reducedMotion ? 0 : clock.getElapsedTime()));
    rackTex.forEach((r) => r.draw(0));
  });
  tick();

  return {
    setProgress(s) {
      target = clamp(s, 0, N - 1);
    },
    snap() {
      cur = target;
      focus(null);
      pending = held = null;
      byHover = false;
      letGoAt = 0;
    },
    setFocus(name) {
      pending = held = null;
      byHover = false;
      letGoAt = 0;
      focus(name ? focusable[name] ?? null : null);
    },
  };
}
