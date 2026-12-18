# Arquitectura y guía de desarrollo

Mapa del proyecto para quien vaya a tocar el código. El [README](../README.md)
cuenta qué hace Reele y cómo se usa; esto cuenta cómo está montado y qué
reglas conviene no romper.

## Resumen

- Electron 43 sobre Windows 11. Sin dependencias de tiempo de ejecución: solo
  `electron` y `electron-builder` como `devDependencies`.
- JavaScript sin paso de compilación ni bundler. El proceso principal usa
  CommonJS (`require`); el renderer usa módulos ES (`import`) servidos desde
  `reele://app`.
- La interfaz y los comentarios están en español.
- El vidrio lo compone DWM. El CSS no difumina el escritorio: solo deja de
  pintar opaco. No sustituyas esto por `backdrop-filter` sobre `body`.

## Comandos

```powershell
npm ci           # instala Electron y electron-builder
npm start        # abre la aplicación
npm run dev      # abre además DevTools y refleja la consola del renderer
npm test         # node --test test/ (no necesita Electron instalado)
npm run icono    # redibuja build/icon.ico desde tools/hacer-icono.js
npm run pack     # aplicación sin instalar en dist/win-unpacked/
npm run dist     # instalador NSIS en dist/
```

No hay linter ni typecheck aparte. La red de seguridad son las pruebas de
`test/` y el arranque manual con `npm run dev`.

## Mapa de módulos

### Proceso principal (`src/main/`)

| Archivo | Responsabilidad |
|---|---|
| `main.js` | Ciclo de vida, instancia única, archivos de «Abrir con», escaneo inicial, bandeja al cerrar, volcado de datos al salir. |
| `window.js` | `BrowserWindow`, ventana sin marco, modos de acrílico/Mica, script nativo de PowerShell, mini reproductor y pantalla completa. |
| `ipc.js` | Todos los canales `ipcMain` y la serialización de videos para el renderer (`paraCliente`). |
| `preload.js` | Único puente al renderer: expone `window.reele` con `contextBridge`. |
| `protocols.js` | Esquemas `reele:`, `reele-file:` y `reele-thumb:`; servido con rangos, autorización de rutas y MIME. |
| `library.js` | Escaneo incremental, ids estables, borrado de fantasmas, archivos sueltos y enriquecido tras el sondeo. |
| `nombres.js` | De nombre de archivo a título, año, temporada, episodio y etiquetas técnicas. |
| `subtitulos.js` | Búsqueda de subtítulos externos, etiquetas de idioma (incluidas variantes regionales como `es-la` y `pt-BR`, y extensión sin distinguir mayúsculas) y lectura de SRT/VTT/ASS/SSA. Solo acepta los que continúan el nombre del vídeo con un separador o viven en su propia carpeta. |
| `progreso.js` | Posición de cada video, mínimo para reanudar, margen de visto, orden de «Seguir viendo» por lo más reciente y volcado cada 15 s. |
| `collections.js` | Favoritos y listas, indexados por id de video; al añadir descarta los repetidos, también dentro de la misma tanda. |
| `store.js` | `JsonStore`: JSON con escritura diferida y atómica mediante temporal + `rename`. |
| `defaults.js` | Ajustes por defecto, extensiones de vídeo y subtítulos, velocidades del menú y `sanearAjustes()` con sus listas cerradas (`OPCIONES_CERRADAS`), rangos numéricos (`RANGOS`) y listas de texto (`LISTAS_DE_TEXTO`). |
| `despierto.js` | Bloqueo de apagado de pantalla con `powerSaveBlocker`. |
| `taskbar.js` | Botones y distintivo de estado sobre el icono de la barra de tareas (sin barra de progreso, a propósito). |
| `bandeja.js` | Icono y menú de la bandeja del sistema. |
| `notificaciones.js` | Aviso al empezar un video, solo si la ventana no está delante. |
| `miniaturas.js` | Caché de fotogramas en `userData/thumbcache`, con nombre por hash. |
| `iconos.js` | Iconos y glifos dibujados por código; el `.ico` se genera con `npm run icono`. |

