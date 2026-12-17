// Lámina 1 · Sistema generalizado de instrumentación médica (Webster §1.1).
// Un banco de instrumentos: una cámara de pulso (mensurando) empuja el émbolo
// de un transductor (sensor); su señal pasa por un chasis acondicionador y sale
// a un manómetro (pantalla), a un tambor registrador (almacenamiento) y a una
// antena (transmisión). Una pila lo alimenta, una fuente de calibración le
// inyecta 100 mmHg conocidos y una válvula cierra el lazo de control.
//
//   node tools/anatomy/fig-1-1.mjs   →   assets/laminas/sistema-generalizado.html
//
// Kit isométrico: tools/anatomy/kit (licencia MIT, ver LICENSE-kit.txt).

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "./kit/iso-kit.mjs";
import { kitScript } from "./scripts/inline-kit.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "..", "assets", "laminas");

const WIDTH = 640;
const HEIGHT = 400;

/* ---------- Modelo: presión arterial ---------- */
// Onda de presión de un pulso a 72 lpm: subida sistólica, muesca dícrota y
// caída diastólica, entre 80 y 120 mmHg.
const BPM = 72;
const P_DIA = 80;
const P_SYS = 120;
const LIFT = 4; // mm que sube la membrana entre diástole y sístole
const PER_TURN = 200; // mmHg por vuelta de la aguja del manómetro
const CAL = 100; // señal de calibración, mmHg

/* ---------- Mundo ---------- */
const PLATE = { x: -168, y: -66, w: 330, d: 128, r: 8 };
const PLATE_H = 12;
const FOOT_H = 5;

const CHAMBER = [-122, 6];
const CH_R = 13;
const CH_Z = 4;
const CH_TOP = 28;
const MEMBRANE_R = 9.5;

const POST = [-122, -34];
const POST_TOP = 78;
const HOUSING = [-122, 6];
const HOUSING_Z = 50;
const HOUSING_H = 15;

const CHASSIS = { x: -82, y: -44, w: 84, d: 64, r: 4 };
const CHASSIS_Z = 3;
const CHASSIS_H = 34;
const CH_TOPZ = CHASSIS_Z + CHASSIS_H;
const ANTENNA = [-74, -36];

const CALBOX = { x: -78, y: 32, w: 34, d: 20, r: 3 };
const CAL_H = 12;

const BATTERY = { x: 22, y: -58, w: 40, d: 24, r: 3 };
const BAT_H = 20;

const DIAL = [54, 14];
const DIAL_R = 22;
const DIAL_Z = 24;
const DIAL_H = 8;
const DIAL_TOP = DIAL_Z + DIAL_H;

const DRUM = [124, -12];
const DRUM_R = 15;
const DRUM_Z = 8;
const DRUM_H = 40;

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [POST[0], POST[1], POST_TOP + 4], [ANTENNA[0], ANTENNA[1], CH_TOPZ + 48], [DRUM[0], DRUM[1], DRUM_Z + DRUM_H + 8]],
  WIDTH,
  HEIGHT,
  { pad: 26, azimuth: 38 },
);

