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

/* ---------- Lección (la Fase 3 la completa) ---------- */

function openLesson(lessonId) {
  const found = findLesson(lessonId);
  if (!found) return;
  const view = document.getElementById("lesson-view");
  const title = el("h2", "title-gothic", found.lesson.title);
  view.replaceChildren(
    title,
    el("p", "placeholder", `${found.lesson.exercises.length} ejercicios · Webster ${found.lesson.source || ""}`),
    el("p", "placeholder", "El motor de lecciones llega en la Fase 3."),
    backButton()
  );
  decorateTitle(title);
  showView("lesson-view");
}

function openUnitReview(unitId) {
  const view = document.getElementById("lesson-view");
  view.replaceChildren(
    el("p", "placeholder", "El repaso de unidad (10 ejercicios al azar) llega con el motor de lecciones."),
    backButton()
  );
  showView("lesson-view");
}

function backButton() {
  const button = el("button", "button button--secondary", "Volver al mapa");
  button.type = "button";
  button.addEventListener("click", () => {
    renderMap();
    showView("map-view");
  });
  return button;
}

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
