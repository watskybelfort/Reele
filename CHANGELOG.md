# Cambios

## 1.1.0 — «Semáforo»

La versión con la barra de título de macOS y una pasada a fondo de errores.

### Interfaz

- **Semáforo de macOS** en la barra de título: cerrar, minimizar y maximizar a
  la izquierda, con SVG propio en vez de glifos PUA. Se apagan a gris cuando la
  ventana pierde el foco y muestran su símbolo al pasar el ratón.
- En el mini reproductor solo quedan cerrar, minimizar y la vuelta a la ventana
  completa.
- El lateral plegado ya tiene tooltips en Videos, Seguir viendo y Favoritos.
- Las carpetas del lateral se pueden recorrer con Tab y abrir con Enter o
  Espacio; su botón de quitar se ve también al enfocar.
- Ajustes y diálogos dejan la aplicación de atrás inerte mientras están
  abiertos, y devuelven el foco al cerrarse.
- Con un modal abierto, Espacio y los atajos de reproducción ya no se comen las
  teclas de los controles.

### Reproducción

- El mini reproductor vuelve a ser 16:9 de verdad. `setAspectRatio` ignoraba el
  alto de la barra de título en Electron 43 y dejaba una ventana de 532×300 con
  bandas laterales; ahora la proporción se corrige sobre el ancho real.
- Al volver del mini se recuperan las medidas normales aunque se hubiera
  entrado desde maximizado o pantalla completa.
- Cambiar de video guarda la posición del anterior, no solo la del nuevo.
- El mínimo de «continuar donde lo dejaste» se respeta también al reanudar.
- Un archivo que falla ya no salta dos videos: el evento de error del `<video>`
  y el rechazo de `play()` se deduplican.
- La duración no enseña durante un instante la del video anterior al cambiar.
- Los subtítulos que llegan tarde por IPC ya no se pintan sobre otro video.

### Biblioteca y datos

- Los archivos abiertos sueltos («Abrir con…», arrastrar y soltar) sobreviven a
  los escaneos. Antes desaparecían de la biblioteca en el siguiente arranque.
- Un disco desconectado o una carpeta sin permisos ya no vacía sus videos de la
  biblioteca, el progreso, los favoritos y las listas.
- Al quitar una carpeta se borran explícitamente sus videos y se podan las
  referencias huérfanas.
- Las carpetas se guardan sin duplicados por mayúsculas y con ruta absoluta.
- La vista de carpeta compara rutas como Windows y no mezcla `Peliculas` con
  `Peliculas2`; además funciona con barras `/` y `\`.
- Favoritos y Seguir viendo se recuerdan al reiniciar.

### Rendimiento y detalles

- El progreso se sigue guardando cada cinco segundos en memoria, pero el JSON
  se vuelca cada 15 segundos en vez de reescribirse entero cada cinco.
- La cola conserva su desplazamiento al cambiar de video.
- La búsqueda ignora tildes: «cancion» encuentra «Canción».
- `+` acelera la reproducción aunque llegue como Shift+`=`.
- El resumen de duración ya no puede decir «1 h 60 min».
- Un doble clic sobre el corazón de una fila no arranca además el video.
- Ordenar por duración o tamaño se actualiza cuando el sondeo termina.

### Empaquetado

- Versión 1.1.0, instalador `Reele-1.1.0-x64.exe` e instalación verificada.