const at = (point) => k.iso(point, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const byDepth = (points) => [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
const block = (name, svg) => `<g class="blk" data-block="${name}">${svg}</g>`;

/* ---------- Banco ---------- */
function bench() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 22))) {
    out.push(S(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid", inner: L(k.sideSeam(PLATE, -5, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "faint" }));
  const screws = k.corners(PLATE, 10);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // Regla grabada en el borde delantero
  const strip = { x: -40, y: PLATE.y + PLATE.d - 14, w: 186, d: 7, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.8, 0.6, [2, 3.6], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  out.push(D([at([strip.x + 2, strip.y + 3.5, 0.6]), at([strip.x + strip.w - 2, strip.y + 3.5, 0.6])], { size: 0.45 }));
  // Placa de identificación
  const label = { x: -150, y: PLATE.y + PLATE.d - 22, w: 40, d: 14, r: 1.5 };
  out.push(S(k.slabOf(label, 0, 0.8, P, 4), { tone: "lo", crease: "none" }));
  out.push(L(k.planOutline(k.insetPlan(label, 1.6), 0.8, P, 4), { tone: "faint" }));
  [[30, 4.6], [22, 7.4], [26, 10.2]].forEach(([len, dy]) => out.push(L(k.lineOnTop([label.x + 5, label.y + dy], [label.x + 5 + len, label.y + dy], 0.8, P), { tone: "lo", free: true })));
  out.push(D([at([label.x + 2.4, label.y + 7, 0.8]), at([label.x + label.w - 2.4, label.y + 7, 0.8])], { size: 0.4 }));
  return out.join("");
}

/* ---------- Cables por el suelo del banco ---------- */
const floor = (points) => points.map(([x, y]) => at([x, y, 0.4]));
function floorWire(name, points, tone = "lo") {
  const pts = floor(points);
  return `<g data-wire="${name}">${k.wireSvg(pts[0], pts[pts.length - 1], { via: pts.slice(1, -1), tone, size: 1.1 })}</g>`;
}

/* ---------- Mensurando: cámara de pulso ---------- */
function chamber() {
  const [x, y] = CHAMBER;
  const out = [];
  out.push(S(k.cylinder(x, y, CH_R + 4, 0, CH_Z, P, 48, 0.6), { tone: "mid" }));
  out.push(D(byDepth([0, 1, 2, 3].map((i) => [x + Math.cos(i * Math.PI / 2 + 0.6) * (CH_R + 2), y + Math.sin(i * Math.PI / 2 + 0.6) * (CH_R + 2)])).map(([px, py]) => at([px, py, CH_Z])), { size: 0.45 }));
  out.push(S(k.cylinder(x, y, CH_R, CH_Z, CH_TOP - CH_Z, P, 56, 0.6), {
    tone: "hi",
    crease: "lo",
    inner: L([10, 18].map((z) => k.sideArc(x, y, CH_R, z, P, 28)).join(""), { tone: "faint" }),
  }));
  out.push(L(k.knurl(x, y, CH_R, CH_TOP - 4, CH_TOP, 60, P, 0.3), { tone: "lo" }));
  out.push(L(k.ring(x, y, MEMBRANE_R + 1.6, CH_TOP, P, 48), { tone: "lo" }));
  return out.join("");
}

// La membrana sube y baja con la presión (grupo que se traslada)
function membrane() {
  const [x, y] = CHAMBER;
  return S(k.cylinder(x, y, MEMBRANE_R, CH_TOP, 1.2, P, 48, 0.4), { tone: "hi", crease: "lo" }) +
    L(k.ring(x, y, MEMBRANE_R - 3, CH_TOP + 1.2, P, 40), { tone: "faint" });
}

/* ---------- Control y retroalimentación: válvula en la cámara ---------- */
function valve() {
  const [x, y] = CHAMBER;
  const vy = y + CH_R;
  const out = [];
  out.push(S(k.slabOf({ x: x - 3, y: vy - 1, w: 6, d: 5, r: 1 }, 10, 6, P, 2), { tone: "mid", crease: "none" }));
  out.push(S(k.cylinder(x, vy + 6, 3.4, 8, 10, P, 24), { tone: "mid" }));
  out.push(L(k.knurl(x, vy + 6, 3.4, 8, 18, 22, P), { tone: "lo" }));
  out.push(L(k.lineOnTop([x - 2, vy + 6], [x + 3, vy + 6], 18, P), { tone: "hi" }));
  return out.join("");
}

/* ---------- Sensor: poste, brazo, transductor y émbolo ---------- */
function stand() {
  const [x, y] = POST;
  const out = [];
  const foot = { x: x - 10, y: y - 9, w: 20, d: 18, r: 2.5 };
  out.push(S(k.slabOf(foot, 0, 5, P, 4, 0.6), { tone: "mid" }));
  out.push(D([at([foot.x + 3, foot.y + 3, 5]), at([foot.x + foot.w - 3, foot.y + 3, 5]), at([foot.x + 3, foot.y + foot.d - 3, 5]), at([foot.x + foot.w - 3, foot.y + foot.d - 3, 5])], { size: 0.4 }));
  out.push(S(k.cylinder(x, y, 5, 5, 4, P, 28), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, 3, 9, POST_TOP - 9, P, 28), { tone: "mid", crease: "none", inner: L([30, 46].map((z) => k.sideArc(x, y, 3, z, P, 14)).join(""), { tone: "faint" }) }));
  out.push(S(k.cylinder(x, y, 3.6, POST_TOP, 2, P, 28), { tone: "mid" }));
  return out.join("");
}

function plungerRod() {
  const [x, y] = HOUSING;
  // Émbolo: punta sobre la membrana en reposo (diástole); el grupo sube con ella
  return S(k.cylinder(x, y, 2.4, CH_TOP + 1.2, 2, P, 20), { tone: "hi" }) +
    S(k.cylinder(x, y, 1.3, CH_TOP + 3.2, HOUSING_Z - CH_TOP - 3.2 + 2, P, 16), { tone: "hi", crease: "none" });
}

function sensorHead() {
  const [x, y] = HOUSING;
  const out = [];
  const clampZ = HOUSING_Z + 4;
  // Brazo desde el poste
  const arm = { x: x - 3, y: POST[1] + 5, w: 6, d: y - POST[1] - 5 - 7, r: 1.5 };
  out.push(S(k.slabOf({ x: POST[0] - 6, y: POST[1] - 6, w: 12, d: 12, r: 2 }, clampZ - 2, 10, P, 4, 0.5), { tone: "mid" }));
  out.push(S(k.slabOf(arm, clampZ, 4, P, 3, 0.4), { tone: "mid" }));
  out.push(D([at([x, arm.y + 4, clampZ + 4]), at([x, arm.y + arm.d - 3, clampZ + 4])], { size: 0.4 }));
  // Cuerpo del transductor
  out.push(S(k.cylinder(x, y, 4, HOUSING_Z - 3, 3, P, 24), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, 7.5, HOUSING_Z, HOUSING_H, P, 40, 0.6), {
    tone: "hi",
    crease: "lo",
    inner: L(k.sideArc(x, y, 7.5, HOUSING_Z + 5, P, 24), { tone: "faint" }),
  }));
  out.push(L(k.knurl(x, y, 7.5, HOUSING_Z + HOUSING_H - 3, HOUSING_Z + HOUSING_H, 34, P, 0.3), { tone: "lo" }));
  out.push(L(k.ring(x, y, 4.6, HOUSING_Z + HOUSING_H, P, 28), { tone: "lo" }));
  out.push(D([at([x, y, HOUSING_Z + HOUSING_H])], { size: 0.6, tone: "hi" }));
  // Prensaestopas del cable
  out.push(S(k.slabOf({ x: x + 6, y: y - 2, w: 5, d: 4, r: 1.2 }, HOUSING_Z + 6, 4, P, 2), { tone: "mid", crease: "none" }));
  return out.join("");
}

/* ---------- Acondicionamiento de señal: el chasis ---------- */
const KNOBS = [[-22, -6, "gain"], [-8, -6, "filter"]];
function chassis() {
  const out = [];
  const plan = CHASSIS;
  out.push(`<path class="iso-halo" d="${k.haloOf(plan, 0, CH_TOPZ, P)}" style="opacity:.18"/>`);
  for (const [x, y] of byDepth(k.corners(plan, 6))) out.push(S(k.cylinder(x, y, 3, 0, CHASSIS_Z, P, 18), { tone: "lo" }));
  out.push(S(k.slabOf(plan, CHASSIS_Z, CHASSIS_H, P, 6, 1), {
    tone: "hi",
    crease: "lo",
    inner: L(k.sideSeam(plan, CHASSIS_Z + 8, P, 6), { tone: "faint" }),
  }));
  // Tapa: ranura perimetral, tornillos, rejilla
  out.push(L(k.planOutline(k.insetPlan(plan, 3.5), CH_TOPZ, P, 6), { tone: "faint" }));
  const screws = k.corners(plan, 6.5);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 1.6, CH_TOPZ, P, 14)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, CH_TOPZ])), { size: 0.4 }));
  const vent = { x: plan.x + 46, y: plan.y + 10, w: 28, d: 22, r: 2 };
  out.push(L(k.planOutline(vent, CH_TOPZ, P, 3), { tone: "lo" }));
  out.push(D(k.dotGrid(vent.x + 3, vent.y + 3, 6, 5, 4.4, CH_TOPZ, P), { size: 0.55, tone: "lo" }));
  // Mandos: ganancia y filtro
  for (const [dx, dy] of KNOBS) {
    const kx = plan.x + plan.w / 2 + dx, ky = plan.y + plan.d / 2 + dy + 14;
    out.push(L(k.ring(kx, ky, 7.4, CH_TOPZ, P, 32), { tone: "lo" }));
    out.push(L(k.radialTicks(kx, ky, 7.4, 10, 5, CH_TOPZ, [1, 1.8], P, -2.4, 4.8).minor, { tone: "lo" }));
    out.push(S(k.cylinder(kx, ky, 5, CH_TOPZ, 5, P, 32), { tone: "mid" }));
    out.push(L(k.knurl(kx, ky, 5, CH_TOPZ, CH_TOPZ + 5, 30, P), { tone: "lo" }));
    out.push(L(k.lineOnTop([kx, ky], [kx + 2.6, ky - 3.2], CH_TOPZ + 5, P), { tone: "hi" }));
  }
  // Etiqueta grabada en el frente
  out.push(k.faceTextSvg(k.sideMatrix([plan.x + 8, plan.y + plan.d, CHASSIS_Z + 21], CH_TOPZ, P, "right"), "AMPL · FILTRO", { size: 3.2, tone: "mid" }));
  return out.join("");
}

