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

test('un JSON que no es un objeto no se cuela como ajustes y avisa', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reele-store-'));
  const file = path.join(dir, 'datos.json');
  const avisos = [];
  const avisoPrevio = console.warn;
  console.warn = (...args) => avisos.push(args.join(' '));

  try {
    // Una lista es JSON valido y antes se extendia en los datos como claves
    // numericas; un texto o un null se ignoraban en silencio, sin aviso.
    for (const contenido of ['["a","b"]', '"hola"', 'null']) {
      fs.writeFileSync(file, contenido, 'utf8');
      avisos.length = 0;

      const store = new JsonStore(file, { volumen: 0.8 });

      assert.deepEqual(store.all(), { volumen: 0.8 });
      assert.equal(avisos.length, 1);
      assert.match(avisos[0], /no guarda un objeto JSON/);
      assert.match(avisos[0], /valores por defecto/);
    }
  } finally {
    console.warn = avisoPrevio;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('un archivo con JSON roto cae a los valores por defecto y lo dice claro', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reele-store-'));
  const file = path.join(dir, 'datos.json');
  const avisos = [];
  const avisoPrevio = console.warn;
  console.warn = (...args) => avisos.push(args.join(' '));

  try {
    fs.writeFileSync(file, '{ "volumen": 0.5, ', 'utf8');

    const store = new JsonStore(file, { volumen: 0.8 });

    assert.deepEqual(store.all(), { volumen: 0.8 });
    assert.equal(avisos.length, 1);
    assert.match(avisos[0], /no contiene JSON valido/);
    assert.match(avisos[0], /valores por defecto/);
  } finally {
    console.warn = avisoPrevio;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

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
