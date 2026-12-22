// Webster Lingo — navegación, mapa, progreso y repaso.

const VIEWS = ["map-view", "lesson-view", "review-view", "notes-view"];
const STORAGE_KEY = "websterLingo";
const ZIGZAG = [0, 1, 0, -1]; // desplazamiento horizontal de los nodos, en pasos

// Curso cargado: { title, units: [{ id, title, color, lessons: [...] }] }
let course = null;

/* ---------- Vistas ---------- */

// Muestra una vista y oculta las demás.
function showView(id) {
  for (const viewId of VIEWS) {
    document.getElementById(viewId).hidden = viewId !== id;
  }
  document.body.dataset.view = id;
  window.scrollTo(0, 0);
}

// Cambia la primera letra de un título por su capitular ornamentada
// (assets/capitulares/A.png … Z.png). Las tildes se ignoran: "Ó" usa O.png.
function decorateTitle(el) {
  const text = el.textContent.trim();
  const letter = text.charAt(0).normalize("NFD").charAt(0).toUpperCase();
  if (!/^[A-Z]$/.test(letter)) return;

  const img = document.createElement("img");
  img.className = "capitular";
  img.src = `assets/capitulares/${letter}.png`;
  img.alt = "";
  el.setAttribute("aria-label", text);
  el.textContent = text.slice(1);
  el.prepend(img);
}

// Crea un elemento con clase y texto opcionales.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/* ---------- Progreso (localStorage) ---------- */

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    return {
      completed: Array.isArray(saved.completed) ? saved.completed : [],
      mistakes: saved.mistakes && typeof saved.mistakes === "object" ? saved.mistakes : {},
      notesRead: Array.isArray(saved.notesRead) ? saved.notesRead : [],
    };
  } catch {
    return { completed: [], mistakes: {}, notesRead: [] };
  }
}

// Si el navegador no deja guardar (modo privado, espacio lleno), la lección sigue igual.
function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    /* sin almacenamiento: el progreso de esta visita no se guarda */
  }
}

/* ---------- Contenido ---------- */

async function fetchJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`No se pudo cargar ${path} (${response.status})`);
  return response.json();
}

// Carga course.json y cada unit-XX.json, en el orden de course.json.
async function loadCourse() {
  const meta = await fetchJSON("content/course.json");
  const units = await Promise.all(
    meta.units.map(async (unit) => {
      const data = await fetchJSON(`content/${unit.file}`);
      return { ...unit, lessons: data.lessons || [], notes: data.notes || null };
    })
  );
  return { title: meta.title, units };
}

// Todas las lecciones en orden global: u1-l1, u1-l2 … u2-l1.
function lessonOrder() {
  return course.units.flatMap((unit) => unit.lessons.map((lesson) => lesson.id));
}

// "completed", "available" o "locked".
function lessonStatus(lessonId, completed) {
  if (completed.includes(lessonId)) return "completed";
  const order = lessonOrder();
  const index = order.indexOf(lessonId);
  if (index === 0 || completed.includes(order[index - 1])) return "available";
  return "locked";
}

function findLesson(lessonId) {
  for (const unit of course.units) {
    const lesson = unit.lessons.find((l) => l.id === lessonId);
    if (lesson) return { unit, lesson };
  }
  return null;
}

/* ---------- Mapa ---------- */

const STATUS_LABEL = {
  completed: "completada",
  available: "disponible",
  locked: "bloqueada",
};