/* ---------- Transmisión: antena ---------- */
function antenna() {
  const [x, y] = ANTENNA;
  return S(k.cylinder(x, y, 3.4, CH_TOPZ, 3, P, 24), { tone: "mid" }) +
    S(k.cylinder(x, y, 1, CH_TOPZ + 3, 42, P, 12), { tone: "mid", crease: "none", inner: L([CH_TOPZ + 18, CH_TOPZ + 32].map((z) => k.sideArc(x, y, 1, z, P, 8)).join(""), { tone: "faint" }) }) +
    S(k.cylinder(x, y, 2.2, CH_TOPZ + 45, 2.4, P, 16), { tone: "hi" });
}

/* ---------- Calibración: fuente de referencia ---------- */
function calibrator() {
  const out = [];
  out.push(S(k.slabOf(CALBOX, 0, CAL_H, P, 4, 0.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(CALBOX, 2.5), CAL_H, P, 4), { tone: "faint" }));
  const kx = CALBOX.x + 10, ky = CALBOX.y + CALBOX.d / 2;
  out.push(S(k.cylinder(kx, ky, 4.4, CAL_H, 4, P, 28), { tone: "mid" }));
  out.push(L(k.knurl(kx, ky, 4.4, CAL_H, CAL_H + 4, 26, P), { tone: "lo" }));
  out.push(L(k.lineOnTop([kx, ky], [kx + 3.4, ky], CAL_H + 4, P), { tone: "hi" }));
  const bx = CALBOX.x + 25;
  out.push(S(k.cylinder(bx, ky, 3, CAL_H, 1.6, P, 24), { tone: "hi", crease: "lo" }));
  out.push(D([at([CALBOX.x + 3, CALBOX.y + 3, CAL_H]), at([CALBOX.x + CALBOX.w - 3, CALBOX.y + 3, CAL_H])], { size: 0.4 }));
  return out.join("");
}

