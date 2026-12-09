# Videos de repaso por tema (ALBA)

Decisión del 18/11: cada tema del taller termina con un paso «Repaso: <tema>», un video corto (≈1 min) con animación de marca al inicio y al final. Horizontal 1920×1080, 30 fps. Remotion 4, independiente del monorepo (no está en `pnpm-workspace.yaml`; knip ignora `videos/**`).

## Guiones

Un JSON por tema en `temas/<componente>/<tema>.json`: metadatos (`tema`, `componente`, `area`, `titulo`, `siguiente`) y `escenas`. Cada escena tiene `texto` (subtítulos) y `voz` (lo que se lee, números en letras), con las mismas frases, y un `tipo`:

| Tipo        | Para qué                                  | Datos                                              |
| ----------- | ----------------------------------------- | -------------------------------------------------- |
| `portada`   | Entrada de marca con el título del tema   | —                                                  |
| `linea`     | Fechas o momentos en orden                | `items[]`: `etiqueta`, `titulo`, `texto`           |
| `pasos`     | Una secuencia (de la célula al organismo) | `items[]`: `titulo`, `texto?`                      |
| `ciclo`     | Algo que se repite (ciclo del agua)       | `items[]`: `titulo`, `texto?`                      |
| `conceptos` | Ideas sueltas, una tarjeta por idea       | `items[]`: `titulo`, `texto`                       |
| `comparar`  | Dos cosas lado a lado                     | `columnas[2]`: `titulo`, `puntos[]` (`texto`)      |
| `imagen`    | Una ilustración del contenido (20/11)     | `imagenes[]`: `src`, `focos[]` (`x`, `y`, `zoom?`) |
| `cierre`    | «¡Tema repasado!», siguiente paso y logo  | —                                                  |

Cada ítem, columna o punto aparece cuando la voz dice su `palabra` (en minúsculas, como se escribe en `voz`; `vez` elige la ocurrencia, desde 0). Sin `palabra`, se reparten a lo largo de la voz. Los tipos coinciden con los de `:::escena` en las lecciones, salvo `mapa`, que el video no tiene.

## Voces con ElevenLabs

La llave va solo en el entorno de la terminal; nunca en el repo ni en el chat.

```bash
cd videos/repasos
npm install
export ELEVENLABS_API_KEY=…
npm run voces                      # todos los temas
node tools/elevenlabs.mjs la-celula   # uno solo
node tools/timings.mjs
```

`tools/elevenlabs.mjs` usa `eleven_multilingual_v2` con `with-timestamps`: con la hora de cada letra, subtítulos y animaciones quedan sincronizados con la voz. Voz: `JcWDFG8DiES2OzGhZJUJ` (elegida el 19/11); `--voz=<id>` prueba otra. Lo ya generado no se vuelve a pedir; `--force` lo regenera.

La escena `imagen` usa las ilustraciones del contenido (`packages/scripts/seed/contenido/imagenes/<componente>/<id>.webp`): `npm run imagenes` las copia a `public/imagenes/` (no se versionan ahí; `studio` y `render` lo hacen solos). Se usa donde la voz describe lo que muestra la imagen, con un foco por cada parte que nombra.

`tools/timings.mjs` deja `src/timings/<tema>--<voz>.json` (una composición `Repaso-<tema>-<voz>` por cada uno) y `out/repaso-<tema>-<voz>.vtt` con los subtítulos.

## Render

```bash
npx remotion studio src/index.ts
npx remotion render src/index.ts Repaso-la-celula-JcWDFG8DiES2OzGhZJUJ out/repaso-la-celula.mp4 --crf=20
```

El volumen de la música es `MUSICA` en `src/Video.tsx` (0.04 desde el 20/11). Para cambiarlo sin volver a renderizar la imagen: `--codec=aac` saca solo el audio y `ffmpeg -i video.mp4 -i audio.aac -map 0:v -map 1:a -c copy` lo reemplaza.

