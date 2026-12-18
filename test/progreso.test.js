'use strict';

/**
 * Donde se quedo cada video y que entra en "Seguir viendo".
 *
 * Es el dato mas fragil de la app: la biblioteca se rehace en cada escaneo,
 * pero la posicion no se puede recuperar. Estas pruebas fijan los dos
 * margenes (por debajo del minimo no hay nada que reanudar; cerca del final
 * se da por visto) y el orden de la lista, que es lo que el usuario ve.
 */

const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const { Progreso } = require('../src/main/progreso');

/** Instancias para apagar el volcado diferido y no dejar timers vivos. */
const creados = [];

function montar(ajustes = {}) {
  const datos = {};
  const merges = [];
  const store = {
    get: (clave, porDefecto) => (clave in datos ? datos[clave] : porDefecto),
    merge: (patch, opciones) => {
      merges.push(opciones);
      Object.assign(datos, patch);
    },
    save() {},
  };
  const cfg = { resumeMinSeconds: 60, resumeEndMargin: 90, ...ajustes };
  const progreso = new Progreso(store, {
    get: (clave, porDefecto) => (clave in cfg ? cfg[clave] : porDefecto),
  });
  creados.push(progreso);
  return { progreso, datos, merges };
}

afterEach(() => {
  for (const p of creados.splice(0)) {
    if (p._timer) clearTimeout(p._timer);
    p._timer = null;
  }
});

test('por debajo del minimo no hay nada que reanudar', () => {
  const { progreso } = montar();

  assert.equal(progreso.guardar('a', 30, 600), null);
  assert.equal(progreso.de('a'), null);
  assert.deepEqual(progreso.seguirViendo(), []);
});

test('volver al principio quita la marca anterior', () => {
  const { progreso } = montar();
  progreso.guardar('a', 300, 600);
  assert.ok(progreso.de('a'));

  // Retroceder a proposito tambien es una decision: no debe volver a saltar
  // al minuto cinco en el siguiente arranque.
  assert.equal(progreso.guardar('a', 0, 600), null);
  assert.equal(progreso.de('a'), null);
});

test('cerca del final se da por visto y sale de seguir viendo', () => {
  const { progreso } = montar();
  progreso.guardar('a', 120, 600);
  assert.deepEqual(progreso.seguirViendo(), ['a']);

  const entrada = progreso.guardar('a', 590, 600);

  assert.equal(entrada.visto, true);
  assert.deepEqual(progreso.seguirViendo(), []);
  // La barra llena es como se lee "esto ya lo viste".
  assert.equal(progreso.fracciones().a, 1);
});

test('un video corto no se da por visto nada mas empezar', () => {
  const { progreso } = montar({ resumeMinSeconds: 10 });

  // 40 s de duracion: con el margen fijo de 90 s se daba por visto a los
  // 20 s y desaparecia de "Seguir viendo" antes de terminar.
  const entrada = progreso.guardar('corto', 25, 40);

  assert.equal(entrada.visto, false);
  assert.equal(entrada.t, 25);
  assert.deepEqual(progreso.seguirViendo(), ['corto']);
});

test('una posicion que no es un numero no borra la marca guardada', () => {
  const { progreso } = montar();
  progreso.guardar('a', 300, 600);

  // La posicion llega por IPC. Un valor roto no puede pasar por «volver al
  // principio» ni por «visto»: se ignora y la marca anterior sigue valiendo.
  for (const mala of [NaN, Infinity, 'diez', -5, undefined]) {
    assert.equal(progreso.guardar('a', mala, 600), null);
  }

  assert.equal(progreso.de('a').t, 300);
});

test('una duracion que no es un numero no da el video por visto', () => {
  const { progreso } = montar();

  const entrada = progreso.guardar('a', 120, Infinity);

  assert.equal(entrada.visto, false);
  assert.equal(entrada.dur, 0);
  assert.deepEqual(progreso.seguirViendo(), ['a']);
});

test('seguir viendo va de lo mas reciente a lo mas antiguo', () => {
  const { progreso } = montar();
  progreso.guardar('viejo', 120, 600);
  progreso.guardar('nuevo', 120, 600);
  // Dos llamadas seguidas pueden caer en el mismo milisegundo; el orden que
  // se prueba es el del campo `at`, no el de insercion.
  progreso.mapa.get('viejo').at = 1000;
  progreso.mapa.get('nuevo').at = 2000;

  assert.deepEqual(progreso.seguirViendo(), ['nuevo', 'viejo']);
});

test('el limite de seguir viendo acepta enteros y descarta lo que no es un numero', () => {
  const { progreso } = montar();
  progreso.guardar('viejo', 120, 600);
  progreso.guardar('nuevo', 120, 600);
  progreso.mapa.get('viejo').at = 1000;
  progreso.mapa.get('nuevo').at = 2000;

  // Un limite valido recorta como siempre.
  assert.deepEqual(progreso.seguirViendo(1), ['nuevo']);

  // Un NaN dejaba la lista vacia y un negativo quitaba solo los ultimos:
  // ninguno de los dos es «quiero cero o menos elementos».
  for (const malo of [NaN, -5, Infinity, 'muchos']) {
    assert.deepEqual(progreso.seguirViendo(malo), ['nuevo', 'viejo']);
  }
});

test('el progreso agrupa sus volcados sin programar el del almacen', () => {
  const { progreso, merges } = montar();

  progreso.guardar('a', 120, 600);

  // Sin `diferir`, el almacen programaria su propio guardado a 300 ms y el
  // JSON se reescribiria cada cinco segundos en vez de cada quince.
  assert.equal(merges.at(-1)?.diferir, true);
});

test('podar quita lo que ya no esta en la biblioteca', () => {
  const { progreso } = montar();
  progreso.guardar('a', 120, 600);
  progreso.guardar('b', 120, 600);

  assert.equal(progreso.podar(new Set(['a'])), 1);

  assert.ok(progreso.de('a'));
  assert.equal(progreso.de('b'), null);
});

test('marcar visto con una duracion invalida conserva la que ya se sabia', () => {
  const { progreso } = montar();
  progreso.guardar('a', 120, 600);

  for (const mala of [Infinity, -5, 'mucho', undefined]) {
    const entrada = progreso.marcarVisto('a', mala);
    assert.equal(entrada.visto, true);
    assert.equal(entrada.dur, 600);
  }

  // Sin duracion previa, se queda en cero en vez de guardar un numero roto.
  const sinDatos = progreso.marcarVisto('b', Infinity);
  assert.equal(sinDatos.dur, 0);
});