/* ---------- Alimentación: pila ---------- */
function battery() {
  const out = [];
  out.push(S(k.slabOf(BATTERY, 0, BAT_H, P, 4, 0.8), { tone: "mid", inner: L(k.sideSeam(BATTERY, BAT_H - 5, P, 4), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(BATTERY, 3), BAT_H, P, 4), { tone: "faint" }));
  for (const [dx, tone] of [[9, "hi"], [BATTERY.w - 9, "mid"]]) {
    const tx = BATTERY.x + dx, ty = BATTERY.y + BATTERY.d / 2;
    out.push(S(k.cylinder(tx, ty, 3.4, BAT_H, 2, P, 20), { tone: "mid" }));
    out.push(S(k.cylinder(tx, ty, 1.8, BAT_H + 2, 4, P, 16), { tone }));
  }
  out.push(L(k.lineOnTop([BATTERY.x + 7, BATTERY.y + 4.5], [BATTERY.x + 11, BATTERY.y + 4.5], BAT_H, P), { tone: "hi" }));
  out.push(L(k.lineOnTop([BATTERY.x + 9, BATTERY.y + 2.5], [BATTERY.x + 9, BATTERY.y + 6.5], BAT_H, P), { tone: "hi" }));
  out.push(L(k.lineOnTop([BATTERY.x + BATTERY.w - 11, BATTERY.y + 4.5], [BATTERY.x + BATTERY.w - 7, BATTERY.y + 4.5], BAT_H, P), { tone: "hi" }));
  return out.join("");
}

/* ---------- Pantalla: manómetro ---------- */
function dial() {
  const [x, y] = DIAL;
  const out = [];
  out.push(S(k.cylinder(x, y, 12, 0, 3, P, 40), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, 6, 3, DIAL_Z - 3, P, 28), { tone: "mid", crease: "none", inner: L(k.sideArc(x, y, 6, 12, P, 16), { tone: "faint" }) }));
  out.push(S(k.cylinder(x, y, DIAL_R, DIAL_Z, DIAL_H, P, 72, 0.8), { tone: "hi", crease: "lo" }));
  out.push(L(k.knurl(x, y, DIAL_R, DIAL_TOP - 3.2, DIAL_TOP, 88, P, 0.3), { tone: "lo" }));
  out.push(L(k.ring(x, y, DIAL_R - 2.2, DIAL_TOP, P, 72), { tone: "lo" }));
  const ticks = k.radialTicks(x, y, DIAL_R - 3, 50, 5, DIAL_TOP, [1.3, 2.8], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  // Franja normal 80–120 mmHg grabada sobre la escala
  out.push(L(arcOnTop(x, y, DIAL_R - 7, (P_DIA / PER_TURN) * Math.PI * 2, (P_SYS / PER_TURN) * Math.PI * 2, DIAL_TOP), { tone: "red" }));
  out.push(L(k.ring(x, y, 1.8, DIAL_TOP, P, 16), { tone: "mid" }));
  out.push(k.faceTextSvg(k.topMatrix([x, y + 9], DIAL_TOP, P, "x"), "mmHg", { size: 2.6, tone: "lo", anchor: "middle" }));
  return out.join("");
}

function arcOnTop(cx, cy, r, from, to, z) {
  const points = [];
  for (let i = 0; i <= 24; i++) {
    const a = from + (to - from) * (i / 24);
    points.push([cx + Math.sin(a) * r, cy - Math.cos(a) * r]);
  }
  return k.onTop(points, z, P);
}

const needleAt = (p) => {
  const a = (p / PER_TURN) * Math.PI * 2;
  const [x, y] = DIAL;
  return k.lineOnTop([x - Math.sin(a) * 3.6, y + Math.cos(a) * 3.6], [x + Math.sin(a) * (DIAL_R - 4), y - Math.cos(a) * (DIAL_R - 4)], DIAL_TOP + 0.2, P);
};

/* ---------- Almacenamiento: tambor registrador ---------- */
function drum() {
  const [x, y] = DRUM;
  const out = [];
  out.push(S(k.cylinder(x, y, DRUM_R + 6, 0, 4, P, 56, 0.6), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, DRUM_R + 1, 4, DRUM_Z - 4, P, 56), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, DRUM_R, DRUM_Z, DRUM_H, P, 64), {
    tone: "hi",
    crease: "lo",
    inner: L([DRUM_Z + 3, DRUM_Z + DRUM_H - 3].map((z) => k.sideArc(x, y, DRUM_R, z, P, 32)).join(""), { tone: "faint" }),
  }));
  out.push(S(k.cylinder(x, y, DRUM_R + 1, DRUM_Z + DRUM_H, 2, P, 56, 0.4), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, 2.4, DRUM_Z + DRUM_H + 2, 3, P, 16), { tone: "mid" }));
  return out.join("");
}

