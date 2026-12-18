'use strict';

/**
 * Menu de la bandeja del sistema.
 *
 * Lo que se arreglo en la ronda anterior: «Anterior» y «Siguiente» se
 * activaban con solo haber un video abierto, asi que pulsar «Siguiente» en el
 * ultimo video de la cola paraba la reproduccion. Ahora el menu recibe si hay
 * anterior y siguiente, igual que la barra de tareas.
 *
 * Electron se sustituye por un doble minimo, como en `ipc.test.js`.
 */

const { test, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const menus = [];
let bandejaCreada = null;

const electronFalso = {
  Tray: class {
    constructor() {
      bandejaCreada = this;
      this.menu = null;
    }
    setToolTip() {}
    on() {}
    setContextMenu(menu) { this.menu = menu; }
    destroy() {}
  },
  Menu: {
    buildFromTemplate: (plantilla) => {
      menus.push(plantilla);
      return plantilla;
    },
  },
  nativeImage: {
    createFromBitmap: () => ({ addRepresentation() {} }),
    createEmpty: () => ({ addRepresentation() {} }),
  },
};

const cargarOriginal = Module._load;
Module._load = function (peticion, ...resto) {
  if (peticion === 'electron') return electronFalso;
  return cargarOriginal.call(this, peticion, ...resto);
};

after(() => {
  Module._load = cargarOriginal;
});

const bandeja = require('../src/main/bandeja');

afterEach(() => {
  bandeja.destruir();
});

function ultimoMenu() {
  return menus.at(-1) ?? [];
}

function item(etiqueta) {
  return ultimoMenu().find((entrada) => entrada.label === etiqueta);
}

function montar() {
  const ordenes = [];
  bandeja.sincronizar(true, {
    getWindow: () => null,
    mandar: (orden) => ordenes.push(orden),
    salir() {},
  });
  return ordenes;
}

test('«Anterior» y «Siguiente» dependen de si hay videos a cada lado', () => {
  montar();

  bandeja.actualizar({
    track: { id: 'b', title: 'B', folder: 'C:\\Pelis' },
    viendo: false,
    hayVideo: true,
    hayPrev: false,
    hayNext: false,
  });

  // Un solo video abierto no puede dejar los dos botones activos.
  assert.equal(item('Anterior').enabled, false);
  assert.equal(item('Siguiente').enabled, false);

  bandeja.actualizar({
    track: { id: 'b', title: 'B', folder: 'C:\\Pelis' },
    viendo: false,
    hayVideo: true,
    hayPrev: true,
    hayNext: false,
  });
  assert.equal(item('Anterior').enabled, true);
  assert.equal(item('Siguiente').enabled, false);

  bandeja.actualizar({
    track: { id: 'b', title: 'B', folder: 'C:\\Pelis' },
    viendo: false,
    hayVideo: true,
    hayPrev: false,
    hayNext: true,
  });
  assert.equal(item('Anterior').enabled, false);
  assert.equal(item('Siguiente').enabled, true);
});

test('el menu alterna Reproducir/Pausar y sus clics mandan la orden', () => {
  const ordenes = montar();
  const pista = { id: 'b', title: 'B', folder: 'C:\\Pelis' };

  bandeja.actualizar({ track: pista, viendo: true, hayVideo: true, hayPrev: true, hayNext: true });
  assert.equal(item('Pausar').enabled, true);
  item('Pausar').click();
  item('Anterior').click();
  item('Siguiente').click();
  assert.deepEqual(ordenes, ['toggle', 'prev', 'next']);

  bandeja.actualizar({ track: pista, viendo: false, hayVideo: true, hayPrev: true, hayNext: true });
  assert.equal(item('Reproducir').enabled, true);
  assert.equal(item('Pausar'), undefined);
});