function renderMap() {
  const view = document.getElementById("map-view");
  const { completed } = loadProgress();
  const layout = el("div", "map-layout");
  const pathColumn = el("div", "map-path");
  layout.append(renderIndex(completed), renderCodex(completed), pathColumn);
  view.replaceChildren(layout);

  // Botón "Repasar (N)": solo aparece si hay errores pendientes.
  const pending = pendingMistakes().length;
  if (pending > 0) {
    const review = el("button", "review-button");
    review.type = "button";
    const icon = el("img", "review-icon");
    icon.src = "assets/dragon.png";
    icon.alt = "";
    const text = el("span", "review-text");
    text.append(
      el("span", "review-label", `Repasar (${pending})`),
      el("span", "review-hint", pending === 1 ? "1 error pendiente" : `${pending} errores pendientes`)
    );
    review.append(icon, text);
    review.addEventListener("click", openMistakeReview);
    pathColumn.append(review);
  }

  let step = 0; // el zigzag sigue de una unidad a la siguiente
  course.units.forEach((unit, unitIndex) => {
    const section = el("section", "unit");
    section.id = `unidad-${unit.id}`;
    section.style.setProperty("--unit-color", unit.color || "var(--borgona)");

    const header = el("header", "unit-header");
    header.append(el("p", "unit-kicker", `Unidad ${roman(unitIndex + 1)}`));
    const title = el("h2", "unit-title title-gothic", unit.title);
    const count = unit.lessons.length;
    header.append(title, el("p", "unit-meta", `${count} ${count === 1 ? "lección" : "lecciones"} · repaso al final`));
    if (unit.notes) {
      const notesButton = el("button", "notes-button", "Apuntes");
      notesButton.type = "button";
      notesButton.setAttribute("aria-label", `Leer los apuntes de ${unit.title}`);
      notesButton.addEventListener("click", () => openNotes(unit.id));
      header.append(notesButton);
    }
    decorateTitle(title);
    section.append(header);

    const path = el("ol", "path");
    let beasts = 0; // criaturas ya puestas en esta unidad (máx. 2)
    unit.lessons.forEach((lesson, lessonIndex) => {
      const status = lessonStatus(lesson.id, completed);
      const offset = ZIGZAG[step++ % ZIGZAG.length];
      const row = makeNode({
        number: roman(lessonIndex + 1),
        label: lesson.title,
        status,
        offset,
        onOpen: () => openLesson(lesson.id),
      });
      // Una criatura en el hueco que deja el zigzag; la segunda solo en pantalla ancha.
      if (offset !== 0 && beasts < 2) {
        row.append(marginalia(unitIndex + beasts, offset > 0 ? "left" : "right", beasts > 0));
        beasts += 1;
      }
      path.append(row);
    });

    // Nodo de repaso de unidad: se abre cuando todas sus lecciones están completadas.
    const unitDone = unit.lessons.length > 0 && unit.lessons.every((l) => completed.includes(l.id));
    path.append(
      makeNode({
        number: "✦",
        label: "Repaso de unidad",
        status: unitDone ? "available" : "locked",
        offset: ZIGZAG[step++ % ZIGZAG.length],
        review: true,
        onOpen: () => openUnitReview(unit.id),
      })
    );

    section.append(path, cenefa(UNIT_CENEFAS[unitIndex % UNIT_CENEFAS.length]));
    pathColumn.append(section);
  });
  revealMarginalia(view);
}

/* ---------- Bestiario: criaturas en los márgenes del camino ---------- */
// Cada imagen mira hacia un lado; si queda del lado contrario se refleja,
// para que la criatura mire siempre hacia el camino.
const BESTIARY = [
  { name: "unicornio", faces: "right" },
  { name: "leon", faces: "left" },
];

function marginalia(index, side, wideOnly) {
  const beast = BESTIARY[index % BESTIARY.length];
  const faceRight = side === "left"; // a la izquierda del camino, mira a la derecha
  const img = el("img", `marginalia marginalia--${side} marginalia--${beast.name}`);
  img.src = `assets/bestiario/${beast.name}.webp`;
  img.alt = "";
  img.loading = "lazy";
  img.setAttribute("aria-hidden", "true");
  if ((beast.faces === "right") !== faceRight) img.classList.add("is-mirrored");
  if (wideOnly) img.classList.add("marginalia--wide");
  img.style.setProperty("--delay", `${(index % 5) * -1.3}s`);
  img.addEventListener("click", () => {
    img.classList.remove("is-hopping");
    void img.offsetWidth; // reinicia la animación
    img.classList.add("is-hopping");
  });
  return img;
}

// Las criaturas "se dibujan" cuando entran en pantalla.
function revealMarginalia(root) {
  const beasts = root.querySelectorAll(".marginalia");
  if (!("IntersectionObserver" in window) || REDUCED_MOTION.matches) {
    beasts.forEach((b) => b.classList.add("is-drawn"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-drawn");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -10% 0px" }
  );
  beasts.forEach((b) => observer.observe(b));
}

/* ---------- Índice de unidades (columna izquierda en pantalla ancha) ---------- */

function renderIndex(completed) {
  const order = lessonOrder();
  const nextId = order.find((id) => lessonStatus(id, completed) === "available");

  const nav = el("nav", "index");
  nav.setAttribute("aria-label", "Índice de unidades");
  const guard = el("img", "index-guard");
  guard.src = "assets/bestiario/leon.webp";
  guard.alt = "";
  guard.setAttribute("aria-hidden", "true");
  const card = el("div", "index-card");
  card.append(el("p", "codex-kicker", "Índice"));
  nav.append(guard, card);

  const list = el("ol", "index-list");
  course.units.forEach((unit, i) => {
    const done = unit.lessons.filter((l) => completed.includes(l.id)).length;
    const total = unit.lessons.length;
    const state =
      total > 0 && done === total ? "done" : unit.lessons.some((l) => l.id === nextId) ? "current" : "todo";
    const link = el("a", `index-link index-link--${state}`);
    link.href = `#unidad-${unit.id}`;
    link.title = unit.title;
    if (state === "current") link.setAttribute("aria-current", "step");
    link.append(
      el("span", "index-num", roman(i + 1)),
      el("span", "index-title", unit.title),
      el("span", "index-count", state === "done" ? "✓" : `${done}/${total}`)
    );
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const target = document.getElementById(`unidad-${unit.id}`);
      target.scrollIntoView({ behavior: REDUCED_MOTION.matches ? "auto" : "smooth", block: "start" });
    });
    const item = el("li");
    item.append(link);
    list.append(item);
  });
  card.append(list);
  return nav;
}

