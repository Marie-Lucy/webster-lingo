// Webster Lingo — navegación, mapa, progreso y repaso.

const VIEWS = ["map-view", "lesson-view", "review-view"];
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
    };
  } catch {
    return { completed: [], mistakes: {} };
  }
}

function saveProgress(progress) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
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
      return { ...unit, lessons: data.lessons || [] };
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
  view.replaceChildren();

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
    view.append(review);
  }

  let step = 0; // el zigzag sigue de una unidad a la siguiente
  course.units.forEach((unit, unitIndex) => {
    const section = el("section", "unit");
    section.style.setProperty("--unit-color", unit.color || "var(--borgona)");

    const header = el("header", "unit-header");
    header.append(el("p", "unit-kicker", `Unidad ${roman(unitIndex + 1)}`));
    const title = el("h2", "unit-title title-gothic", unit.title);
    const count = unit.lessons.length;
    header.append(title, el("p", "unit-meta", `${count} ${count === 1 ? "lección" : "lecciones"} · repaso al final`));
    decorateTitle(title);
    section.append(header);

    const path = el("ol", "path");
    unit.lessons.forEach((lesson, lessonIndex) => {
      const status = lessonStatus(lesson.id, completed);
      path.append(
        makeNode({
          number: roman(lessonIndex + 1),
          label: lesson.title,
          status,
          offset: ZIGZAG[step++ % ZIGZAG.length],
          onOpen: () => openLesson(lesson.id),
        })
      );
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
    view.append(section);
  });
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

// Sesión en curso: { title, exercises, credit, index, correct, lessonId, review, viewId, retry }
// credit[i] es el error original al que cuenta la respuesta al ejercicio i
// (en el repaso puede ser otro ejercicio del mismo concepto).
let session = null;

function openLesson(lessonId) {
  const found = findLesson(lessonId);
  if (!found) return;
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
  session = { title, exercises, credit, index: 0, correct: 0, lessonId, review, viewId, retry };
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
      recordAnswer(exercise.id, correct);
      if (creditId && creditId !== exercise.id) recordAnswer(creditId, correct);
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
  summary.append(cenefa(session.review ? "nocturna" : "caduceo"), card);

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

// Enter pulsa el botón principal (Comprobar / Continuar) si está activo.
document.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || !session) return;
  const action = document.querySelector(`#${session.viewId} .button--primary`);
  if (action && !action.disabled && document.activeElement !== action) {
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
