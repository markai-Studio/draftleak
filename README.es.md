# draftleak

**Evita que publiques restos del borrador.** Un solo archivo, sin dependencias, y nada sale de tu computador.

[English](README.md)

![draftleak encuentra seis restos en un texto](demo.gif)

Le pides un texto a un chatbot, lo pegas y lo publicas. Y ahí queda, a la vista de todos: *«¡Claro! Aquí tienes el texto para Instagram:»*. O `[Tu nombre]`. O la nota para el diseñador: *«Foto: ninguna»*.

Lo hicimos después de que tres notas de esas se colaran en nuestros propios textos para redes en seis días. Una ya estaba programada.

## Pruébalo

**En el móvil o sin instalar nada:** pega tu texto en [markai-studio.github.io/draftleak](https://markai-studio.github.io/draftleak/). Funciona en tu navegador y no se envía nada.

Necesitas [Node.js](https://nodejs.org) 18 o posterior.

```bash
npx github:markai-Studio/draftleak texto.txt
```

O revisa lo que acabas de copiar, antes de pegarlo:

```bash
pbpaste | npx github:markai-Studio/draftleak       # macOS
xclip -o -sel clip | npx github:markai-Studio/draftleak   # Linux
```

¿Sin npm? Descarga [`draftleak.mjs`](draftleak.mjs) y ejecuta `node draftleak.mjs texto.txt`. Ese archivo es toda la herramienta.

## Qué encuentra

| | Ejemplo |
|---|---|
| Respuestas del chatbot | `Aquí tienes una versión más corta:` · `¿Quieres que lo adapte a otro tono?` |
| Rastros de IA | `:contentReference[oaicite:0]` · `【4†source】` · `utm_source=chatgpt.com` |
| Huecos sin rellenar | `[Tu nombre]` · `{nombre}` · `{{ciudad}}` · `*\|FNAME\|*` · `Lorem ipsum` · `$XX` |
| Pendientes | `TODO: revisar el precio` · `FIXME` · `TKTK` |
| Notas internas | `Foto: ninguna` · `Caption (CO):` · `Gancho:` · `Nota interna:` |
| Formato a la vista | `**negrita**`, `## Título` o `<br>` donde se verían como símbolos |

Funciona en **español, inglés e italiano**, y sabe que «TODO INCLUIDO» no es una tarea pendiente.

Deja en paz `Foto: Ana Ruiz`, `[1]`, `[sic]`, los `#hashtags` y `Aquí te dejo la receta:`. `TBD` y `Espero que te sirva` salen como aviso y no bloquean.

## Ponlo antes del botón de publicar

Si encuentra algo, termina con código `1`. Así puede frenar un script, un CI o un agente de IA:

```bash
node draftleak.mjs texto.txt && ./publicar.sh texto.txt
```

A un agente le basta una línea en sus instrucciones: *«Antes de publicar cualquier texto, pásalo por `node draftleak.mjs`. Si termina con 1, corrige el texto y vuelve a pasarlo».*

Desde JavaScript:

```js
import { check } from './draftleak.mjs';
check('Hola [Tu nombre]'); // [{ line: 1, column: 6, kind: 'empty placeholder', … }]
```

Los archivos `.md` y `.mdx` se leen como Markdown: no mira el formato, el código ni la cabecera. Opciones: `--markdown`, `--allow <regex>` para ignorar las líneas que coincidan, y `--json`.

## Qué no hace

- No opina del estilo ni adivina si el texto lo escribió una IA. Para eso hay herramientas como [Vale](https://github.com/vale-cli/vale) o [slopless](https://github.com/berelevant-ai/slopless).
- No corrige nada. Te muestra la línea.
- Usa patrones fijos, no IA. Las frases que no conoce se le pasan, así que lee tu texto igual. Si se le escapa una, abre un issue con la línea.

## Pruebas

```bash
node --test
```

MIT © Markai Studio
