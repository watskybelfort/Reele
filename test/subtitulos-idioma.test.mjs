import { test } from 'node:test';
import assert from 'node:assert/strict';

import { coincideIdioma } from '../src/renderer/js/subtitulos.js';

test('el idioma preferido casa con todas las opciones del panel', () => {
  assert.equal(coincideIdioma({ idioma: 'Espanol' }, 'es'), true);
  assert.equal(coincideIdioma({ idioma: 'Espanol (latino)' }, 'es'), true);
  assert.equal(coincideIdioma({ idioma: 'Ingles' }, 'en'), true);
  assert.equal(coincideIdioma({ idioma: 'Frances' }, 'fr'), true);
  assert.equal(coincideIdioma({ idioma: 'Aleman' }, 'de'), true);
  assert.equal(coincideIdioma({ idioma: 'Italiano' }, 'it'), true);
  assert.equal(coincideIdioma({ idioma: 'Portugues' }, 'pt'), true);
  assert.equal(coincideIdioma({ idioma: 'Aleman' }, 'en'), false);
  assert.equal(coincideIdioma({ idioma: null }, 'es'), false);
});
