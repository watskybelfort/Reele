/**
 * Mensajes de error del elemento <video>.
 *
 * Tanto el motor como el sondeo abren archivos con un <video> y reciben el
 * mismo `MediaError`: los codigos 1 a 4 son los del estandar y significan lo
 * mismo en los dos sitios. Se traducen aqui una sola vez para que el mismo
 * fallo no se cuente de dos formas distintas segun quien lo encuentre.
 */

const ERRORES = {
  1: 'carga cancelada',
  2: 'error de red',
  3: 'no se pudo decodificar',
  4: 'formato no soportado o archivo inaccesible',
};

export function mensajeError(err) {
  if (!err) return 'error desconocido';
  return ERRORES[err.code] || err.message || 'error desconocido';
}