/* ---------- Códice: el libro que se abre y el progreso ---------- */

const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)");
let codexOpened = false; // el libro se abre con animación solo la primera vez

// Un libro de varios fotogramas apilados (assets/codice/<set>-1..3.webp).
// play(dir) avanza (1) o retrocede (-1) fotograma a fotograma.
function flipBook(set, className, label) {
  const book = el("div", `book ${className}`);
  book.dataset.frame = "1";
  for (let i = 1; i <= 3; i++) {
    const img = el("img", "book-frame");
    img.src = `assets/codice/${set}-${i}.webp`;
    img.alt = i === 1 ? label : "";
    img.dataset.n = String(i);
    book.append(img);
  }
  let timer = null;
  book.show = (n) => {
    book.dataset.frame = String(n);
  };
  book.play = (dir = 1, done) => {
    clearTimeout(timer);
    const target = dir > 0 ? 3 : 1;
    if (REDUCED_MOTION.matches) {
      book.show(target);
      if (done) done();
      return;
    }
    const tick = () => {
      const now = Number(book.dataset.frame);
      if (now === target) {
        if (done) done();
        return;
      }
      book.show(now + dir);
      book.classList.remove("is-thump");
      void book.offsetWidth;
      book.classList.add("is-thump");
      timer = setTimeout(tick, 420);
    };
    timer = setTimeout(tick, 260);
  };
  return book;
}

function renderCodex(completed) {
  const order = lessonOrder();
  const done = order.filter((id) => completed.includes(id)).length;
  const unitsDone = course.units.filter(
    (u) => u.lessons.length > 0 && u.lessons.every((l) => completed.includes(l.id))
  ).length;
  const pending = pendingMistakes().length;
  const nextId = order.find((id) => lessonStatus(id, completed) === "available");
  const next = nextId ? findLesson(nextId) : null;

  const aside = el("aside", "codex");
  aside.setAttribute("aria-label", "Tu progreso");

  const bookButton = el("button", "codex-book");
  bookButton.type = "button";
  bookButton.setAttribute("aria-label", "Abrir o cerrar el códice");
  const book = flipBook("portada", "book--portada", "Códice de Webster");
  bookButton.append(book);
  bookButton.addEventListener("click", () => {
    book.play(book.dataset.frame === "3" ? -1 : 1);
  });
  if (codexOpened) book.show(3);
  else {
    codexOpened = true;
    book.play(1);
  }

  const text = el("div", "codex-text");
  text.append(el("p", "codex-kicker", "Tu códice"));
  const count = el("p", "codex-count");
  count.append(el("strong", "", String(done)), ` de ${order.length} lecciones`);
  const bar = el("div", "codex-bar");
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-label", "Lecciones completadas");
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", String(order.length));
  bar.setAttribute("aria-valuenow", String(done));
  const fill = el("div", "codex-bar-fill");
  fill.style.width = `${order.length ? (done / order.length) * 100 : 0}%`;
  bar.append(fill);

  const stats = el("dl", "codex-stats");
  const stat = (term, value) => {
    const row = el("div", "codex-stat");
    row.append(el("dt", "", term), el("dd", "", value));
    stats.append(row);
  };
  stat("Unidades", `${unitsDone} de ${course.units.length}`);
  stat("Por repasar", pending === 0 ? "ninguno" : String(pending));
  text.append(count, bar, stats);

  const nextBox = el("div", "codex-next");
  if (next) {
    nextBox.append(
      el("p", "codex-next-kicker", done === 0 ? "Primera lección" : "Siguiente lección"),
      el("p", "codex-next-title", next.lesson.title)
    );
    const go = el("button", "button button--primary codex-go", done === 0 ? "Empezar" : "Continuar");
    go.type = "button";
    go.addEventListener("click", () => openLesson(nextId));
    nextBox.append(go);
  } else {
    nextBox.append(el("p", "codex-next-title", "Has completado todo el códice."));
  }

  aside.append(bookButton, text, nextBox);
  return aside;
}

// Cenefas de la carpeta del proyecto: un módulo (assets/cenefas/*-tile.webp)
// que se repite en horizontal sin corte, de borde a borde de la pantalla.
const UNIT_CENEFAS = ["botica", "balanza"];

function cenefa(name) {
  const strip = el("div", `cenefa cenefa--${name}`);
  strip.setAttribute("aria-hidden", "true");
  return strip;
}

const ROMAN = [["X", 10], ["IX", 9], ["V", 5], ["IV", 4], ["I", 1]];
function roman(n) {
  let out = "";
  for (const [glyph, value] of ROMAN) {
    while (n >= value) {
      out += glyph;
      n -= value;
    }
  }
  return out;
}

