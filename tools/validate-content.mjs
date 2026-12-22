// Revisa content/ según content/SCHEMA.md.
//
//   node tools/validate-content.mjs
//
// Errores (salida con código 1): ids repetidos o mal anidados, campos
// obligatorios vacíos, respuestas que no apuntan a nada, láminas que no existen.
// También revisa los apuntes (notes) de cada unidad, si los hay.
// Avisos: lecciones sin ejercicios mostrables y conceptos con un solo ejercicio
// (el repaso no tiene variantes para ellos).

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = join(ROOT, "content");
const SUPPORTED = ["multiple_choice", "true_false", "fill_blank", "match_pairs"];
const LATER = ["numeric", "order_steps", "label_diagram"];
const COMMON = ["id", "type", "concept", "explain", "source"];

const errors = [];
const warnings = [];
const seen = new Set();
const concepts = new Map();
const types = {};

function readJSON(file) {
  try {
    return JSON.parse(readFileSync(join(CONTENT, file), "utf8"));
  } catch (error) {
    errors.push(`${file}: no se puede leer (${error.message})`);
    return null;
  }
}

function unique(id, where) {
  if (seen.has(id)) errors.push(`${where}: id repetido "${id}"`);
  seen.add(id);
}

function checkExercise(e, lessonId) {
  const where = e.id || `${lessonId} (ejercicio sin id)`;
  for (const field of COMMON) {
    if (!e[field] || String(e[field]).trim() === "") errors.push(`${where}: falta "${field}"`);
  }
  if (e.id) {
    unique(e.id, where);
    if (!e.id.startsWith(`${lessonId}-`)) errors.push(`${where}: el id no empieza por "${lessonId}-"`);
  }
  types[e.type] = (types[e.type] || 0) + 1;
  if (e.concept) concepts.set(e.concept, (concepts.get(e.concept) || 0) + 1);

  switch (e.type) {
    case "multiple_choice":
      if (!Array.isArray(e.options) || e.options.length < 2) errors.push(`${where}: "options" necesita al menos 2`);
      else {
        if (!Number.isInteger(e.answer) || e.answer < 0 || e.answer >= e.options.length)
          errors.push(`${where}: "answer" no es un índice de "options"`);
        if (new Set(e.options).size !== e.options.length) errors.push(`${where}: opciones repetidas`);
      }
      break;
    case "true_false":
      if (!e.statement) errors.push(`${where}: falta "statement"`);
      if (typeof e.answer !== "boolean") errors.push(`${where}: "answer" debe ser true o false`);
      break;
    case "fill_blank": {
      const blanks = (String(e.prompt || "").match(/___/g) || []).length;
      if (blanks !== 1) errors.push(`${where}: "prompt" lleva ${blanks} "___" (debe ser 1)`);
      if (!Array.isArray(e.answers) || e.answers.length === 0) errors.push(`${where}: "answers" vacío`);
      break;
    }
    case "match_pairs":
      if (!Array.isArray(e.pairs) || e.pairs.length < 3 || e.pairs.length > 5)
        errors.push(`${where}: "pairs" debe tener de 3 a 5`);
      else {
        const left = new Set(e.pairs.map((p) => p[0]));
        const right = new Set(e.pairs.map((p) => p[1]));
        if (left.size !== e.pairs.length || right.size !== e.pairs.length)
          errors.push(`${where}: términos o definiciones repetidos`);
      }
      break;
    default:
      if (!LATER.includes(e.type)) errors.push(`${where}: tipo desconocido "${e.type}"`);
  }
  return SUPPORTED.includes(e.type) && !e.todo;
}

const BLOCKS = { p: ["text"], list: ["items"], key: ["term", "text"], tip: ["text"], formula: ["tex"] };

function checkNotes(notes, file, lessons) {
  const where = `${file} (apuntes)`;
  if (!Array.isArray(notes.sections) || notes.sections.length === 0) {
    errors.push(`${where}: "sections" vacío`);
    return;
  }
  const lessonIds = new Set(lessons.map((l) => l.id));
  if (notes.map) {
    const branches = notes.map.branches;
    if (!Array.isArray(branches) || branches.length === 0) errors.push(`${where}: el mapa no tiene "branches"`);
    else
      branches.forEach((b, i) => {
        const at = `${where}, rama ${i + 1} del mapa`;
        if (!b.label) errors.push(`${at}: falta "label"`);
        if (!Array.isArray(b.items) || b.items.length === 0) errors.push(`${at}: "items" vacío`);
        if (b.lesson && !lessonIds.has(b.lesson)) errors.push(`${at}: la lección "${b.lesson}" no existe`);
      });
  }
  notes.sections.forEach((section, i) => {
    const at = `${where}, sección ${i + 1}`;
    if (!section.title) errors.push(`${at}: falta "title"`);
    if (section.lesson && !lessonIds.has(section.lesson)) errors.push(`${at}: la lección "${section.lesson}" no existe`);
    for (const block of section.blocks || []) {
      const needed = BLOCKS[block.type];
      if (!needed) errors.push(`${at}: tipo de bloque desconocido "${block.type}"`);
      else for (const f of needed) if (!block[f] || block[f].length === 0) errors.push(`${at}: bloque ${block.type} sin "${f}"`);
    }
  });
}

const course = readJSON("course.json");
let lessons = 0;
let exercises = 0;

for (const unit of course?.units || []) {
  unique(unit.id, "course.json");
  const data = readJSON(unit.file);
  if (!data) continue;
  if (data.id !== unit.id) errors.push(`${unit.file}: id "${data.id}" no coincide con course.json ("${unit.id}")`);

  if (data.notes) checkNotes(data.notes, unit.file, data.lessons || []);

  for (const lesson of data.lessons || []) {
    lessons += 1;
    unique(lesson.id, unit.file);
    if (!lesson.id.startsWith(`${unit.id}-`)) errors.push(`${lesson.id}: no empieza por "${unit.id}-"`);
    if (lesson.plate && !existsSync(join(ROOT, lesson.plate.src)))
      errors.push(`${lesson.id}: la lámina "${lesson.plate.src}" no existe`);

    let shown = 0;
    for (const e of lesson.exercises || []) {
      exercises += 1;
      if (checkExercise(e, lesson.id)) shown += 1;
    }
    if (shown === 0) warnings.push(`${lesson.id}: ningún ejercicio se puede mostrar todavía`);
  }
}

const lone = [...concepts.values()].filter((n) => n === 1).length;
if (lone > 0) warnings.push(`${lone} de ${concepts.size} conceptos tienen un solo ejercicio (sin variantes para el repaso)`);

console.log(`${course?.units?.length || 0} unidades · ${lessons} lecciones · ${exercises} ejercicios`);
console.log(Object.entries(types).map(([t, n]) => `  ${t}: ${n}`).join("\n"));
for (const w of warnings) console.log(`aviso: ${w}`);
for (const e of errors) console.log(`error: ${e}`);
console.log(errors.length ? `\n${errors.length} errores.` : "\nSin errores.");
process.exit(errors.length ? 1 : 0);
