/**
 * Sondeo de la biblioteca.
 *
 * Lo que se arreglo en la ronda anterior: pedir otro arranque mientras el
 * sondeo ya estaba trabajando se descartaba, asi que los videos anadidos
 * durante una tanda larga se quedaban sin duracion ni miniatura hasta el
 * siguiente refresco o un reinicio. Ahora se apunta otra vuelta y se vuelven
 * a consultar pendientes al terminar la actual.
 *
 * Tambien fija que un archivo que no se puede decodificar se manda igual como
 * sondeado: si no, se reintenta en cada arranque para siempre.
 *
 * El `<video>` y el `<canvas>` son dobles minimos; Electron y Chromium no
 * hacen falta para esto.
 */

import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { crearSondeo } from '../src/renderer/js/sondeo.js';

const ventanaPrevia = globalThis.window;
const documentoPrevio = globalThis.document;
const avisoPrevio = console.warn;
const setTimeoutPrevio = globalThis.setTimeout;

// Los temporizadores de 15 s de `conLimite` no deben retener el proceso de
// pruebas cuando la carrera ya se ha resuelto.
globalThis.setTimeout = (fn, ms, ...args) => {
  const t = setTimeoutPrevio(fn, ms, ...args);
  if (ms >= 1000) t.unref?.();
  return t;
};

after(() => {
  globalThis.setTimeout = setTimeoutPrevio;
  console.warn = avisoPrevio;
});

afterEach(() => {
  if (ventanaPrevia === undefined) delete globalThis.window;
  else globalThis.window = ventanaPrevia;
  if (documentoPrevio === undefined) delete globalThis.document;
  else globalThis.document = documentoPrevio;
  console.warn = avisoPrevio;
});

function montarDocumento() {
  const oyentes = new Map();
  const emitir = (tipo) => {
    for (const fn of [...(oyentes.get(tipo) || [])]) fn({ type: tipo });
  };

  const video = {
    crossOrigin: null,
    preload: '',
    muted: false,
    playsInline: false,
    duration: NaN,
    videoWidth: 0,
    videoHeight: 0,
    error: null,
    _src: '',
    _roto: false,
    _t: 0,
    get src() { return this._src; },
    set src(url) {
      this._src = url;
      this._roto = String(url).includes('roto');
    },
    get currentTime() { return this._t; },
    set currentTime(t) {
      this._t = t;
      if (!this._roto) emitir('seeked');
    },
    addEventListener(tipo, fn) {
      if (!oyentes.has(tipo)) oyentes.set(tipo, new Set());
      oyentes.get(tipo).add(fn);
    },
    removeEventListener(tipo, fn) {
      oyentes.get(tipo)?.delete(fn);
    },
    removeAttribute(nombre) {
      if (nombre === 'src') {
        this._src = '';
        this._roto = false;
      }
    },
    load() {
      if (this._roto) {
        this.error = { code: 4 };
        emitir('error');
        return;
      }
      this.duration = 600;
      this.videoWidth = 640;
      this.videoHeight = 360;
      emitir('loadedmetadata');
    },
  };

  const lienzo = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage() {} }),
    toBlob: (fn) => fn({ arrayBuffer: async () => new ArrayBuffer(4) }),
  };

  globalThis.document = {
    createElement: (etiqueta) => (etiqueta === 'video' ? video : lienzo),
  };
}

function montarSondeo(library, opciones = {}) {
  montarDocumento();
  globalThis.window = { reele: { library } };
  return crearSondeo({ pausa: () => 0, ...opciones });
}

test('pedir arrancar otra vez mientras sondea hace otra vuelta y recoge lo nuevo', async () => {
  let soltarPrimera;
  let llamadas = 0;
  const procesados = [];
  const fines = [];
  const vistos = [];

  const library = {
    pendientes: () => {
      llamadas++;
      if (llamadas === 1) return new Promise((resolve) => { soltarPrimera = resolve; });
      if (llamadas === 2) return Promise.resolve([{ id: 'b', url: 'file:///b.mp4', fileName: 'b.mp4' }]);
      return Promise.resolve([]);
    },
    sondeado: async (datos) => {
      procesados.push(datos);
      return { ...datos, title: datos.id };
    },
    finSondeo: async () => { fines.push(llamadas); },
  };

  const sondeo = montarSondeo(library, { onVideo: (v) => vistos.push(v) });
  const primera = sondeo.arrancar();
  // La primera vuelta ya esta esperando pendientes(); pedir otra no la corta.
  const segunda = await sondeo.arrancar();
  assert.equal(segunda, 0);

  soltarPrimera([{ id: 'a', url: 'file:///a.mp4', fileName: 'a.mp4' }]);
  const hechos = await primera;

  assert.equal(hechos, 2);
  assert.deepEqual(procesados.map((p) => p.id), ['a', 'b']);
  assert.deepEqual(vistos.map((v) => v.id), ['a', 'b']);
  // Cada vuelta con avances cierra su tanda para que el principal se entere.
  assert.equal(fines.length, 2);
});

test('un archivo que no se puede decodificar se manda sondeado igual', async () => {
  console.warn = () => {};
  const procesados = [];
  const vistos = [];

  const library = {
    pendientes: async () => [
      { id: 'roto', url: 'file:///roto.mp4', fileName: 'roto.mp4' },
      { id: 'bueno', url: 'file:///bueno.mp4', fileName: 'bueno.mp4' },
    ],
    sondeado: async (datos) => {
      procesados.push(datos);
      return { ...datos, title: datos.id };
    },
    finSondeo: async () => {},
  };

  const sondeo = montarSondeo(library, { onVideo: (v) => vistos.push(v) });
  const hechos = await sondeo.arrancar();

  assert.equal(hechos, 2);
  assert.deepEqual(procesados.map((p) => p.id), ['roto', 'bueno']);
  // El roto no trae datos, pero se marca para no reintentarlo cada arranque.
  assert.equal(procesados[0].duration, undefined);
  assert.equal(procesados[1].duration, 600);
  assert.equal(typeof procesados[1].thumb, 'object');
  assert.deepEqual(vistos.map((v) => v.id), ['roto', 'bueno']);
});