function makeNode({ number, label, status, offset, review = false, onOpen }) {
  const item = el("li", "node-row");
  item.style.setProperty("--offset", offset);

  const button = el("button", `node node--${status}${review ? " node--review" : ""}`);
  button.append(el("span", "node-mark", number));
  button.type = "button";
  button.setAttribute("aria-label", `${label}: ${STATUS_LABEL[status]}`);
  if (status === "locked") {
    button.disabled = true;
  } else {
    button.addEventListener("click", onOpen);
  }

  item.append(button, el("span", "node-label", label));
  return item;
}

/* ---------- Errores (repetición espaciada simple) ---------- */

const MASTERED_STREAK = 3; // aciertos seguidos para dar un error por dominado

// Fallo: misses + 1, streak = 0. Acierto de algo pendiente: streak + 1; con 3, se borra.
function recordAnswer(exerciseId, correct) {
  const progress = loadProgress();
  const entry = progress.mistakes[exerciseId];
  if (!correct) {
    progress.mistakes[exerciseId] = {
      misses: (entry ? entry.misses : 0) + 1,
      streak: 0,
      lastSeen: Date.now(),
    };
  } else if (entry) {
    entry.streak += 1;
    entry.lastSeen = Date.now();
    if (entry.streak >= MASTERED_STREAK) delete progress.mistakes[exerciseId];
  }
  saveProgress(progress);
}

/* ---------- Motor de lecciones ---------- */

const PASS_RATE = 0.8; // 80 % de aciertos para completar una lección
const UNIT_REVIEW_SIZE = 10;

// Sesión en curso: { title, exercises, credit, credited, index, correct, lessonId, review, viewId, retry }
// credit[i] es el error original al que cuenta la respuesta al ejercicio i
// (en el repaso puede ser otro ejercicio del mismo concepto).
// credited guarda los ids ya anotados en esta sesión: cada error suma como
// mucho un acierto por sesión, así los 3 aciertos caen en sesiones distintas.
let session = null;

function openLesson(lessonId) {
  const found = findLesson(lessonId);
  if (!found) return;
  // Antes de la primera lección de una unidad, sus apuntes (solo la primera vez).
  const { unit } = found;
  if (unit.notes && unit.lessons[0].id === lessonId && !loadProgress().notesRead.includes(unit.id)) {
    openNotes(unit.id, () => openLesson(lessonId));
    return;
  }
  startSession({
    title: found.lesson.title,
    exercises: found.lesson.exercises.filter(isSupported),
    lessonId,
    plate: found.lesson.plate,
    retry: () => openLesson(lessonId),
  });
}

function openUnitReview(unitId) {
  const unit = course.units.find((u) => u.id === unitId);
  const pool = unit.lessons.flatMap((l) => l.exercises).filter(isSupported);
  startSession({
    title: `Repaso: ${unit.title}`,
    exercises: shuffle(pool).slice(0, UNIT_REVIEW_SIZE),
    retry: () => openUnitReview(unitId),
  });
}

function startSession({ title, exercises, credit = [], lessonId = null, review = false, plate = null, retry }) {
  if (exercises.length === 0) return;
  const viewId = review ? "review-view" : "lesson-view";
  session = { title, exercises, credit, credited: new Set(), index: 0, correct: 0, lessonId, review, viewId, retry };
  showView(viewId);
  if (plate) renderPlate(plate);
  else renderStep();
}

/* ---------- Lámina: figura interactiva antes de los ejercicios ---------- */
// La lámina es una página propia (assets/laminas/*.html) dentro de un iframe;
// su alto se ajusta al contenido (mismo origen).
function renderPlate(plate) {
  const view = document.getElementById(session.viewId);
  const top = el("div", "lesson-top");
  const close = el("button", "icon-button", "✕");
  close.type = "button";
  close.setAttribute("aria-label", "Salir de la lección");
  close.addEventListener("click", backToMap);
  top.append(close, el("p", "plate-kicker", "Lámina · antes de practicar"));

  const title = el("h2", "title-gothic plate-title", plate.title);
  const frame = el("iframe", "plate-frame");
  frame.src = plate.src;
  frame.title = `Lámina: ${plate.title}`;
  frame.loading = "eager";
  const fit = () => {
    try {
      const doc = frame.contentDocument;
      if (doc && doc.body) frame.style.height = `${doc.documentElement.scrollHeight}px`;
    } catch {
      /* otro origen: se queda con el alto por defecto */
    }
  };
  frame.addEventListener("load", () => {
    fit();
    const doc = frame.contentDocument;
    if (doc && "ResizeObserver" in window) new ResizeObserver(fit).observe(doc.body);
  });

  const start = el("button", "button button--primary", "Empezar ejercicios");
  start.type = "button";
  start.addEventListener("click", renderStep);
  view.replaceChildren(top, title, el("p", "plate-note", plate.note || ""), frame, start);
  decorateTitle(title);
}