### Renderer (`src/renderer/`)

| Archivo | Responsabilidad |
|---|---|
| `index.html` | Estructura, CSP estricta y orden de hojas de estilo. |
| `js/boot.js` | Punto de composición: lee ajustes, crea motor, escenario, shell, atajos y sondeo. |
| `js/engine.js`, `js/player.js`, `js/queue.js` | Elemento `<video>`, reproducción, volumen, velocidad y cola. |
| `js/transport.js` | Barra inferior: progreso, volumen, subtítulos, pistas, velocidad y favorito. |
| `js/escenario.js` | Imagen, encaje, mandos flotantes y visibilidad en pantalla completa. |
| `js/lista.js` | Lista virtualizada por ventana deslizante; reutiliza nodos. |
| `js/shell.js` | Lateral, vistas de biblioteca, búsqueda, orden y estados vacíos. |
| `js/barra.js` | Deslizador de progreso y volumen; escribe variables CSS, nunca `style=""`. |
| `js/ajustes.js` | Panel de Ajustes y atajo `Ctrl + ,`. |
| `js/atajos.js` | Lista única de atajos de reproducción; de ella salen la ejecución y la tabla de Ajustes (`Escape` y `Ctrl + ,` se tratan aparte). |
| `js/subtitulos.js` | Pintado y sincronización de los cues, retardo, tamaño y coincidencia del idioma preferido. |
| `js/pistas.js` | Selector de pistas de audio cuando Chromium las expone; enciende la del idioma preferido aunque llegue tarde y respeta la elección manual. |
| `js/reanudar.js` | Aviso y guardado de «continuar donde lo dejaste». |
| `js/cola.js` | Panel de la cola de reproducción. |
| `js/paleta.js` | Tinte y acento a partir del fotograma de portada (la miniatura guardada, no el fotograma en marcha). |
| `js/sondeo.js` | Abre cada video para obtener duración, dimensiones y miniatura. Si se pide arrancar mientras trabaja, apunta otra vuelta para recoger los vídeos nuevos; un archivo que falla se manda como sondeado igual. |
| `js/errores.js` | Mensajes de `MediaError` (códigos 1–4) y de los rechazos de `play()`, compartidos por el motor y el sondeo. |
| `js/sistema.js` | Teclas multimedia y `MediaSession`. |
| `js/titlebar.js` | Semáforo de la barra de título. |
| `js/dom.js`, `emitter.js`, `menu.js`, `dialogo.js`, `colecciones.js` | Utilidades compartidas de DOM, eventos, menús y colecciones. |
| `styles/` | Una hoja por superficie; `acrylic.css` define las perillas del vidrio. |

### Pruebas y herramientas

- `test/ipc.test.js`: ejercita los canales reales de `ipc.js` sustituyendo
  Electron con un doble mediante `Module._load`. Cubre el bloqueo de pantalla
  y que `backdrop:apply` ignore un modo de vidrio que no existe.
- `test/ajustes.test.js`: validación de ajustes con `sanearAjustes()` (tipos,
  rangos numéricos, opciones cerradas, `folders`, `bounds`, claves
  desconocidas).
- `test/collections.test.js`: índices inválidos (`NaN`, decimales, texto) al
  mover o quitar pistas de una lista, y que añadir un id repetido —en la misma
  llamada o ya presente— no lo duplique y cuente como repetido.
- `test/subtitulos.test.js`: escribe archivos reales en una carpeta temporal y
  prueba búsqueda, etiquetas de idioma (incluidos códigos con región y
  extensión en mayúsculas), que un capítulo no se lleve los subtítulos de otro
  por compartir prefijo y la lectura de SRT/VTT/ASS.
- `test/subtitulos-idioma.test.mjs`: coincidencia del idioma preferido del
  panel con cada etiqueta que genera el extractor (incluido alemán).
- `test/progreso.test.js`: márgenes de «continuar donde lo dejaste»
  (mínimo, cerca del final, clips cortos, volver al principio), orden de
  «Seguir viendo», poda de entradas que ya no están en la biblioteca y
  posiciones o duraciones que no son números y no deben pisar la marca.
