// Webster Lingo — navegación, mapa, progreso y repaso.
// Fase 0: solo el cambio de vistas.

const VIEWS = ["map-view", "lesson-view", "review-view"];

// Muestra una vista y oculta las demás.
function showView(id) {
  for (const viewId of VIEWS) {
    document.getElementById(viewId).hidden = viewId !== id;
  }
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

document.querySelectorAll("[data-capitular]").forEach(decorateTitle);
showView("map-view");