/* ---------- Apuntes del capítulo ---------- */
// Un resumen propio del capítulo (unit.notes), con una sección por lección.
// Bloques: p, list, key (término + definición), tip ("Ojo"), formula.

// Texto con **negrita** y *cursiva*, sin innerHTML.
function richText(tag, className, text) {
  const node = el(tag, className);
  for (const part of String(text).split(/(\*\*[^*]+\*\*|\*[^*]+\*)/)) {
    if (!part) continue;
    if (part.startsWith("**")) node.append(el("strong", "", part.slice(2, -2)));
    else if (part.startsWith("*")) node.append(el("em", "", part.slice(1, -1)));
    else node.append(part);
  }
  return node;
}

function notesBlock(block) {
  switch (block.type) {
    case "list": {
      const list = el("ul", "notes-list");
      for (const item of block.items) list.append(richText("li", "", item));
      return list;
    }
    case "key": {
      const box = el("div", "notes-key");
      box.append(richText("p", "notes-key-term", block.term), richText("p", "notes-key-text", block.text));
      return box;
    }
    case "tip": {
      const box = el("aside", "notes-tip");
      box.append(el("p", "notes-tip-label", "Ojo"), richText("p", "notes-tip-text", block.text));
      return box;
    }
    case "formula": {
      const box = el("figure", "notes-formula");
      box.append(el("p", "notes-formula-tex", block.tex));
      if (block.note) box.append(richText("figcaption", "notes-formula-note", block.note));
      return box;
    }
    default:
      return richText("p", "notes-p", block.text);
  }
}

// then: qué hacer al terminar (abrir la lección); sin él, vuelve al mapa.
function openNotes(unitId, then = null) {
  const unitIndex = course.units.findIndex((u) => u.id === unitId);
  const unit = course.units[unitIndex];
  if (!unit || !unit.notes) return;
  const progress = loadProgress();
  if (!progress.notesRead.includes(unitId)) {
    progress.notesRead.push(unitId);
    saveProgress(progress);
  }

  session = null;
  showView("notes-view");
  const view = document.getElementById("notes-view");
  const notes = unit.notes;

  const top = el("div", "lesson-top");
  const close = el("button", "icon-button", "✕");
  close.type = "button";
  close.setAttribute("aria-label", "Cerrar los apuntes");
  close.addEventListener("click", backToMap);
  top.append(close, el("p", "plate-kicker", `Apuntes · Unidad ${roman(unitIndex + 1)}`));

  const folio = el("article", "notes");
  const head = el("header", "notes-head");
  const title = el("h2", "title-gothic notes-title", notes.title || unit.title);
  head.append(title);
  if (notes.intro) head.append(richText("p", "notes-intro", notes.intro));
  folio.append(head);

  notes.sections.forEach((section, i) => {
    const part = el("section", "notes-section");
    const h = el("h3", "notes-section-title");
    h.append(el("span", "notes-section-num", roman(i + 1)), section.title);
    part.append(h);
    if (section.source) part.append(el("p", "notes-source", `Webster ${section.source}`));
    for (const block of section.blocks) part.append(notesBlock(block));
    const lesson = section.lesson && unit.lessons.findIndex((l) => l.id === section.lesson);
    if (lesson >= 0) part.append(el("p", "notes-practice", `Se practica en la lección ${roman(lesson + 1)}`));
    folio.append(part);
  });

  if (notes.takeaways && notes.takeaways.length) {
    const box = el("section", "notes-takeaways");
    box.append(el("p", "notes-takeaways-title", "Para recordar"));
    const list = el("ol", "notes-takeaways-list");
    for (const item of notes.takeaways) list.append(richText("li", "", item));
    box.append(list);
    folio.append(box);
  }

  if (notes.map && notes.map.branches && notes.map.branches.length) {
    folio.append(mindMap(notes.map, unit));
  }

  const go = el("button", "button button--primary", then ? "Empezar la lección" : "Volver al mapa");
  go.type = "button";
  go.addEventListener("click", then || backToMap);

  view.replaceChildren(top, cenefa("caduceo"), folio, go);
  decorateTitle(title);
}

/* ---------- Mapa del capítulo: repaso visual ---------- */
// Medallón central y una rama por lección. Las conexiones se dibujan en un SVG
// encima, midiendo dónde quedó cada tarjeta, así sirven igual en pantalla ancha
// (ramas a ambos lados) que en el móvil (ramas colgando de un tronco).

const SVG_NS = "http://www.w3.org/2000/svg";
const BRANCH_COLORS = ["var(--borgona)", "var(--pizarra)", "var(--terracota)", "var(--bermellon)"];