## Borrador sin conexión (Kokoro)

`kokoro-multi-lang-v1_0.tar.bz2` (releases `tts-models` de k2-fsa/sherpa-onnx) en `tools/`, `pip install sherpa-onnx==1.12.40 soundfile`, `python3 tools/kokoro.py la-celula borrador-dora 28` (29 = voz masculina) y `npm run tiempos`. Sin alineación, los tiempos se reparten por longitud del texto.

## En la plataforma

El MP4 va a Vimeo con su VTT (los recursos de video piden subtítulos revisados) y se registra como recurso. `VIMEO_TOKEN=… npm run vimeo [tema …]` sube los que falten (oculto en vimeo.com, embebible solo en albafuturoeducativo.com) y anota el id de cada tema en `vimeo.json`. En el taller, después de las actividades del tema, va un tema nuevo «Repaso: <tema>» con `::video{asset="<id>"}`. Se completa al ver el 90 % del video o leer la transcripción (`packages/domain/src/lesson-completion.ts:45`).

## Videos de YouTube (8/12)

Explicaciones para quien todavía no es estudiante (matrícula, pago, cómo se estudia, preguntas frecuentes), con más movimiento que los repasos. Mismo proyecto, misma voz y misma marca; los repasos no cambian.

- **Guiones**: `youtube/guiones/<serie>/<id>.json`. `tema` es la carpeta de voces (`public/voz/<tema>/`): `matricula` y `pago` usan las voces de `temas/proceso`, porque dicen lo mismo. Cada escena tiene `capitulo` (el capítulo de YouTube y la etiqueta de arriba) y `fases`: lo que se ve mientras suena, cada una desde su `palabra`. `en: "h"` o `"v"` deja una escena solo en el horizontal o solo en el Short. `titulo`, `descripcion`, `etiquetas` y `miniatura` son para YouTube; `short` es el título del Short y `pagina` la página del sitio a la que enlaza la descripción.
- **Fases** (`src/yt/scenes.tsx`): `gancho` (frases grandes que entran palabra por palabra, con `destacar`), `chat` (la conversación con el asesor en un celular), `pasos` (un camino que se dibuja), `lista` (tarjetas que se marcan), `app` (pantallas de la plataforma dibujadas, con el dedo que toca), `pantalla` (una captura de `public/pantallas/` con la cámara que se acerca y una luz en lo que nombra la voz; `proporcion` = alto/ancho), `pregunta` (se escribe y la respuesta sube), `cifra` (una palabra o número grande) y `cierre` (WhatsApp, el logo y 8 s libres para la pantalla final de YouTube).
- **Formatos**: cada guion da `YT-<id>` (1920×1080), `YT-<id>-short` (1080×1920, con el subtítulo fuera de la zona de botones de Shorts) y `YT-<id>-miniatura` (1280×720).

```bash
export ELEVENLABS_API_KEY=…
node tools/elevenlabs.mjs --youtube          # voces que falten (lo ya grabado no se vuelve a pedir)
node tools/youtube.mjs                       # tiempos, subtítulos .vtt y textos para YouTube
node tools/youtube-render.mjs [id …]         # mp4 horizontal y Short (audio a -14 LUFS) y miniatura
```

Sin voz, `youtube.mjs` hace un borrador mudo (tiempos estimados, marcado «BORRADOR SIN VOZ») para revisar el movimiento; `youtube-render.mjs` se salta los borradores salvo que se pidan por id o con `--borradores`. Si la voz grabada no dice lo mismo que el guion, `youtube.mjs` se detiene en vez de usarla. En `out/youtube/<id>.txt` quedan el título, la descripción con el enlace (con `utm_source=youtube`), los capítulos (desde 0:00, de 10 s o más), las etiquetas y el título y la descripción del Short (`utm_medium=short`); el `.vtt` se sube como subtítulos.
