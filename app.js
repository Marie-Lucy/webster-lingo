// Webster Lingo — navegación, mapa, progreso y repaso.
// Fase 0: solo el cambio de vistas.

const VIEWS = ["map-view", "lesson-view", "review-view"];

// Muestra una vista y oculta las demás.
function showView(id) {
  for (const viewId of VIEWS) {
    document.getElementById(viewId).hidden = viewId !== id;
  }
}

showView("map-view");