function mindMap(map, unit) {
  const box = el("section", "mindmap-box");
  box.append(
    el("p", "mindmap-title", "Mapa del capítulo"),
    el("p", "mindmap-hint", "Toca una rama para repasarla sola.")
  );

  const stage = el("div", "mindmap");
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "mindmap-lines");
  svg.setAttribute("aria-hidden", "true");

  const center = el("div", "mindmap-center");
  center.append(el("span", "mindmap-center-star", "✦"), el("span", "mindmap-center-text", map.center || unit.title));
  stage.append(svg, center);
  // En pantalla ancha el medallón ocupa la columna central de arriba abajo.
  // Con un número impar de ramas, la última va centrada debajo del medallón.
  center.style.setProperty("--rows", Math.max(1, Math.floor(map.branches.length / 2)));
  const odd = map.branches.length % 2 === 1 && map.branches.length > 1;

  const branches = map.branches.map((branch, i) => {
    const card = el("button", "mindmap-branch");
    card.type = "button";
    card.setAttribute("aria-pressed", "false");
    card.style.setProperty("--branch", BRANCH_COLORS[i % BRANCH_COLORS.length]);
    card.style.setProperty("--i", i);
    // En pantalla ancha: pares a la izquierda, impares a la derecha.
    const last = odd && i === map.branches.length - 1;
    card.classList.add(last ? "mindmap-branch--bottom" : i % 2 === 0 ? "mindmap-branch--left" : "mindmap-branch--right");
    const head = el("span", "mindmap-branch-head");
    head.append(el("span", "mindmap-branch-num", roman(i + 1)), el("span", "mindmap-branch-label", branch.label));
    const list = el("span", "mindmap-items");
    for (const item of branch.items || []) list.append(richText("span", "mindmap-item", item));
    card.append(head, list);
    stage.append(card);
    return card;
  });

  // Rama enfocada: las demás se atenúan.
  branches.forEach((card, i) => {
    card.addEventListener("click", () => {
      const on = card.getAttribute("aria-pressed") !== "true";
      branches.forEach((c) => c.setAttribute("aria-pressed", "false"));
      card.setAttribute("aria-pressed", String(on));
      stage.classList.toggle("has-focus", on);
      svg.querySelectorAll("path").forEach((path, j) => path.classList.toggle("is-focus", on && j === i));
    });
  });

  // Curvas del medallón a cada rama, recalculadas si cambia el tamaño.
  const draw = () => {
    const base = stage.getBoundingClientRect();
    if (base.width === 0) return;
    const c = center.getBoundingClientRect();
    const cx = c.left + c.width / 2 - base.left;
    const cy = c.top + c.height / 2 - base.top;
    svg.setAttribute("viewBox", `0 0 ${base.width} ${base.height}`);
    const wide = getComputedStyle(stage).gridTemplateColumns.trim().split(/\s+/).length > 1;
    const focused = branches.findIndex((b) => b.getAttribute("aria-pressed") === "true");
    svg.replaceChildren(
      ...branches.map((card, i) => {
        const r = card.getBoundingClientRect();
        const top = r.top - base.top;
        const left = r.left - base.left;
        const right = left + r.width;
        const midY = top + Math.min(r.height / 2, 26);
        const cBottom = c.bottom - base.top;
        let d;
        if (!wide) {
          // Móvil: del medallón al tronco de la izquierda, y de ahí a cada tarjeta.
          const trunk = 10;
          const y0 = cBottom + 12;
          d = `M ${cx} ${cBottom} Q ${cx} ${y0}, ${cx - 12} ${y0} L ${trunk + 10} ${y0} Q ${trunk} ${y0}, ${trunk} ${y0 + 10} L ${trunk} ${midY - 8} Q ${trunk} ${midY}, ${trunk + 8} ${midY} L ${left} ${midY}`;
        } else if (right <= c.left - base.left || left >= c.right - base.left) {
          // Al lado: curva desde el borde del medallón.
          const toLeft = right < cx;
          const sx = toLeft ? c.left - base.left : c.right - base.left;
          const ex = toLeft ? right : left;
          const mx = (sx + ex) / 2;
          d = `M ${sx} ${cy} C ${mx} ${cy}, ${mx} ${midY}, ${ex} ${midY}`;
        } else {
          // Debajo: baja recto hasta el centro de la tarjeta.
          const tx = left + r.width / 2;
          d = `M ${cx} ${cBottom} C ${cx} ${(cBottom + top) / 2}, ${tx} ${(cBottom + top) / 2}, ${tx} ${top}`;
        }
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", d);
        path.setAttribute("pathLength", "1");
        path.style.setProperty("--branch", BRANCH_COLORS[i % BRANCH_COLORS.length]);
        path.style.setProperty("--i", i);
        if (i === focused) path.classList.add("is-focus");
        return path;
      })
    );
  };
  if ("ResizeObserver" in window) new ResizeObserver(draw).observe(stage);
  requestAnimationFrame(draw);

  // La tinta se dibuja cuando el mapa entra en pantalla.
  if ("IntersectionObserver" in window && !REDUCED_MOTION.matches) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        stage.classList.add("is-drawn");
        io.disconnect();
      }
    }, { threshold: 0.2 });
    io.observe(stage);
  } else {
    stage.classList.add("is-drawn");
  }

  box.append(stage);
  return box;
}

