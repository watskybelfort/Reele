'use strict';

/**
 * Indices de las listas.
 *
 * El renderer manda posiciones enteras, pero el canal IPC no lo garantiza y
 * `splice` acepta cualquier cosa: con `desde = NaN` movia el primer elemento
 * y la lista se reordenaba sola. Aqui se fija que solo los enteros validos
 * cambian algo.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { Collections } = require('../src/main/collections');

function montar() {
  const datos = {};
  const store = {
    get: (clave, porDefecto) => (clave in datos ? datos[clave] : porDefecto),
    merge: (patch) => Object.assign(datos, patch),
    save() {},
  };
  const colecciones = new Collections(store);
  const lista = colecciones.createPlaylist('Pendientes', ['a', 'b', 'c']);
  return { colecciones, lista };
}

test('anadir el mismo id dos veces en la misma llamada no lo duplica', () => {
  const { colecciones, lista } = montar();

  const res = colecciones.addToPlaylist(lista.id, ['d', 'd']);

  assert.deepEqual(lista.tracks, ['a', 'b', 'c', 'd']);
  assert.equal(res.anadidos, 1);
  assert.equal(res.repetidos, 1);
});

test('anadir un id que ya estaba cuenta como repetido y no lo duplica', () => {
  const { colecciones, lista } = montar();

  const res = colecciones.addToPlaylist(lista.id, ['a', 'e']);

  assert.deepEqual(lista.tracks, ['a', 'b', 'c', 'e']);
  assert.equal(res.anadidos, 1);
  assert.equal(res.repetidos, 1);
});

test('mover con un indice que no es entero no reordena nada', () => {
  const { colecciones, lista } = montar();

  assert.deepEqual(colecciones.movePlaylistTrack(lista.id, NaN, 2).tracks, ['a', 'b', 'c']);
  assert.deepEqual(colecciones.movePlaylistTrack(lista.id, 0, NaN).tracks, ['a', 'b', 'c']);
  assert.deepEqual(colecciones.movePlaylistTrack(lista.id, 1.5, 0).tracks, ['a', 'b', 'c']);
  assert.deepEqual(lista.tracks, ['a', 'b', 'c']);
});

test('mover con enteros sigue funcionando', () => {
  const { colecciones, lista } = montar();

  colecciones.movePlaylistTrack(lista.id, 0, 2);

  assert.deepEqual(lista.tracks, ['b', 'c', 'a']);
});

test('quitar con un indice que no es entero no toca la lista', () => {
  const { colecciones, lista } = montar();

  assert.equal(colecciones.removeFromPlaylist(lista.id, NaN), null);
  assert.equal(colecciones.removeFromPlaylist(lista.id, '1'), null);
  assert.deepEqual(lista.tracks, ['a', 'b', 'c']);

  assert.deepEqual(colecciones.removeFromPlaylist(lista.id, 1).tracks, ['a', 'c']);
});
