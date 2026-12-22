# Webster Lingo

Lecciones cortas, estilo app de idiomas, sobre *Medical Instrumentation: Application and Design* (Webster y Nimunkar, 5.ª ed., Wiley, 2020). Web estática: HTML, CSS y JavaScript, sin frameworks ni servidor.

## Cómo abrirla

Los `fetch` a los JSON fallan si abres `index.html` con doble clic. Usa un servidor local:

```
npx serve
```

o la extensión Live Server de VS Code.

## Estructura

```
index.html      una sola página; tres vistas: #map-view, #lesson-view, #review-view
styles.css      estilos y paleta
app.js          navegación, mapa, progreso, repaso
exercises.js    un renderizador por tipo de ejercicio
content/        course.json y un unit-XX.json por capítulo
tools/          validador de contenido y kit de láminas
```

## Validar el contenido

Antes de subir un capítulo nuevo:

```
node tools/validate-content.mjs
```

Revisa ids únicos, campos obligatorios y el formato de cada tipo de ejercicio. Sale con código 1 si encuentra errores.

El contenido vive solo en `content/`. Agregar un capítulo = un `unit-XX.json` nuevo y una línea en `course.json`, sin tocar el código.

## Estética

Estilo neomedieval editorial. Roles de color (en `styles.css`):

| Color | Hex | Rol |
|---|---|---|
| Crema pergamino | `#F4EDE1` | Fondo |
| Borgoña profundo | `#4E0D14` | Texto, botones primarios |
| Terracota tostado | `#7E2F20` | Tarjetas, sombra de botones |
| Rojo bermellón | `#C63324` | Error, capitulares |
| Azul polvo | `#9EB8C9` | Fondo de acierto (solo relleno) |
| Azul pizarra | `#395B7A` | Acierto, nodo disponible |
| Dorado arena | `#C8A97E` | Filetes y ornamento (nunca texto) |
| Negro carbón | `#161312` | Repaso, claroscuro |

Fuentes: UnifrakturCook para los títulos góticos (la primera letra es una capitular en imagen), Cinzel para encabezados y EB Garamond para el texto.
