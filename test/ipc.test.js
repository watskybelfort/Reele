'use strict';

/**
 * Pantalla encendida: lo que se arreglo en la ronda anterior.
 *
 * Encender "mantener la pantalla encendida" con un video en marcha tiene que
 * bloquear el apagado en el acto. Antes solo se enteraba al siguiente aviso
 * de play/pausa, asi que el interruptor parecia no hacer nada hasta que se
 * pausaba o se volvia a dar al play.
 *
 * Se ejercitan el canal real (`player:state`) y el handler real
 * (`settings:set`) de ipc.js. Electron no esta instalado en el repositorio,
 * asi que se sustituye por lo minimo que tocan esos dos caminos.
 */

const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

/** Bloqueos que el codigo cree tener puestos. */
const bloqueos = new Set();
/** Tipos pedidos a powerSaveBlocker, para comprobar cual se usa. */
const tipos = [];
let siguienteBloqueo = 0;

const manejadores = new Map();
const oyentes = new Map();
const enviados = [];

const electronFalso = {
  ipcMain: {
    handle: (canal, fn) => manejadores.set(canal, fn),
    on: (canal, fn) => oyentes.set(canal, fn),
  },
  powerSaveBlocker: {
    start(tipo) {
      const id = ++siguienteBloqueo;
      tipos.push(tipo);
      bloqueos.add(id);
      return id;
    },
    stop(id) { bloqueos.delete(id); },
    isStarted(id) { return bloqueos.has(id); },
  },
  app: {
    quit() {},
    getVersion: () => '1.1.0',
    getPath: () => '/tmp',
  },
  dialog: { showOpenDialog: async () => ({ canceled: true, filePaths: [] }) },
  shell: { openExternal() {}, showItemInFolder() {} },
  BrowserWindow: class {},
  nativeTheme: {},
  screen: {},
  protocol: { registerSchemesAsPrivileged() {}, handle() {} },
  Tray: class {},
  Menu: { buildFromTemplate: () => ({}) },
  Notification: class {},
  nativeImage: {
    createFromBitmap: () => ({}),
    createEmpty: () => ({}),
  },
};

const cargarOriginal = Module._load;
Module._load = function (peticion, ...resto) {
  if (peticion === 'electron') return electronFalso;
  return cargarOriginal.call(this, peticion, ...resto);
};
after(() => { Module._load = cargarOriginal; });

const { registerIpc } = require('../src/main/ipc');
const despierto = require('../src/main/despierto');

/** Registra ipc.js con ajustes, biblioteca y ventana de mentira. */
function montar({ keepAwake = true } = {}) {
  const valores = { keepAwake, minimizeToTray: false, showNotifications: false };
  const settings = {
    get: (clave, porDefecto) => (clave in valores ? valores[clave] : porDefecto),
    set: (clave, valor) => { valores[clave] = valor; },
    merge: (patch) => Object.assign(valores, patch),
    all: () => ({ ...valores }),
  };

  const ventana = {
    isDestroyed: () => false,
    isMaximized: () => false,
    isFocused: () => false,
    isFullScreen: () => false,
    webContents: { send: (canal, datos) => enviados.push({ canal, datos }) },
    setThumbarButtons() {},
    setOverlayIcon() {},
  };

  const library = { all: () => [], get: () => null, size: () => 0 };
  registerIpc({ getWindow: () => ventana, settings, library, progreso: null, collections: null });
  return { settings };
}

const avisar = (viendo) => oyentes.get('player:state')(null, {
  viendo,
  hayVideo: true,
  hayPrev: false,
  hayNext: false,
});

const cambiar = (patch) => manejadores.get('settings:set')(null, patch);

beforeEach(() => {
  despierto.activar(false);
  bloqueos.clear();
  tipos.length = 0;
  enviados.length = 0;
});

afterEach(() => {
  despierto.activar(false);
});

test('reproducir bloquea el apagado de pantalla', () => {
  montar();
  avisar(true);

  assert.equal(despierto.activo(), true);
  // prevent-display-sleep y no prevent-app-suspension: el segundo deja que la
  // pantalla se apague, que es justo lo que no se quiere.
  assert.deepEqual(tipos, ['prevent-display-sleep']);
});

test('encender keepAwake con un video en marcha bloquea en el acto', () => {
  montar();
  avisar(true);

  cambiar({ keepAwake: false });
  assert.equal(despierto.activo(), false);

  // El fallo de la ronda 1: al encenderlo no llegaba ningun aviso del
  // reproductor y el bloqueo se quedaba sin poner hasta el siguiente play.
  cambiar({ keepAwake: true });
  assert.equal(despierto.activo(), true);
});

test('pausar suelta el bloqueo aunque el ajuste siga encendido', () => {
  montar();
  avisar(true);
  avisar(false);

  assert.equal(despierto.activo(), false);
});

test('encender keepAwake en pausa no bloquea nada', () => {
  montar();
  avisar(false);

  cambiar({ keepAwake: true });
  assert.equal(despierto.activo(), false);
});

test('cambiar otro ajuste no toca el bloqueo', () => {
  montar();
  avisar(true);

  cambiar({ backdrop: 'mica' });
  assert.equal(despierto.activo(), true);
});

test('con keepAwake apagado, reproducir no bloquea', () => {
  montar({ keepAwake: false });
  avisar(true);

  assert.equal(despierto.activo(), false);
});

test('backdrop:apply ignora un modo que no existe', () => {
  const { settings } = montar();
  settings.set('backdrop', 'mica');

  manejadores.get('backdrop:apply')(null, 'acrilico');
  assert.equal(settings.get('backdrop'), 'mica');

  manejadores.get('backdrop:apply')(null, 'tabbed');
  assert.equal(settings.get('backdrop'), 'tabbed');
});