/* ---------- Repaso de errores ---------- */

const REVIEW_SIZE = 10;

// Errores que siguen existiendo en el contenido, ordenados: más misses primero;
// en empate, el visto hace más tiempo.
function pendingMistakes() {
  const { mistakes } = loadProgress();
  return Object.entries(mistakes)
    .filter(([id]) => findExercise(id))
    .sort(([, a], [, b]) => b.misses - a.misses || a.lastSeen - b.lastSeen);
}

function findExercise(exerciseId) {
  for (const unit of course.units) {
    for (const lesson of unit.lessons) {
      const exercise = lesson.exercises.find((e) => e.id === exerciseId);
      if (exercise && isSupported(exercise)) return exercise;
    }
  }
  return null;
}

// El error y los demás ejercicios de su mismo concepto, con el original primero.
function variantsOf(exercise) {
  const siblings = course.units
    .flatMap((u) => u.lessons.flatMap((l) => l.exercises))
    .filter((e) => e.concept === exercise.concept && e.id !== exercise.id && isSupported(e));
  return [exercise, ...siblings];
}

// Hasta 10 errores. Cada uno se presenta con una variante distinta cada vez
// que se responde (misses + streak cambia), para practicar la idea y no
// memorizar la respuesta. No se repite un ejercicio dentro de la sesión.
function openMistakeReview() {
  const picked = pendingMistakes().slice(0, REVIEW_SIZE);
  const exercises = [];
  const credit = [];
  const used = new Set();
  for (const [id, entry] of picked) {
    const variants = variantsOf(findExercise(id));
    const start = (entry.misses + entry.streak) % variants.length;
    const rotated = [...variants.slice(start), ...variants.slice(0, start)];
    const chosen = rotated.find((v) => !used.has(v.id));
    if (!chosen) continue;
    used.add(chosen.id);
    exercises.push(chosen);
    credit.push(id);
  }
  startSession({
    title: "Repaso de errores",
    exercises,
    credit,
    review: true,
    retry: openMistakeReview,
  });
}

// Conceptos con errores pendientes, para saber qué releer.
function pendingConcepts() {
  const groups = new Map();
  for (const [id] of pendingMistakes()) {
    const exercise = findExercise(id);
    const group = groups.get(exercise.concept) || { concept: exercise.concept, sources: new Set(), count: 0 };
    group.count += 1;
    if (exercise.source) group.sources.add(exercise.source);
    groups.set(exercise.concept, group);
  }
  return [...groups.values()];
}

