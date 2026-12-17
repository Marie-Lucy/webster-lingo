// Webster Lingo — un renderizador por tipo de ejercicio.
//
// Cada renderizador recibe (exercise, container, { onReady }) y devuelve { check }.
//   - onReady(true|false) avisa si ya hay una respuesta para poder pulsar "Comprobar".
//   - check() bloquea el ejercicio, marca lo correcto y lo incorrecto, y devuelve
//     true si la respuesta es correcta. El motor de lecciones (app.js) usa ese
//     resultado como onAnswer(correcto).

/* ---------- Utilidades ---------- */

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Fisher–Yates: copia barajada.
function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Sin mayúsculas, sin tildes y sin espacios sobrantes: "  Generádor " → "generador".
function normalizeAnswer(text) {
  return String(text)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Botón de opción reutilizable.
function optionButton(text) {
  const button = make("button", "option", text);
  button.type = "button";
  return button;
}

// Selección única entre varios botones; devuelve una función para leer la elegida.
function singleChoice(buttons, onReady) {
  let selected = null;
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => {
      buttons.forEach((b) => b.classList.remove("is-selected"));
      button.classList.add("is-selected");
      selected = index;
      onReady(true);
    });
  });
  return () => selected;
}

/* ---------- Renderizadores ---------- */

const RENDERERS = {
  multiple_choice(exercise, container, { onReady }) {
    container.append(make("p", "prompt", exercise.prompt));

    // Se barajan las opciones cada vez; "order" guarda el índice original de cada botón.
    const order = shuffle(exercise.options.map((_, i) => i));
    const list = make("div", "options");
    const buttons = order.map((original) => optionButton(exercise.options[original]));
    list.append(...buttons);
    container.append(list);
    const getSelected = singleChoice(buttons, onReady);

    return {
      check() {
        const chosen = order[getSelected()];
        buttons.forEach((button, i) => {
          button.disabled = true;
          if (order[i] === exercise.answer) button.classList.add("is-correct");
          else if (order[i] === chosen) button.classList.add("is-wrong");
        });
        return chosen === exercise.answer;
      },
    };
  },

  true_false(exercise, container, { onReady }) {
    container.append(make("p", "prompt-kicker", "¿Verdadero o falso?"));
    container.append(make("p", "prompt", exercise.statement));

    const values = [true, false];
    const list = make("div", "options options--row");
    const buttons = values.map((value) => optionButton(value ? "Verdadero" : "Falso"));
    list.append(...buttons);
    container.append(list);
    const getSelected = singleChoice(buttons, onReady);

    return {
      check() {
        const chosen = values[getSelected()];
        buttons.forEach((button, i) => {
          button.disabled = true;
          if (values[i] === exercise.answer) button.classList.add("is-correct");
          else if (values[i] === chosen) button.classList.add("is-wrong");
        });
        return chosen === exercise.answer;
      },
    };
  },

  fill_blank(exercise, container, { onReady }) {
    const [before, after = ""] = exercise.prompt.split("___");
    const prompt = make("p", "prompt");
    const input = make("input", "blank");
    input.type = "text";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("aria-label", "Respuesta");
    input.addEventListener("input", () => onReady(input.value.trim() !== ""));
    prompt.append(before, input, after);
    container.append(prompt);
    setTimeout(() => input.focus(), 0);

    return {
      check() {
        const given = normalizeAnswer(input.value);
        const ok = exercise.answers.some((answer) => normalizeAnswer(answer) === given);
        input.disabled = true;
        input.classList.add(ok ? "is-correct" : "is-wrong");
        return ok;
      },
    };
  },

  match_pairs(exercise, container, { onReady }) {
    container.append(make("p", "prompt", exercise.prompt));

    // Cada columna se baraja por separado. Un par se forma tocando un término
    // y luego una definición; tocar un elemento emparejado deshace el par.
    const n = exercise.pairs.length;
    const leftOrder = shuffle([...Array(n).keys()]);
    const rightOrder = shuffle([...Array(n).keys()]);
    const grid = make("div", "match");
    const leftCol = make("div", "match-col");
    const rightCol = make("div", "match-col");
    const leftButtons = leftOrder.map((i) => optionButton(exercise.pairs[i][0]));
    const rightButtons = rightOrder.map((i) => optionButton(exercise.pairs[i][1]));
    leftCol.append(...leftButtons);
    rightCol.append(...rightButtons);
    grid.append(leftCol, rightCol);
    container.append(grid);

    const links = new Map(); // posición izquierda → posición derecha
    let pendingLeft = null;

    function refresh() {
      leftButtons.forEach((b, i) => {
        b.classList.toggle("is-selected", i === pendingLeft);
        b.classList.toggle("is-paired", links.has(i));
        b.dataset.pair = links.has(i) ? [...links.keys()].indexOf(i) + 1 : "";
      });
      rightButtons.forEach((b, j) => {
        const owner = [...links.entries()].find(([, r]) => r === j);
        b.classList.toggle("is-paired", Boolean(owner));
        b.dataset.pair = owner ? [...links.keys()].indexOf(owner[0]) + 1 : "";
      });
      onReady(links.size === n);
    }

    leftButtons.forEach((button, i) => {
      button.addEventListener("click", () => {
        if (links.has(i)) links.delete(i);
        pendingLeft = pendingLeft === i ? null : i;
        refresh();
      });
    });
    rightButtons.forEach((button, j) => {
      button.addEventListener("click", () => {
        const owner = [...links.entries()].find(([, r]) => r === j);
        if (owner) links.delete(owner[0]);
        else if (pendingLeft !== null) {
          links.set(pendingLeft, j);
          pendingLeft = null;
        }
        refresh();
      });
    });

    return {
      check() {
        let ok = true;
        links.forEach((j, i) => {
          const right = leftOrder[i] === rightOrder[j];
          ok = ok && right;
          leftButtons[i].classList.add(right ? "is-correct" : "is-wrong");
          rightButtons[j].classList.add(right ? "is-correct" : "is-wrong");
        });
        [...leftButtons, ...rightButtons].forEach((b) => (b.disabled = true));
        return ok;
      },
    };
  },
};

/* ---------- Interfaz pública ---------- */

// Un ejercicio se muestra si su tipo ya está programado y no tiene "todo".
function isSupported(exercise) {
  return Object.hasOwn(RENDERERS, exercise.type) && !exercise.todo;
}

function renderExercise(exercise, container, options) {
  return RENDERERS[exercise.type](exercise, container, options);
}

// Texto de la respuesta correcta para el panel de error (null si no aplica).
function answerText(exercise) {
  switch (exercise.type) {
    case "multiple_choice":
      return exercise.options[exercise.answer];
    case "true_false":
      return exercise.answer ? "Verdadero" : "Falso";
    case "fill_blank":
      return exercise.answers[0];
    case "match_pairs":
      return exercise.pairs.map(([a, b]) => `${a} → ${b}`).join("\n");
    default:
      return null;
  }
}
