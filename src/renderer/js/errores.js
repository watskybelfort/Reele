/**
 * Mensajes de error del elemento <video>.
 *
 * Tanto el motor como el sondeo abren archivos con un <video> y reciben el
 * mismo `MediaError`: los codigos 1 a 4 son los del estandar y significan lo
 * mismo en los dos sitios. Se traducen aqui una sola vez para que el mismo
 * fallo no se cuente de dos formas distintas segun quien lo encuentre.
 */

const ERRORES = {
  1: 'la carga se cancelo',
  // En un reproductor de archivos locales, el codigo 2 no es red: el
  // archivo esta en el disco. Decir «error de red» delante de una pelicula
  // que se acaba de abrir desde una carpeta no ayudaba a nadie.
  2: 'no se pudo leer el archivo del disco',
  3: 'el archivo esta danado o su codec no se puede decodificar',
  4: 'el formato no es compatible o el archivo ya no esta accesible',
};

export function mensajeError(err) {
  if (!err) return 'error desconocido';
  return ERRORES[err.code] || err.message || 'no se pudo reproducir el archivo';
}