// "exactitud-vs-precision" → "Exactitud vs precision"
function conceptLabel(concept) {
  const text = concept.replace(/-/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function backToMap() {
  session = null;
  renderMap();
  showView("map-view");
}

function renderStep() {
  const view = document.getElementById(session.viewId);
  const exercise = session.exercises[session.index];
  const creditId = session.credit[session.index];
  const total = session.exercises.length;

  // Arriba: salir y barra de progreso.
  const top = el("div", "lesson-top");
  const close = el("button", "icon-button", "✕");
  close.type = "button";
  close.setAttribute("aria-label", session.review ? "Salir del repaso" : "Salir de la lección");
  close.addEventListener("click", backToMap);
  const bar = el("div", "progress");
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", String(total));
  bar.setAttribute("aria-valuenow", String(session.index));
  const fill = el("div", "progress-fill");
  fill.style.width = `${(session.index / total) * 100}%`;
  bar.append(fill);
  top.append(close, bar);

  // Centro: el ejercicio.
  const body = el("div", "exercise");

  // Abajo: panel de resultado y botón principal.
  const footer = el("div", "lesson-footer");
  const panel = el("div", "feedback");
  panel.hidden = true;
  panel.setAttribute("aria-live", "polite");
  const action = el("button", "button button--primary", "Comprobar");
  action.type = "button";
  action.disabled = true;
  footer.append(panel, action);

  view.replaceChildren(top, body, footer);

  const renderer = renderExercise(exercise, body, {
    onReady: (ready) => {
      action.disabled = !ready;
    },
  });

  let checked = false;
  action.addEventListener("click", () => {
    if (!checked) {
      checked = true;
      const correct = renderer.check();
      if (correct) session.correct += 1;
      for (const id of new Set([exercise.id, creditId || exercise.id])) {
        if (session.credited.has(id)) continue;
        session.credited.add(id);
        recordAnswer(id, correct);
      }
      body.classList.add(correct ? "anim-correct" : "anim-wrong");
      showFeedback(panel, exercise, correct);
      fill.style.width = `${((session.index + 1) / total) * 100}%`;
      action.textContent = "Continuar";
      action.disabled = false;
      action.focus({ preventScroll: true });
      action.scrollIntoView({ behavior: "smooth", block: "end" });
    } else {
      session.index += 1;
      if (session.index < total) renderStep();
      else finishSession();
    }
  });
}

function showFeedback(panel, exercise, correct) {
  panel.className = `feedback ${correct ? "feedback--correct" : "feedback--wrong"}`;
  panel.replaceChildren(el("p", "feedback-title", correct ? "¡Correcto!" : "No es correcto"));
  if (!correct) {
    const answer = answerText(exercise);
    if (answer) {
      panel.append(el("p", "feedback-answer", answer));
    }
  }
  panel.append(el("p", "feedback-explain", exercise.explain));
  if (!correct && exercise.source) {
    panel.append(el("p", "feedback-source", `Relee Webster ${exercise.source}`));
  }
  panel.hidden = false;
}

function finishSession() {
  const view = document.getElementById(session.viewId);
  const total = session.exercises.length;
  const rate = session.correct / total;
  const passed = rate >= PASS_RATE;

  if (session.lessonId && passed) {
    const progress = loadProgress();
    if (!progress.completed.includes(session.lessonId)) {
      progress.completed.push(session.lessonId);
      saveProgress(progress);
    }
  }

  const title = el("h2", "title-gothic summary-title", session.title);
  const score = el("p", "summary-score", `${session.correct} / ${total}`);
  const percent = el("p", "summary-percent", `${Math.round(rate * 100)} % de aciertos`);
  let message;
  if (session.review) message = "Cada error se borra tras 3 aciertos seguidos, en distintas sesiones.";
  else if (!session.lessonId) message = "Repaso terminado.";
  else if (passed) message = "Lección completada. La siguiente ya está disponible.";
  else message = `Necesitas ${Math.round(PASS_RATE * 100)} % para completarla. Tus errores quedaron guardados para el repaso.`;

  const back = el("button", "button button--primary", "Volver al mapa");
  back.type = "button";
  back.addEventListener("click", backToMap);
  const summary = el("div", "summary");
  const card = el("div", "summary-card");
  card.append(
    el("p", "summary-kicker", session.review ? "Ronda terminada" : passed ? "Lección superada" : "Resultado"),
    title, score, percent, el("p", "summary-message", message)
  );
  summary.append(cenefa(session.review ? "nocturna" : "caduceo"));
  if (session.lessonId && passed) {
    // Premio: el libro se abre hasta la amapola.
    const reward = flipBook("premio", "book--premio", "");
    reward.setAttribute("aria-hidden", "true");
    summary.append(reward);
    reward.play(1);
  }
  summary.append(card);

  if (session.review) {
    // Qué releer: conceptos que siguen con errores, agrupados.
    const concepts = pendingConcepts();
    const box = el("div", "pending");
    if (concepts.length === 0) {
      box.append(el("p", "pending-title", "No quedan errores pendientes."));
    } else {
      box.append(el("p", "pending-title", "Conceptos para releer"));
      const list = el("ul", "pending-list");
      for (const group of concepts) {
        const item = el("li", "pending-item");
        item.append(
          el("span", "pending-concept", conceptLabel(group.concept)),
          el("span", "pending-source", `Webster ${[...group.sources].join(", ")}`)
        );
        list.append(item);
      }
      box.append(list);
    }
    summary.append(box);
  }

  summary.append(back);
  if (!session.review || pendingMistakes().length > 0) {
    const label = session.review ? "Otra ronda" : passed ? "Repetir" : "Intentar de nuevo";
    const retryButton = el("button", "button button--secondary", label);
    retryButton.type = "button";
    retryButton.addEventListener("click", session.retry);
    summary.append(retryButton);
  }
  view.replaceChildren(summary);
  decorateTitle(title);
  back.focus();
}

// Enter pulsa el botón principal (Comprobar / Continuar) si está activo, pero
// solo desde el cuadro de respuesta o sin nada enfocado: si el foco está en otro
// botón (una opción, la ✕), Enter pulsa ese botón, como es lo normal.
document.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || !session) return;
  const focused = document.activeElement;
  const fromInput = focused && focused.tagName === "INPUT";
  const fromNothing = !focused || focused === document.body;
  if (!fromInput && !fromNothing) return;
  const action = document.querySelector(`#${session.viewId} .button--primary`);
  if (action && !action.disabled) {
    event.preventDefault();
    action.click();
  }
});

/* ---------- Inicio ---------- */

async function start() {
  document.querySelectorAll("[data-capitular]").forEach(decorateTitle);
  showView("map-view");
  try {
    course = await loadCourse();
    renderMap();
  } catch (error) {
    const view = document.getElementById("map-view");
    view.replaceChildren(
      el("p", "error", "No se pudo cargar el curso."),
      el("p", "placeholder", "Abre la app con un servidor local (npx serve), no con doble clic."),
      el("p", "placeholder", error.message)
    );
  }
}

start();
