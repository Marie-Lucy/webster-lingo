# Esquema del contenido

## course.json

```json
{
  "title": "Webster Lingo",
  "units": [
    { "id": "u1", "file": "unit-01.json", "title": "Conceptos básicos", "color": "#4E0D14" }
  ]
}
```

`color` es el color del encabezado de la unidad. Usa uno de la paleta (borgoña, terracota, pizarra, bermellón) para que el texto blanco encima se lea bien.

## unit-XX.json

```json
{
  "id": "u1",
  "lessons": [
    { "id": "u1-l1", "title": "…", "source": "§1.1–1.3", "exercises": [ … ] }
  ]
}
```

## Campos comunes a todos los ejercicios

| Campo | Obligatorio | Qué es |
|---|---|---|
| `id` | sí | Único y **estable**: `u1-l3-e1`. Si lo cambias, se pierde el progreso guardado. |
| `type` | sí | Uno de los tipos de abajo. |
| `concept` | sí | Etiqueta corta en kebab-case. Agrupa ejercicios sobre la misma idea (2–3 por concepto importante). |
| `explain` | sí | Una o dos frases que se muestran tras responder. Nunca vacío. |
| `source` | sí | Sección del libro que hay que releer si fallas: `§1.10`, `§1.8, ej. 1.1`. Las lecciones también llevan su rango (`§1.10–1.11`). |
| `todo` | no | Nota de lo que falta revisar. La app salta los ejercicios que lo tengan. |

## Tipos de la versión 1

### multiple_choice
```json
{ "type": "multiple_choice", "prompt": "…", "options": ["A", "B", "C", "D"], "answer": 0 }
```
`answer` es el índice de la opción correcta **tal como está escrita en el JSON**. La app baraja las opciones al mostrarlas y lleva la cuenta sola.

### true_false
```json
{ "type": "true_false", "statement": "…", "answer": false }
```

### fill_blank
```json
{ "type": "fill_blank", "prompt": "La FDA clasifica los dispositivos en ___ clases.", "answers": ["tres", "3"] }
```
`prompt` lleva exactamente un `___`. `answers` es la lista de respuestas válidas; se comparan sin mayúsculas, tildes ni espacios sobrantes.

### match_pairs
```json
{ "type": "match_pairs", "prompt": "Une cada término con su definición.",
  "pairs": [["Término", "Definición"], ["…", "…"]] }
```
De 3 a 5 pares. Las dos columnas se barajan por separado.

## Tipos para después (el JSON ya puede incluirlos; la app los salta hasta que existan)

```json
{ "type": "numeric", "prompt": "…", "answer": 0.5, "tolerance": 0.01, "unit": "mV/°C" }
{ "type": "order_steps", "prompt": "…", "steps": ["primero", "segundo", "tercero"] }
{ "type": "label_diagram", "prompt": "…", "image": "assets/…", "regions": [ … ], "answer": "…" }
```

## Orden dentro de una lección

1. 2–3 de reconocimiento (`match_pairs`, `true_false`).
2. Aplicación (`multiple_choice` de caso, `fill_blank`; luego `numeric`, `order_steps`).
3. El último mezcla con la lección anterior.


## Lámina (opcional, por lección)

Una lección puede abrir con una figura interactiva antes de los ejercicios:

```json
"plate": {
  "src": "assets/laminas/sistema-generalizado.html",
  "title": "Sistema generalizado",
  "note": "Texto breve que invita a explorar la figura."
}
```

Las láminas se generan con el kit isométrico de `tools/anatomy/`
(`node tools/anatomy/fig-1-1.mjs`) y son páginas HTML autónomas.


## Apuntes (opcional, por unidad)

Un resumen del capítulo, escrito con palabras propias (no se copia el libro).
Se muestra la primera vez que se abre la lección I de la unidad y siempre desde
el botón «Apuntes» de la tarjeta de unidad. Va en `unit-XX.json`, junto a `id`:

```json
"notes": {
  "title": "Conceptos básicos",
  "intro": "Una o dos frases que sitúan el capítulo.",
  "sections": [
    {
      "title": "El esqueleto de todo instrumento",
      "source": "§1.1–1.3",
      "lesson": "u1-l1",
      "blocks": [
        { "type": "p", "text": "Párrafo. Admite **negrita** y *cursiva*." },
        { "type": "list", "items": ["…", "…"] },
        { "type": "key", "term": "Término", "text": "Definición corta." },
        { "type": "tip", "text": "La confusión típica (recuadro «Ojo»)." },
        { "type": "formula", "tex": "y = Gd·xd / (1 + Hf·Gd)", "note": "Qué significa." }
      ]
    }
  ],
  "takeaways": ["Ideas para recordar, una por línea."]
}
```

### Mapa del capítulo (opcional, dentro de `notes`)

Repaso visual al final de los apuntes: un medallón central y una rama por
lección, con 3–4 ideas muy cortas cada una.

```json
"map": {
  "center": "Conceptos básicos",
  "branches": [
    { "label": "Sistema y modos", "lesson": "u1-l1",
      "items": ["Mensurando → sensor → acondicionamiento → salida", "…"] }
  ]
}
```

Una sección por lección, en el mismo orden; `lesson` enlaza la sección con su
lección («Se practica en la lección II»).
