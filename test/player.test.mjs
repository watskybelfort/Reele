/**
 * Saltos del motor de video: lo que se arreglo en la ronda anterior.
 *
 * `seek(0)` no movia el cabezal porque el salto al principio se delegaba en
 * `_situar()`, que ignora el cero a proposito (un video recien cargado ya
 * empieza ahi). Con el video avanzado, «Anterior», la tecla 0, soltar la
 * barra en el extremo izquierdo y «Empezar de cero» se quedaban donde estaban.
 *
 * El motor es un modulo del renderer y no toca `document` hasta que se pinta
 * algo, asi que se puede ejercitar con un elemento <video> de mentira: solo
 * hacen falta los campos que lee y un `emitir` para disparar sus eventos.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Player } from '../src/renderer/js/player.js';

/** Elemento <video> minimo: estado propio y eventos a mano. */
function crearVideo({ readyState = 4, duration = 600 } = {}) {
  const oyentes = new Map();

  return {
    readyState,
    duration,
    currentTime: 0,
    paused: true,
    ended: false,
    error: null,
    playbackRate: 1,
    volume: 1,
    muted: false,
    crossOrigin: null,
    preload: '',
    preservesPitch: false,
    videoWidth: 1920,
    videoHeight: 1080,
    src: '',
    // `buffered` solo lo lee el getter homonimo, que aqui no se prueba.
    buffered: { length: 0 },
    addEventListener(tipo, fn) {
      if (!oyentes.has(tipo)) oyentes.set(tipo, new Set());
      oyentes.get(tipo).add(fn);
    },
    removeEventListener(tipo, fn) {
      oyentes.get(tipo)?.delete(fn);
    },
    play() {
      this.paused = false;
      return Promise.resolve();
    },
    pause() {
      this.paused = true;
    },
    load() {},
    removeAttribute() {
      this.src = '';
    },
    /** Dispara un evento como lo haria el navegador. */
    emitir(tipo) {
      for (const fn of oyentes.get(tipo) || []) fn({ type: tipo });
    },
  };
}

function pista(extra = {}) {
  return { id: 'a', url: 'file:///a.mp4', duration: 600, ...extra };
}

test('saltar al principio con el video avanzado mueve el cabezal', async () => {
  const video = crearVideo();
  const player = new Player(video);
  const tiempos = [];
  player.on('time', ({ current }) => tiempos.push(current));

  await player.playTrack(pista(), { startAt: 120, autoplay: false });
  assert.equal(video.currentTime, 120);

  // Es el caso de «Anterior», la tecla 0 y «Empezar de cero».
  player.seek(0);

  assert.equal(video.currentTime, 0);
  // La barra se pinta con este evento: sin el, el cabezal se mueve pero el
  // mando sigue marcando el minuto dos.
  assert.deepEqual(tiempos, [0]);
});

test('«Anterior» en los primeros segundos aterriza en cero, no en negativo', () => {
  const video = crearVideo();
  const player = new Player(video);
  player.track = pista();
  video.currentTime = 3;

  player.saltar(-5);

  assert.equal(video.currentTime, 0);
  assert.equal(player.currentTime, 0);
});

test('volver al principio antes de los metadatos cancela el salto de reanudar', () => {
  const video = crearVideo({ readyState: 0, duration: NaN });
  const player = new Player(video);
  player.track = pista();

  // Lo que deja «continuar donde lo dejaste» mientras carga: minuto 30.
  player._pendiente = 1800;

  // El usuario pulsa «Empezar de cero» (o «Anterior») antes de que lleguen
  // los metadatos. No hay donde saltar todavia, pero el salto pendiente ya
  // no vale: si se dejara, el video arrancaria en el minuto 30 igualmente.
  player.seek(0);
  assert.equal(player._pendiente, 0);

  video.readyState = 1;
  video.duration = 600;
  video.emitir('loadedmetadata');

  assert.equal(video.currentTime, 0);
});

test('un salto a mitad antes de los metadatos se aplica al llegar', () => {
  const video = crearVideo({ readyState: 0, duration: NaN });
  const player = new Player(video);
  player.track = pista();

  player.seek(300);
  assert.equal(player._pendiente, 300);

  video.readyState = 1;
  video.duration = 600;
  video.emitir('loadedmetadata');

  assert.equal(video.currentTime, 300);
});

test('el salto se queda dentro del video', () => {
  const video = crearVideo();
  const player = new Player(video);
  player.track = pista();

  // Pasarse del final deja un cuarto de segundo de margen; antes de empezar,
  // el suelo es el cero.
  player.seek(900);
  assert.equal(video.currentTime, 599.75);

  player.seek(-10);
  assert.equal(video.currentTime, 0);
});

test('sin pista cargada un salto no hace nada y no lanza', () => {
  const video = crearVideo();
  const player = new Player(video);
  video.currentTime = 42;

  assert.doesNotThrow(() => player.seek(0));
  assert.equal(video.currentTime, 42);
});
