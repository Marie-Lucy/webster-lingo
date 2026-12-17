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

  let step = 0; // el zigzag sigue de una unidad a la siguiente
  course.units.forEach((unit, unitIndex) => {
    const section = el("section", "unit");
    section.style.setProperty("--unit-color", unit.color || "var(--borgona)");

    const header = el("header", "unit-header");
    header.append(el("p", "unit-kicker", `Unidad ${unitIndex + 1}`));
    const title = el("h2", "unit-title title-gothic", unit.title);
    header.append(title);
    decorateTitle(title);
    section.append(header);

    const path = el("ol", "path");
    unit.lessons.forEach((lesson, lessonIndex) => {
      const status = lessonStatus(lesson.id, completed);
      path.append(
        makeNode({
          number: String(lessonIndex + 1),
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

    section.append(path);
    view.append(section);
  });
}

function makeNode({ number, label, status, offset, review = false, onOpen }) {
  const item = el("li", "node-row");
  item.style.setProperty("--offset", offset);

  const button = el("button", `node node--${status}${review ? " node--review" : ""}`, number);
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

// Sesión en curso: { title, exercises, index, correct, lessonId, retry }
let session = null;

function openLesson(lessonId) {
  const found = findLesson(lessonId);
  if (!found) return;
  startSession({
    title: found.lesson.title,
    exercises: found.lesson.exercises.filter(isSupported),
    lessonId,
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

function startSession({ title, exercises, lessonId = null, retry }) {
  if (exercises.length === 0) return;
  session = { title, exercises, index: 0, correct: 0, lessonId, retry };
  showView("lesson-view");
  renderStep();
}

function backToMap() {
  session = null;
  renderMap();
  showView("map-view");
}

function renderStep() {
  const view = document.getElementById("lesson-view");
  const exercise = session.exercises[session.index];
  const total = session.exercises.length;

  // Arriba: salir y barra de progreso.
  const top = el("div", "lesson-top");
  const close = el("button", "icon-button", "✕");
  close.type = "button";
  close.setAttribute("aria-label", "Salir de la lección");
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
  const view = document.getElementById("lesson-view");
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
  if (!session.lessonId) message = "Repaso terminado.";
  else if (passed) message = "Lección completada. La siguiente ya está disponible.";
  else message = `Necesitas ${Math.round(PASS_RATE * 100)} % para completarla. Tus errores quedaron guardados para el repaso.`;

  const back = el("button", "button button--primary", "Volver al mapa");
  back.type = "button";
  back.addEventListener("click", backToMap);
  const retryButton = el("button", "button button--secondary", passed ? "Repetir" : "Intentar de nuevo");
  retryButton.type = "button";
  retryButton.addEventListener("click", session.retry);

  const summary = el("div", "summary");
  summary.append(title, score, percent, el("p", "summary-message", message), back, retryButton);
  view.replaceChildren(summary);
  decorateTitle(title);
  back.focus();
}

// Enter pulsa el botón principal (Comprobar / Continuar) si está activo.
document.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || document.getElementById("lesson-view").hidden) return;
  const action = document.querySelector("#lesson-view .button--primary");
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