// Brazo del estilete: poste delante del tambor, punta sobre el papel
const [vx, vy] = k.towardViewer(P);
const PEN_ANGLE = Math.atan2(vy, vx) + 0.9; // cerca del borde derecho: el papel gira hacia la izquierda
const PEN_TIP = [DRUM[0] + Math.cos(PEN_ANGLE) * DRUM_R, DRUM[1] + Math.sin(PEN_ANGLE) * DRUM_R];
const PEN_POST = [DRUM[0] + Math.cos(PEN_ANGLE) * (DRUM_R + 14), DRUM[1] + Math.sin(PEN_ANGLE) * (DRUM_R + 14)];
const zOfP = (p) => DRUM_Z + 6 + ((p - 60) / 80) * (DRUM_H - 12);
function penPost() {
  const [x, y] = PEN_POST;
  return S(k.cylinder(x, y, 4.6, 0, 3, P, 24), { tone: "mid" }) +
    S(k.cylinder(x, y, 2, 3, DRUM_Z + DRUM_H - 6, P, 16), { tone: "mid", crease: "none" }) +
    S(k.cylinder(x, y, 2.8, DRUM_Z + DRUM_H - 3, 3, P, 16), { tone: "mid" });
}
const penAt = (p) => {
  const z = zOfP(p);
  return k.segment([PEN_POST[0], PEN_POST[1], z], [PEN_TIP[0], PEN_TIP[1], z], P);
};

/* ---------- Cable aéreo del sensor ---------- */
function sensorCable() {
  const from = [HOUSING[0] + 11, HOUSING[1], HOUSING_Z + 8];
  const mid1 = [HOUSING[0] + 24, HOUSING[1] - 2, HOUSING_Z + 2];
  const mid2 = [CHASSIS.x + 12, CHASSIS.y + 30, CH_TOPZ + 10];
  const to = [CHASSIS.x + 10, CHASSIS.y + 36, CH_TOPZ];
  return `<g data-wire="sensor">${k.wireSvg(at(from), at(to), { via: [mid1, mid2].map(at), tone: "mid", size: 1.1 })}</g>`;
}

/* ---------- Ensamblaje (de atrás adelante) ---------- */
const PM0 = 0; // reposo: diástole
const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label:
    "Lámina del sistema generalizado de instrumentación médica. Sobre un banco: una cámara de pulso cuya membrana sube y baja con la presión arterial (mensurando); un transductor con émbolo apoyado en ella (sensor); un cable al chasis con mandos de ganancia y filtro (acondicionamiento de señal); un manómetro cuya aguja marca la presión (pantalla); un tambor que registra la onda (almacenamiento); una antena (transmisión); una pila (alimentación); una fuente de 100 mmHg (calibración) y una válvula en la cámara (control y retroalimentación).",
  body: [
    bench(),
    block("power", floorWire("power", [[BATTERY.x + 9, BATTERY.y + BATTERY.d], [BATTERY.x + 9, -10], [CHASSIS.x + CHASSIS.w, -10]])),
    block("output", floorWire("output", [[CHASSIS.x + CHASSIS.w, 10], [DIAL[0] - 12, 10]])),
    block("storage", floorWire("storage", [[CHASSIS.x + CHASSIS.w, 0], [100, 0], [100, -6], [PEN_POST[0] - 4.6, PEN_POST[1]]])),
    block("calibration", floorWire("calibration", [[CALBOX.x + 17, CALBOX.y], [CALBOX.x + 17, CHASSIS.y + CHASSIS.d]])),
    block("control", floorWire("control", [[CHASSIS.x + 10, CHASSIS.y + CHASSIS.d], [CHASSIS.x + 10, CHAMBER[1] + CH_R + 18], [CHAMBER[0], CHAMBER[1] + CH_R + 18], [CHAMBER[0], CHAMBER[1] + CH_R + 9.4]])),
    block("power", battery()),
    block("sensor", stand()),
    block("conditioning", chassis()),
    block("transmission", antenna()),
    block("measurand", chamber()),
    block("control", valve()),
    `<g class="blk" data-block="measurand" data-part="membrane">${membrane()}</g>`,
    `<g class="blk" data-block="sensor" data-part="plunger">${plungerRod()}</g>`,
    block("sensor", sensorHead()),
    block("sensor", sensorCable()),
    block("calibration", calibrator()),
    block("output", dial()),
    `<g class="blk" data-block="output"><path data-part="needle" class="iso-line" data-tone="lit" data-free="start" d="${needleAt(P_DIA)}" style="stroke-width:1.2"/></g>`,
    block("storage", drum()),
    `<g class="blk" data-block="storage"><path data-part="trace" class="iso-line" data-tone="red" d="" style="stroke-width:.9"/><path data-part="rim" class="iso-line" data-tone="lo" d=""/></g>`,
    block("storage", penPost()),
    `<g class="blk" data-block="storage"><path data-part="pen" class="iso-line" data-tone="hi" d="${penAt(P_DIA)}" style="stroke-width:1.1"/></g>`,
  ],
});

