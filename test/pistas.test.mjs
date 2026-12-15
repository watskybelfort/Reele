import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';

const windowPrevio = globalThis.window;

afterEach(() => {
  if (windowPrevio === undefined) delete globalThis.window;
  else globalThis.window = windowPrevio;
});

function montar(pistasIniciales, preferido) {
  globalThis.window = { reele: { settings: { onChange() {} } } };
  const oyentesLista = new Map();
  const lista = [...pistasIniciales];
  lista.addEventListener = (tipo, fn) => {
    if (!oyentesLista.has(tipo)) oyentesLista.set(tipo, []);
    oyentesLista.get(tipo).push(fn);
  };
  const emitirLista = (tipo) => {
    for (const fn of oyentesLista.get(tipo) || []) fn();
  };
  const oyentesPlayer = new Map();
  const player = {
    video: { audioTracks: lista },
    track: { id: 'v1' },
    on(evento, fn) {
      if (!oyentesPlayer.has(evento)) oyentesPlayer.set(evento, []);
      oyentesPlayer.get(evento).push(fn);
    },
  };
  return { lista, player, emitirLista, oyentesPlayer, preferido };
}

test('elige la pista preferida aunque el codigo sea de dos letras', async () => {
  const { crearPistasAudio } = await import('../src/renderer/js/pistas.js');
  const { lista, player, oyentesPlayer } = montar([
    { id: '1', language: 'eng', label: 'Ingles', enabled: true },
    { id: '2', language: 'es', label: 'Espanol', enabled: false },
  ], 'spa');

  const pistas = crearPistasAudio(player, { ajustes: { audioLanguage: 'spa' } });
  for (const fn of oyentesPlayer.get('metadatos') || []) fn();

  assert.equal(lista[1].enabled, true);
  assert.equal(lista[0].enabled, false);
  assert.equal(pistas.estado().activa, 1);
});

test('si la pista preferida llega en otro addtrack, se elige entonces', async () => {
  const { crearPistasAudio } = await import('../src/renderer/js/pistas.js');
  const { lista, player, emitirLista, oyentesPlayer } = montar([
    { id: '1', language: 'eng', label: 'Ingles', enabled: true },
    { id: '2', language: 'fra', label: 'Frances', enabled: false },
  ], 'spa');

  crearPistasAudio(player, { ajustes: { audioLanguage: 'spa' } });
  for (const fn of oyentesPlayer.get('metadatos') || []) fn();
  assert.equal(lista[0].enabled, true);

  lista.push({ id: '3', language: 'spa', label: 'Espanol', enabled: false });
  emitirLista('addtrack');

  assert.equal(lista[2].enabled, true);
  assert.equal(lista[0].enabled, false);
});

test('elegir a mano no se pisa cuando llega tarde otra pista', async () => {
  const { crearPistasAudio } = await import('../src/renderer/js/pistas.js');
  const { lista, player, emitirLista, oyentesPlayer } = montar([
    { id: '1', language: 'eng', label: 'Ingles', enabled: true },
    { id: '2', language: 'fra', label: 'Frances', enabled: false },
  ], 'spa');

  const pistas = crearPistasAudio(player, { ajustes: { audioLanguage: 'spa' } });
  pistas.elegir(1);

  lista.push({ id: '3', language: 'spa', label: 'Espanol', enabled: false });
  emitirLista('addtrack');

  assert.equal(lista[1].enabled, true);
  assert.equal(lista[2].enabled, false);
  assert.equal(pistas.estado().activa, 1);
});
