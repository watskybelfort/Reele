/**
 * Mensajes de los errores del elemento <video>.
 *
 * Los codigos 1–4 son los del estandar y los ven el motor y el sondeo. Lo que
 * se fija aqui es que cada uno diga algo que se pueda entender sin saber que
 * es un `MediaError`: antes el codigo 2 decia «error de red» delante de una
 * pelicula abierta desde una carpeta del disco, que es justo donde no hay red.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mensajeError } from '../src/renderer/js/errores.js';

test('cada codigo de MediaError se traduce a una explicacion propia', () => {
  assert.equal(mensajeError({ code: 1 }), 'la carga se cancelo');
  assert.equal(mensajeError({ code: 2 }), 'no se pudo leer el archivo del disco');
  assert.equal(mensajeError({ code: 3 }), 'el archivo esta danado o su codec no se puede decodificar');
  assert.equal(mensajeError({ code: 4 }), 'el formato no es compatible o el archivo ya no esta accesible');
});

test('el codigo 2 no habla de red: el archivo se lee del disco', () => {
  assert.doesNotMatch(mensajeError({ code: 2 }), /red/i);
});

test('un codigo desconocido usa el mensaje del error o uno generico', () => {
  assert.equal(mensajeError({ code: 9, message: 'detalle del fallo' }), 'detalle del fallo');
  assert.equal(mensajeError({ code: 9 }), 'no se pudo reproducir el archivo');
  assert.equal(mensajeError(null), 'error desconocido');
});