/* ---------- Bloques: lo que dice cada uno (Webster §1.1) ---------- */
const BLOCKS = [
  ["measurand", "Mensurando", "la presión arterial que se quiere medir"],
  ["sensor", "Sensor", "convierte la presión en señal eléctrica"],
  ["conditioning", "Acondicionamiento", "amplifica y filtra la señal"],
  ["output", "Pantalla", "muestra el valor al usuario"],
  ["storage", "Almacenamiento", "registra la onda para después"],
  ["transmission", "Transmisión", "envía los datos a otro equipo"],
  ["calibration", "Calibración", "inyecta 100 mmHg conocidos"],
  ["control", "Control", "la válvula actúa sobre el mensurando"],
  ["power", "Alimentación", "da energía al sistema"],
];

const live = `
const P = ${JSON.stringify(P)};
const BLOCKS = ${JSON.stringify(BLOCKS)};
const DIAL = ${JSON.stringify(DIAL)}, DIAL_R = ${DIAL_R}, DIAL_TOP = ${DIAL_TOP}, PER_TURN = ${PER_TURN};
const DRUM = ${JSON.stringify(DRUM)}, DRUM_R = ${DRUM_R}, DRUM_Z = ${DRUM_Z}, DRUM_H = ${DRUM_H};
const PEN_POST = ${JSON.stringify(PEN_POST)}, PEN_TIP = ${JSON.stringify(PEN_TIP)}, PEN_ANGLE = ${PEN_ANGLE};
const P_DIA = ${P_DIA}, P_SYS = ${P_SYS}, LIFT = ${LIFT}, BPM = ${BPM}, CAL = ${CAL};
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const $ = (name) => svg.querySelector('[data-part="' + name + '"]');
const membraneEl = $("membrane"), plungerEl = $("plunger"), needleEl = $("needle"), traceEl = $("trace"), penEl = $("pen"), rimEl = $("rim");
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const zOfP = ${zOfP.toString()};
const needleAt = ${needleAt.toString().replace("k.lineOnTop", "lineOnTop")};
const penAt = ${penAt.toString().replace("k.segment", "segment")};

// Onda arterial normalizada (0 = diástole, 1 = sístole)
const raw = (f) => Math.exp(-(((f - 0.14) / 0.075) ** 2)) + 0.38 * Math.exp(-(((f - 0.42) / 0.09) ** 2)) + 0.18 * Math.exp(-(((f - 0.3) / 0.12) ** 2));
let peak = 0; for (let i = 0; i < 200; i++) peak = Math.max(peak, raw(i / 200));
const wave = (f) => raw(f) / peak;

// Historia del registro: presión por ángulo del tambor
const SPIN = 0.55; // rad/s
const HISTORY = 240;
const hist = new Float32Array(HISTORY).fill(P_DIA);
let head = 0, turned = 0;

let active = 0, touring = true, idleTimer = 0, clock = 0, tourClock = 0, last = 0, frame = 0, visible = false;
let cal = 0; // 0 → paciente, 1 → señal de calibración (crossfade)

function setActive(index) {
  active = index;
  const name = BLOCKS[index][0];
  svg.querySelectorAll(".blk").forEach((g) => {
    const on = g.dataset.block === name;
    g.toggleAttribute("data-on", on);
    g.querySelectorAll(".iso-solid").forEach((s) => s.toggleAttribute("data-lit", on));
  });
}

function drumTrace() {
  // Ángulo del punto bajo la pluma = PEN_ANGLE; las muestras viejas giraron con el tambor
  const [vx, vy] = [Math.cos(P.azimuth * Math.PI / 180), Math.sin(P.azimuth * Math.PI / 180)];
  const facing = Math.atan2(vy, vx);
  const step = SPIN / 30; // rad entre muestras (30 por segundo)
  const runs = [];
  let run = [];
  for (let i = 0; i < HISTORY; i++) {
    const idx = (head - 1 - i + HISTORY * 2) % HISTORY;
    const a = PEN_ANGLE - i * step;
    const face = Math.cos(a - facing);
    if (face < 0.06) { if (run.length > 1) runs.push(run); run = []; continue; }
    const z = zOfP(hist[idx]);
    run.push(iso([DRUM[0] + Math.cos(a) * DRUM_R, DRUM[1] + Math.sin(a) * DRUM_R, z], P));
  }
  if (run.length > 1) runs.push(run);
  return runs.map((r) => "M" + r.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L")).join("");
}

function drumRim() {
  // Marcas de tiempo en el canto superior: giran con el tambor
  const [vx, vy] = [Math.cos(P.azimuth * Math.PI / 180), Math.sin(P.azimuth * Math.PI / 180)];
  const facing = Math.atan2(vy, vx);
  let d = "";
  for (let i = 0; i < 24; i++) {
    const a = -turned + (i / 24) * Math.PI * 2;
    if (Math.cos(a - facing) < 0.15) continue;
    const z0 = DRUM_Z + DRUM_H - 3, z1 = DRUM_Z + DRUM_H - (i % 4 === 0 ? 7 : 5);
    const p0 = iso([DRUM[0] + Math.cos(a) * DRUM_R, DRUM[1] + Math.sin(a) * DRUM_R, z0], P);
    const p1 = iso([DRUM[0] + Math.cos(a) * DRUM_R, DRUM[1] + Math.sin(a) * DRUM_R, z1], P);
    d += "M" + p0[0].toFixed(1) + " " + p0[1].toFixed(1) + "L" + p1[0].toFixed(1) + " " + p1[1].toFixed(1);
  }
  return d;
}

let sampleClock = 0, p = P_DIA;
function draw() {
  const lift = ((p - P_DIA) / (P_SYS - P_DIA)) * LIFT;
  const t = translateAlong(P, [0, 0, Math.max(0, lift)]);
  membraneEl.setAttribute("transform", t);
  plungerEl.setAttribute("transform", t);
  needleEl.setAttribute("d", needleAt(p));
  penEl.setAttribute("d", penAt(p));
  traceEl.setAttribute("d", drumTrace());
  rimEl.setAttribute("d", drumRim());
  const [, title, says] = BLOCKS[active];
  const text = title + " · " + says + " · " + Math.round(p) + " mmHg";
  if (readout.textContent !== text) readout.textContent = text;
  stage.setAttribute("aria-valuetext", text);
}

function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
  last = now;
  clock += dt;
  if (touring) {
    tourClock += dt;
    const next = Math.floor(tourClock / 2.8) % BLOCKS.length;
    if (next !== active) setActive(next);
  }
  const wantCal = BLOCKS[active][0] === "calibration" ? 1 : 0;
  cal += (wantCal - cal) * (1 - Math.exp(-dt / 0.35));
  const patient = P_DIA + (P_SYS - P_DIA) * wave((clock * BPM / 60) % 1);
  p = patient * (1 - cal) + CAL * cal;
  sampleClock += dt;
  while (sampleClock >= 1 / 30) { sampleClock -= 1 / 30; hist[head] = p; head = (head + 1) % HISTORY; turned += SPIN / 30; }
  draw();
  frame = visible && !still.matches ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible && !still.matches) { last = 0; frame = requestAnimationFrame(tick); } };
function steer(index) {
  touring = false;
  setActive(index);
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { touring = true; tourClock = active * 2.8; }, 5000);
  if (still.matches) draw();
}
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }).observe(stage);
stage.addEventListener("pointermove", (event) => {
  const hit = event.target.closest && event.target.closest("[data-block]");
  if (!hit) return;
  const index = BLOCKS.findIndex((b) => b[0] === hit.dataset.block);
  if (index >= 0 && index !== active) steer(index);
});
stage.addEventListener("click", (event) => {
  const hit = event.target.closest && event.target.closest("[data-block]");
  if (hit) steer(BLOCKS.findIndex((b) => b[0] === hit.dataset.block));
});
stage.addEventListener("keydown", (event) => {
  let to = null;
  if (event.key === "ArrowRight" || event.key === "ArrowDown") to = (active + 1) % BLOCKS.length;
  if (event.key === "ArrowLeft" || event.key === "ArrowUp") to = (active + BLOCKS.length - 1) % BLOCKS.length;
  if (event.key === "Home") to = 0;
  if (event.key === "End") to = BLOCKS.length - 1;
  if (to === null) return;
  event.preventDefault();
  steer(to);
});
// Tambor con trazo inicial (para que el registro no empiece vacío)
for (let i = 0; i < HISTORY; i++) { const tt = (i - HISTORY) / 30; hist[i] = P_DIA + (P_SYS - P_DIA) * wave(((tt * BPM / 60) % 1 + 1) % 1); }
head = 0;
setActive(0);
p = P_DIA; draw();
if (still.matches) touring = false;
`;

