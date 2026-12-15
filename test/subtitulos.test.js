'use strict';

/**
 * Busqueda y lectura de subtitulos externos.
 *
 * Es lo que decide que aparece en el menu de subtitulos de cada video, y por
 * eso se prueba con archivos de verdad en una carpeta temporal: lo que se
 * rompe facil aqui son los prefijos (que no se cuele el subtitulo de otro
 * capitulo) y las etiquetas de idioma.
 */

const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const { buscar, leer } = require('../src/main/subtitulos');

let dir;

beforeEach(async () => {
  dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'reele-subs-'));
});

afterEach(async () => {
  await fsp.rm(dir, { recursive: true, force: true });
});

async function escribir(nombre, contenido = '') {
  const destino = path.join(dir, nombre);
  await fsp.mkdir(path.dirname(destino), { recursive: true });
  await fsp.writeFile(destino, contenido);
  return destino;
}

const porNombre = (pistas, nombre) => pistas.find((p) => p.nombre === nombre);

test('encuentra los subtitulos que empiezan por el nombre del video', async () => {
  await escribir('Pelicula.srt');
  await escribir('Pelicula.es.srt');
  await escribir('Pelicula.en.forced.srt');
  await escribir('OtraPelicula.srt');
  await escribir('Pelicula.txt');

  const pistas = await buscar(path.join(dir, 'Pelicula.mkv'));
  const nombres = pistas.map((p) => p.nombre).sort();

  assert.deepEqual(nombres, ['Pelicula.en.forced.srt', 'Pelicula.es.srt', 'Pelicula.srt']);
  assert.equal(porNombre(pistas, 'Pelicula.en.forced.srt').idioma, 'Ingles');
  assert.equal(porNombre(pistas, 'Pelicula.es.srt').etiqueta, 'Espanol');
});

test('un unico archivo sin idioma se describe como Subtitulos', async () => {
  await escribir('Pelicula.srt');

  const pistas = await buscar(path.join(dir, 'Pelicula.mkv'));

  assert.equal(pistas.length, 1);
  assert.equal(pistas[0].idioma, null);
  assert.equal(pistas[0].etiqueta, 'Subtitulos');
  assert.equal(pistas[0].formato, 'srt');
});

test('la carpeta con el nombre del video es suya entera; las comunes exigen prefijo', async () => {
  await escribir('Pelicula/Comentario.srt');
  // En minusculas: la lista de carpetas comunes las busca tal cual, y en
  // Linux el nombre del directorio distingue mayusculas.
  await escribir('subs/OtroCapitulo.srt');
  await escribir('subs/Pelicula.en.srt');

  const pistas = await buscar(path.join(dir, 'Pelicula.mkv'));
  const nombres = pistas.map((p) => p.nombre).sort();

  assert.deepEqual(nombres, ['Comentario.srt', 'Pelicula.en.srt']);
});

test('no se lleva el subtitulo de otro capitulo por compartir prefijo', async () => {
  await escribir('Capitulo 1.srt');
  await escribir('Capitulo 1.es.srt');
  await escribir('Capitulo 1 - Final.srt');
  await escribir('Capitulo 1[1080p].srt');
  await escribir('Capitulo 10.srt');
  await escribir('Capitulo 1x01.srt');

  const pistas = await buscar(path.join(dir, 'Capitulo 1.mkv'));
  const nombres = pistas.map((p) => p.nombre).sort();

  // El nombre del video tiene que acabar ahi o seguir con un separador.
  assert.deepEqual(nombres, [
    'Capitulo 1 - Final.srt',
    'Capitulo 1.es.srt',
    'Capitulo 1.srt',
    'Capitulo 1[1080p].srt',
  ]);
});

test('el id de una pista no cambia entre busquedas', async () => {
  await escribir('Pelicula.es.srt');

  const primera = await buscar(path.join(dir, 'Pelicula.mkv'));
  const segunda = await buscar(path.join(dir, 'Pelicula.mkv'));

  assert.equal(primera[0].id, segunda[0].id);
});

test('reconoce codigos de idioma con region y extension en mayusculas', async () => {
  await escribir('Pelicula.es-la.srt');
  await escribir('Pelicula.pt-BR.srt');
  await escribir('Pelicula.SRT');

  const pistas = await buscar(path.join(dir, 'Pelicula.mkv'));

  assert.equal(porNombre(pistas, 'Pelicula.es-la.srt').idioma, 'Espanol (latino)');
  assert.equal(porNombre(pistas, 'Pelicula.pt-BR.srt').idioma, 'Portugues (Brasil)');
  assert.equal(porNombre(pistas, 'Pelicula.SRT').etiqueta, 'Subtitulos');
  assert.equal(porNombre(pistas, 'Pelicula.SRT').formato, 'srt');
});

test('lee un SRT y ordena los cues por tiempo', async () => {
  const ruta = await escribir('Pelicula.srt', [
    '2',
    '00:00:05,000 --> 00:00:07,000',
    'Segunda',
    '',
    '1',
    '00:00:01,500 --> 00:00:03,000',
    'Primera',
    '',
  ].join('\n'));

  const res = await leer(ruta);

  assert.equal(res.ok, true);
  assert.equal(res.total, 2);
  assert.deepEqual(res.cues.map((c) => c.text), ['Primera', 'Segunda']);
  assert.equal(res.cues[0].start, 1.5);
  assert.equal(res.cues[0].end, 3);
});

test('lee un VTT con punto decimal y quita el marcado', async () => {
  const ruta = await escribir('Pelicula.vtt', [
    'WEBVTT',
    '',
    '00:00:01.000 --> 00:00:02.000',
    'Hola <i>mundo</i>',
    '',
  ].join('\n'));

  const res = await leer(ruta);

  assert.equal(res.ok, true);
  assert.equal(res.cues.length, 1);
  assert.equal(res.cues[0].start, 1);
  assert.equal(res.cues[0].text, 'Hola mundo');
});

test('lee un ASS con el orden de campos de su cabecera', async () => {
  const ruta = await escribir('Pelicula.ass', [
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    'Dialogue: 0,0:00:10.00,0:00:12.50,Default,,0,0,0,,Linea uno\\NLinea dos',
    '',
  ].join('\n'));

  const res = await leer(ruta);

  assert.equal(res.ok, true);
  assert.equal(res.cues.length, 1);
  assert.equal(res.cues[0].start, 10);
  assert.equal(res.cues[0].end, 12.5);
  assert.equal(res.cues[0].text, 'Linea uno\nLinea dos');
});

test('un archivo que no existe devuelve ok:false con un motivo legible', async () => {
  const res = await leer(path.join(dir, 'no-existe.srt'));

  assert.equal(res.ok, false);
  assert.deepEqual(res.cues, []);
  // El mensaje crudo de Node ("ENOENT: no such file...") no dice nada util
  // en castellano; el que se muestra tiene que explicar el caso.
  assert.match(res.error, /ya no esta/);
  assert.doesNotMatch(res.error, /ENOENT/);
});

test('un archivo sin lineas de tiempo no se da por leido', async () => {
  const ruta = await escribir('Pelicula.srt', 'hola\n\nmundo\n');

  const res = await leer(ruta);

  assert.equal(res.ok, false);
  assert.deepEqual(res.cues, []);
  assert.match(res.error, /no tiene lineas/);
});

test('una ruta que no es texto no lanza al buscar ni al leer', async () => {
  assert.deepEqual(await buscar(undefined), []);
  assert.deepEqual(await buscar(''), []);

  const res = await leer(null);
  assert.equal(res.ok, false);
  assert.deepEqual(res.cues, []);
});
