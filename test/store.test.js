'use strict';

/**
 * Escritura diferida del almacen JSON.
 *
 * `merge(patch, { diferir: true })` actualiza memoria sin programar el volcado
 * de 300 ms; lo usa `progreso.js`, que tiene su propio temporizador de 15 s.
 * Sin esta opcion el almacen guardaba cada cinco segundos aunque el progreso
 * dijera que agrupaba las escrituras.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { JsonStore } = require('../src/main/store');

test('merge con diferir no escribe hasta que se llama a save()', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reele-store-'));
  const file = path.join(dir, 'datos.json');

  try {
    const store = new JsonStore(file, { a: 1 });
    store.merge({ a: 2 }, { diferir: true });

    // El guardado normal programa 300 ms; con diferir no debe aparecer nada.
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(fs.existsSync(file), false);
    assert.equal(store.get('a'), 2);

    store.save();
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { a: 2 });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
