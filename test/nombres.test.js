'use strict';

/**
 * Del nombre de archivo al titulo que se lee en la lista.
 *
 * Es heuristica, asi que lo que importa es que no se coma el titulo ni se
 * lleve por delante el nombre del episodio, y que lo tecnico acabe en
 * etiquetas en vez de desaparecer.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { analizar, etiquetaEpisodio } = require('../src/main/nombres');

test('separa titulo, ano y etiquetas de un nombre de release', () => {
  const info = analizar('Nombre.De.La.Pelicula.2019.1080p.BluRay.x265-GRUPO');

  assert.equal(info.title, 'Nombre De La Pelicula');
  assert.equal(info.year, 2019);
  assert.equal(info.season, null);
  assert.ok(info.etiquetas.includes('1080P'));
  assert.ok(info.etiquetas.includes('BLURAY'));
});

test('reconoce temporada y episodio y deja el titulo de la serie', () => {
  const info = analizar('Serie Buena S02E07 [WEB-DL 1080p AAC] -EQUIPO');

  assert.equal(info.title, 'Serie Buena');
  assert.equal(info.season, 2);
  assert.equal(info.episode, 7);
  assert.equal(etiquetaEpisodio(info), 'S02E07');
});

test('un punto que no es separador se queda en el titulo', () => {
  const info = analizar('Dr. Strange in the Multiverse of Madness 2022 1080p');

  assert.equal(info.title, 'Dr. Strange in the Multiverse of Madness');
  assert.equal(info.year, 2022);
});

test('si delante del episodio no hay nada, vale el nombre de detras', () => {
  const info = analizar('Temporada 1 Capitulo 03 - Piloto');

  assert.equal(info.title, 'Piloto');
  assert.equal(info.season, 1);
  assert.equal(info.episode, 3);
});

test('un nombre vacio no deja el titulo en blanco ni lanza', () => {
  const info = analizar('   ');

  assert.equal(info.title, 'Sin nombre');
  assert.equal(info.year, null);
  assert.equal(etiquetaEpisodio(info), null);
});
