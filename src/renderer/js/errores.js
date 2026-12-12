/**
 * Mensajes de error del elemento <video>.
 *
 * Tanto el motor como el sondeo abren archivos con un <video> y reciben el
 * mismo `MediaError`: los codigos 1 a 4 son los del estandar y significan lo
 * mismo en los dos sitios. Se traducen aqui una sola vez para que el mismo
 * fallo no se cuente de dos formas distintas segun quien lo encuentre.
 *
 * Tambien caen aqui los rechazos de `play()`, que no son `MediaError` sino
 * `DOMException` con el nombre y el mensaje en ingles. Sin traducirlos, el
 * aviso de la pantalla enseñaba "The play() request was interrupted by a new
 * load request" tal cual, que no le dice nada a quien esta viendo una pelicula.
 */

const ERRORES = {
  1: 'carga cancelada',
  2: 'error de red',
  3: 'no se pudo decodificar',
  4: 'formato no soportado o archivo inaccesible',
};

const REPRODUCCION = {
  NotAllowedError: 'el navegador no dejo empezar la reproduccion',
  NotSupportedError: 'el formato no es compatible con el reproductor',
  NotReadableError: 'no se pudo leer el archivo',
  SecurityError: 'el archivo no es accesible desde la aplicacion',
  AbortError: 'la reproduccion se interrumpio',
};

export function mensajeError(err) {
  if (!err) return 'error desconocido';
  // `err.code` en un MediaError es 1..4. En un DOMException moderno suele ser
  // 0, asi que no pisa la tabla de arriba.
  if (err.code && ERRORES[err.code]) return ERRORES[err.code];
  if (err.name && REPRODUCCION[err.name]) return REPRODUCCION[err.name];
  return err.message || 'error desconocido';
}
