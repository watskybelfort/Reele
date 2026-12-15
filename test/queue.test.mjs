/**
 * Cola de reproduccion.
 *
 * Es la que decide que video toca, y casi todas sus reglas tienen un caso
 * raro que se paga caro: un archivo roto avisa dos veces y antes se saltaba
 * dos videos, mover una fila no puede cambiar lo que se esta viendo, y
 * "anterior" en los primeros segundos no debe reiniciar el video.
 *
 * El motor es un doble minimo: solo guarda los oyentes y lo que se le pide.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Queue } from '../src/renderer/js/queue.js';

function crearPlayer() {
  const oyentes = new Map();
  const reproducidos = [];
  const player = {
    currentTime: 0,
    track: null,
    reproducidos,
    seek(t) { this.currentTime = t; },
    pause() {},
    stop() {},
    playTrack(track, opciones) {
      this.track = track;
      reproducidos.push({ track, opciones });
      return Promise.resolve(true);
    },
    on(evento, fn) {
      if (!oyentes.has(evento)) oyentes.set(evento, []);
      oyentes.get(evento).push(fn);
    },
    emitir(evento, datos) {
      for (const fn of oyentes.get(evento) || []) fn(datos);
    },
  };
  return player;
}

const videos = [
  { id: 'a', url: 'file:///a.mp4' },
  { id: 'b', url: 'file:///b.mp4' },
  { id: 'c', url: 'file:///c.mp4' },
];

test('el mismo archivo roto que avisa dos veces salta una sola vez', async () => {
  const player = crearPlayer();
  const queue = new Queue(player);
  await queue.setContext(videos, { startId: 'a', autoplay: false });

  // El <video> emite 'error' y ademas play() rechaza con el mismo fallo.
  player.emitir('error', { track: videos[0], message: 'roto' });
  player.emitir('error', { track: videos[0], message: 'roto' });

  assert.equal(queue.index, 1);
  assert.equal(queue.current.id, 'b');
  assert.deepEqual(player.reproducidos.map((r) => r.track.id), ['b']);
});

test('mover una fila no cambia el video que se esta viendo', async () => {
  const player = crearPlayer();
  const queue = new Queue(player);
  await queue.setContext(videos, { startId: 'b', autoplay: false });

  queue.move(2, 0);

  assert.deepEqual(queue.items.map((v) => v.id), ['c', 'a', 'b']);
  assert.equal(queue.current.id, 'b');
  assert.equal(queue.index, 2);
});

test('«anterior» reinicia el video si ya lleva un rato; si no, retrocede', async () => {
  const player = crearPlayer();
  const queue = new Queue(player);
  await queue.setContext(videos, { startId: 'b', autoplay: false });

  player.currentTime = 3;
  await queue.prev();
  assert.equal(queue.current.id, 'a');

  // Ya en el primero y dentro del margen: vuelve a empezar el mismo.
  player.currentTime = 10;
  await queue.prev();
  assert.equal(queue.current.id, 'a');
  assert.equal(player.currentTime, 0);
});

test('con aleatorio puesto, abrir un video lo deja primero', async () => {
  const player = crearPlayer();
  const queue = new Queue(player);
  await queue.setContext(videos, { startId: 'a', autoplay: false });
  queue.setShuffle(true);

  await queue.setContext(videos, { startId: 'c', autoplay: false });

  assert.equal(queue.items[0].id, 'c');
  assert.equal(queue.index, 0);
  assert.equal(queue.current.id, 'c');
  // El orden original sigue guardado para cuando se apague el aleatorio.
  assert.deepEqual(queue.original.map((v) => v.id), ['a', 'b', 'c']);
});

test('quitar el video actual pasa al que ocupa su hueco', async () => {
  const player = crearPlayer();
  const queue = new Queue(player);
  await queue.setContext(videos, { startId: 'b', autoplay: false });

  queue.removeAt(1);

  assert.deepEqual(queue.items.map((v) => v.id), ['a', 'c']);
  assert.equal(queue.index, 1);
  assert.equal(queue.current.id, 'c');
  assert.equal(player.reproducidos.at(-1).track.id, 'c');
});

test('addNext inserta justo despues del actual sin moverlo', async () => {
  const player = crearPlayer();
  const queue = new Queue(player);
  await queue.setContext(videos, { startId: 'b', autoplay: false });

  queue.addNext({ id: 'x', url: 'file:///x.mp4' });

  assert.deepEqual(queue.items.map((v) => v.id), ['a', 'b', 'x', 'c']);
  assert.equal(queue.index, 1);
  assert.equal(queue.current.id, 'b');
});
