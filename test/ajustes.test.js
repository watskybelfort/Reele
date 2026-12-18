'use strict';

/**
 * Validacion de los ajustes que llegan por IPC.
 *
 * `settings:set` es la frontera entre la pagina y el disco: antes guardaba
 * cualquier objeto tal cual, y un valor con la forma equivocada se quedaba en
 * settings.json para siempre. Estas pruebas fijan que lo valido pasa intacto
 * y lo invalido se descarta con su clave, para poder avisar en consola.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { sanearAjustes } = require('../src/main/defaults');

test('un parche con valores validos pasa sin tocarse', () => {
  const patch = {
    backdrop: 'mica',
    volume: 0.4,
    subtitlesEnabled: false,
    folders: ['C:\\Pelis'],
    view: 'seguir',
  };

  const { limpio, descartados } = sanearAjustes(patch);

  assert.deepEqual(limpio, patch);
  assert.deepEqual(descartados, []);
});

test('descarta numeros que no son numeros', () => {
  const { limpio, descartados } = sanearAjustes({
    volume: '0.8',
    subtitleSize: NaN,
    glassOpacity: true,
  });

  assert.deepEqual(limpio, {});
  assert.deepEqual(descartados.sort(), ['glassOpacity', 'subtitleSize', 'volume']);
});

test('descarta numeros fuera del rango que tiene sentido', () => {
  const { limpio, descartados } = sanearAjustes({
    volume: 2,
    glassOpacity: -0.1,
    subtitleSize: 900,
    backdropAlpha: 400,
    playbackRate: 20,
  });

  assert.deepEqual(limpio, {});
  assert.deepEqual(descartados.sort(), [
    'backdropAlpha', 'glassOpacity', 'playbackRate', 'subtitleSize', 'volume',
  ]);
});

test('los numeros dentro del rango pasan sin tocarse', () => {
  const patch = {
    volume: 0,
    glassOpacity: 0.6,
    subtitleSize: 220,
    backdropAlpha: 255,
    playbackRate: 0.25,
  };

  assert.deepEqual(sanearAjustes(patch), { limpio: patch, descartados: [] });
});

test('descarta opciones que no estan en la lista cerrada', () => {
  const { limpio, descartados } = sanearAjustes({
    backdrop: 'acrilico',
    repeat: 'uno',
    encaje: 'stretch',
  });

  assert.deepEqual(limpio, {});
  assert.deepEqual(descartados.sort(), ['backdrop', 'encaje', 'repeat']);
});

test('un booleano que llega como texto no se guarda', () => {
  assert.deepEqual(
    sanearAjustes({ keepAwake: 'false' }),
    { limpio: {}, descartados: ['keepAwake'] },
  );
});

test('folders tiene que ser una lista de rutas, no una cadena', () => {
  assert.deepEqual(sanearAjustes({ folders: 'C:\\Pelis' }).descartados, ['folders']);
  assert.deepEqual(sanearAjustes({ folders: ['C:\\Pelis', 3] }).descartados, ['folders']);
  // La lista vacia si vale: es el estado de fabrica.
  assert.deepEqual(sanearAjustes({ folders: [] }).limpio, { folders: [] });
});

test('bounds admite null y objetos, pero no listas', () => {
  assert.deepEqual(sanearAjustes({ bounds: null }).limpio, { bounds: null });
  assert.deepEqual(
    sanearAjustes({ bounds: { width: 800 } }).limpio,
    { bounds: { width: 800 } },
  );
  assert.deepEqual(sanearAjustes({ bounds: [800, 600] }).descartados, ['bounds']);
});

test('una clave desconocida pasa tal cual', () => {
  assert.deepEqual(sanearAjustes({ ajusteFuturo: 'x' }).limpio, { ajusteFuturo: 'x' });
});

test('los margenes de reanudar rechazan numeros sin sentido', () => {
  const { limpio, descartados } = sanearAjustes({
    resumeMinSeconds: -5,
    resumeEndMargin: -90,
  });

  assert.deepEqual(limpio, {});
  assert.deepEqual(descartados.sort(), ['resumeEndMargin', 'resumeMinSeconds']);

  const validos = { resumeMinSeconds: 10, resumeEndMargin: 300 };
  assert.deepEqual(sanearAjustes(validos), { limpio: validos, descartados: [] });
});

test('lo que no es un objeto no aporta nada y no lanza', () => {
  for (const valor of [null, undefined, 'x', 3, ['volume']]) {
    assert.deepEqual(sanearAjustes(valor), { limpio: {}, descartados: [] });
  }
});