const body = k.plateHtml({
  fig: "Lám. 1",
  title: "Sistema generalizado",
  hint: "Toca cada bloque",
  readout: `Mensurando · la presión arterial que se quiere medir · ${P_DIA} mmHg`,
  keys: [
    { mark: "lit", label: "El bloque que se explica" },
    { mark: "red", label: "Franja normal 80–120 mmHg y el registro de la onda" },
  ],
  caption:
    "Webster §1.1: todo instrumento médico lleva el mensurando a un sensor, acondiciona la señal y la presenta. A su alrededor: alimentación, calibración, control y retroalimentación, almacenamiento y transmisión. Pulso de 72 lpm entre 80 y 120 mmHg.",
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Lámina del sistema generalizado: las flechas recorren los bloques" aria-valuemin="0" aria-valuemax="8" aria-valuenow="0">${svg}</div>`,
});

// Tema: la paleta de Webster Lingo sobre el tema claro del kit
const THEME = `
.iso[data-theme="light"]{
  --anatomy-page:#F4EDE1;--anatomy-card:#F8F2E7;--anatomy-text:#4E0D14;--anatomy-strong:#4E0D14;--anatomy-muted:#7E2F20;
  --anatomy-paper:#F8F2E7;--anatomy-face:#FCF8F1;--anatomy-top:#FCF8F1;
  --anatomy-shade-0:#E3D4BC;--anatomy-shade-1:#EADDC8;--anatomy-shade-2:#F0E6D5;--anatomy-shade-3:#F5EEE2;
  --anatomy-lit-top:#FBEFE6;--anatomy-lit-shade:#F1DCD0;
  --anatomy-hi:#4E0D14;--anatomy-mid:#9A7462;--anatomy-lo:#C3A98A;--anatomy-faint:#E0D0B8;--anatomy-lit:#C63324;
  --anatomy-halo:#7E2F20;--anatomy-halo-opacity:.22;--anatomy-dot:#4E0D14;
  --anatomy-red:#C63324;--anatomy-green:#395B7A;--anatomy-blue:#395B7A;
  --anatomy-mono:"EB Garamond",Georgia,serif;
}
html{color-scheme:light!important;background:transparent}
body{font-family:"EB Garamond",Georgia,serif;font-size:15px;background:transparent!important}
.iso-page{width:min(680px,100% - 16px)!important;margin:8px auto!important}
.iso-plate{box-shadow:inset 0 0 0 1px #4E0D14,inset 0 0 0 6px #F8F2E7,inset 0 0 0 7px #C8A97E}
.iso-plate-corner{font-family:"Cinzel",serif;font-weight:700;font-size:10px;letter-spacing:.16em}
.iso-plate-corner[data-corner="readout"]{font-family:"EB Garamond",serif;font-weight:600;font-size:12.5px;letter-spacing:0;white-space:normal;max-width:62%;text-align:right;line-height:1.25}
.iso-legend{color:#4E0D14;font-size:14px}
.iso-caption{font-style:italic}
.iso-stage{outline:none;cursor:pointer}
.iso-stage:focus-visible{outline:2px solid #C63324;outline-offset:4px}
.blk[data-on] .iso-wire .iso-line{stroke:var(--anatomy-lit);stroke-width:1px}
.blk[data-on] .iso-wire-end{stroke:var(--anatomy-lit)}
@media (max-width:560px){
  .iso-plate{padding-bottom:84px;overflow:hidden}
  .iso-stage .iso-svg{width:118%;max-width:none;margin-left:-9%}
  .iso-plate-corner[data-corner="hint"]{bottom:0}
  .iso-plate-corner[data-corner="readout"]{max-width:100%;left:0;bottom:20px;text-align:left}
}
`;

mkdirSync(OUT, { recursive: true });
const html = k.pageHtml({ title: "Lámina 1 · Sistema generalizado", theme: "light", body, script: kitScript() + live })
  .replace('<html lang="en">', '<html lang="es">')
  .replace("</style>", THEME + "</style>")
  .replace("</head>", '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700&family=EB+Garamond:ital,wght@0,400;0,600;1,400&display=swap" rel="stylesheet"></head>');
writeFileSync(join(OUT, "sistema-generalizado.html"), html);
console.log("escrito assets/laminas/sistema-generalizado.html", Math.round(html.length / 1024), "KB");