- `test/store.test.js`: `merge(..., { diferir: true })` no programa el volcado
  de 300 ms; así el progreso agrupa de verdad sus escrituras cada 15 s.
- `test/sondeo.test.mjs`: pedir otro arranque mientras el sondeo trabaja hace
  otra vuelta para recoger los vídeos nuevos, y un archivo que no se puede
  decodificar se manda sondeado igual (no se reintenta en cada arranque).
- `test/bandeja.test.js`: el menú de la bandeja activa «Anterior» y
  «Siguiente» según haya vídeos a cada lado (no con solo haber uno abierto),
  alterna Reproducir/Pausar y sus clics mandan la orden.
- `test/player.test.mjs`: el motor de vídeo con un `<video>` de mentira, sin
  DOM ni Electron. Fija el salto al principio con el vídeo ya avanzado y antes
  de los metadatos, la cancelación del salto pendiente de reanudar, los límites
  del salto (mitad, final, cero) y que sin pista cargada no hace nada.
- `test/queue.test.mjs`: la cola con un reproductor de mentira. Fija el error
  duplicado del mismo archivo (salta un solo vídeo), reordenar sin cambiar el
  actual, «Anterior» en los primeros segundos, aleatorio al abrir un vídeo,
  quitar el actual y `addNext`.
- `test/pistas.test.mjs`: pistas de audio con una lista falsa: selección por
  código de dos letras, pista preferida que llega en otro `addtrack`, y que la
  elección manual no se pisa después.
- `test/errores.test.mjs`: traducción de los códigos de `MediaError` a
  mensajes legibles, incluido que el código 2 (antes «error de red») hable de
  leer el archivo del disco, que es de donde sale.
- `test/nombres.test.js`: de nombre de archivo a título, año, temporada y
  episodio, incluyendo puntos que no son separador y el respaldo por el
  nombre del capítulo.
- `tools/`: script nativo de acrílico, captura de ventana, registro como
  aplicación predeterminada y generación del icono.

## Flujo de datos

1. El proceso principal recorre las carpetas y guarda `library.json` con lo
   que da el sistema de archivos. **No abre los videos.**
2. El renderer pide `library:pending`, abre cada archivo con un `<video>`,
   extrae duración, dimensiones y un fotograma, y lo devuelve por
   `library:sondeado`. El principal guarda la miniatura y marca `sondeado`.
3. El reproductor envía `player:state` al cambiar de estado. Ese único parte
   alimenta barra de tareas, bandeja, notificaciones y bloqueo de pantalla.
4. `prog:save` guarda la posición en memoria; `progreso.js` vuelca a disco
   cada 15 segundos.
5. Los subtítulos se buscan y leen bajo demanda con `subs:for` y `subs:read`.

Datos persistentes en `%APPDATA%\Reele` (o `REELE_USER_DATA` si está definida):
`settings.json`, `library.json`, `progreso.json`, `collections.json` y
`thumbcache/`.

## Seguridad

- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`. El
  renderer nunca ve `require` ni `electron`: todo pasa por `preload.js`.
- La CSP de `index.html` no permite estilos ni scripts en línea. Para cambiar
  algo dinámico usa CSSOM (`element.style.setProperty`) o `dataset`, no un
  atributo `style=""`.
- `reele-file` solo sirve rutas autorizadas con `protocols.allowRoot()` o
  `allowFile()`. Cualquier ruta nueva que el renderer deba abrir tiene que
  autorizarse antes; al quitar una carpeta hay que revocar sus raíces
  (`protocols.clearRoots()` y volver a autorizar las que quedan).
- No añadas contenido remoto ni cambies la CSP para permitirlo sin una razón
  muy concreta.

## Reglas que no conviene romper

- **El principal no decodifica vídeo.** Nada de ffmpeg ni demultiplexores
  caseros: duración, dimensiones y miniaturas son trabajo del renderer.
- **El escaneo no abre archivos.** Es lo que permite listar miles de videos en
  milisegundos.
- **No borres archivos sueltos ni videos de carpetas inaccesibles.** El
  escaneo solo elimina lo que estaba bajo una raíz recorrida con éxito y fuera
  de toda carpeta ilegible.
- **Las listas de extensiones son deliberadas.** `VIDEO_EXTENSIONS` deja fuera
  `.avi`, `.wmv`, `.flv`, `.mpg` y `.ts` porque Chromium no los reproduce.
  Añadir una extensión exige tocar también `package.json` (asociaciones),
  `protocols.js` (MIME), el README y `INSTALAR.md`.
- **Subtítulos solo externos.** Chromium no expone las pistas incrustadas del
  MKV. De ASS/SSA se leen tiempos y texto; el estilo se pierde a propósito.
- **Rutas de Windows sin distinguir mayúsculas.** Para ids y autorización se
  normaliza con `path.resolve(...).toLowerCase()`; no compares rutas en crudo.
- **El bloqueo de pantalla depende de dos cosas:** que haya reproducción
  (`player:state`) y que `keepAwake` esté encendido. Se actualiza en ambos
  caminos y se suelta al salir.
- **El mini reproductor es 16:9 sobre el ancho real**, incluida la barra de
  título. No vuelvas a `setAspectRatio` a secas.
- **Un salto explícito al principio mueve el cabezal.** `_situar()` ignora el
  cero a propósito (un vídeo recién cargado ya empieza ahí), así que `seek(0)`
  lo trata aparte: pone `currentTime = 0` si ya hay metadatos y cancela el
  `_pendiente` de reanudar. Sin eso, «Anterior», la tecla `0`, la barra en el
  extremo izquierdo y «Empezar de cero» no hacen nada. Lo fija
  `test/player.test.mjs`.

## Al añadir algo

- **Un ajuste:** `defaults.js` + fila en `ajustes.js` + aplicación en
  `aplicarAjustes()` de `boot.js` si afecta al DOM, o en el módulo que
  corresponda. Si tiene efecto inmediato en el principal (bandeja, pantalla,
  ventana), aplícalo también en `settings:set` de `ipc.js`; si no, el
  interruptor parecerá no hacer nada hasta el reinicio. `settings:set` valida
  la forma con `sanearAjustes()` usando el tipo del valor de fábrica: si el
  ajuste es una lista cerrada, añádela a `OPCIONES_CERRADAS`; si es numérico y
  tiene límites, a `RANGOS`; si no, sus valores se descartarán con un aviso en
  consola.
- **Un canal IPC:** handler en `ipc.js`, método en `preload.js` y llamada en
  el renderer. Usa `invoke` para preguntas y `send` para avisos frecuentes o
  sin respuesta.
- **Un atajo:** añádelo a `acciones` en `atajos.js` (de ahí sale también la
  tabla de Ajustes) y a la tabla del README.
- **Un esquema propio:** decláralo en `registerSchemes()` antes de
  `app.ready`, regístralo en `registerHandlers()` y añádelo a la CSP si el
  renderer va a cargar imágenes, medios o `fetch`.
- **Un dato persistente:** `JsonStore` propio, versión en el JSON, guardado en
  `cerrar()` de `main.js` y poda cuando la biblioteca cambie.
- **Una prueba:** archivo `*.test.js` en `test/` con `node:test` (o
  `*.test.mjs` si el módulo del renderer usa `import`). Si el módulo
  requiere Electron, usa el doble de `test/ipc.test.js`; no instales nada
  nuevo para probar.

## Documentación

- `README.md` es la cara pública: funciones, límites de códecs, atajos y un
  resumen de arquitectura.
- `INSTALAR.md` explica instalador, asociaciones y registro en Windows.
- `CHANGELOG.md` se actualiza por versión; el número debe casar con
  `package.json` y con el nombre del instalador.
- `docs/reele.png` es la captura que enseña el README.

Si cambias algo visible —una extensión, un atajo, un límite, una preferencia—
actualiza el documento que lo cuenta en el mismo cambio.
