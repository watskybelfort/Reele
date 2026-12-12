/**
 * Arranque del renderer: ajustes al DOM, motor de video y estructura.
 */

import { initTitlebar } from './titlebar.js';
import { crearMotor } from './engine.js';
import { crearEscenario } from './escenario.js';
import { initTransporte } from './transport.js';
import { initShell } from './shell.js';
import { crearSubtitulos } from './subtitulos.js';
import { crearPistasAudio } from './pistas.js';
import { crearReanudar } from './reanudar.js';
import { crearAtajos } from './atajos.js';
import { initSistema } from './sistema.js';
import { crearAjustes } from './ajustes.js';
import { crearColecciones } from './colecciones.js';
import { engancharCola } from './cola.js';
import { crearPaleta } from './paleta.js';
import { $, pintarGlifo } from './dom.js';

const raiz = document.documentElement;

boot();

async function boot() {
  initTitlebar();

  const ajustes = await window.reele.settings.all();
  aplicarAjustes(ajustes);

  // Windows apaga el acrilico del sistema al perder el foco. La UI compensa
  // subiendo su propia veladura; sin esto el contraste se cae y parece que
  // el tema se rompio.
  window.reele.window.onFocus(({ focused }) => {
    raiz.dataset.focused = String(focused);
  });

  window.reele.window.onMini(({ mini }) => {
    raiz.dataset.mini = String(mini);
  });

  window.reele.window.onPantalla(({ pantalla }) => {
    raiz.dataset.pantalla = String(pantalla);
  });

  window.reele.settings.onChange((patch) => aplicarAjustes(patch));

  const motor = crearMotor($('#video'), ajustes);
  const escenario = crearEscenario(motor.player, {
    ajustes,
    onVolumen: (v) => motor.setVolume(v),
  });
  const subtitulos = crearSubtitulos(motor.player, { ajustes });
  const pistasAudio = crearPistasAudio(motor.player, { ajustes });
  const { velocidades } = await window.reele.app.constants();
  const colecciones = await crearColecciones();
  const transporte = initTransporte(motor, {
    escenario, subtitulos, pistasAudio, velocidades, colecciones,
  });
  const shell = initShell(motor, ajustes, { colecciones });
  const cola = engancharCola(motor, ajustes);

  // Al pausar, al terminar y al cambiar de video pueden haber cambiado las
  // marcas de "por donde iba": la lista y el contador del lateral se
  // refrescan entonces, no en cada segundo de reproduccion.
  const reanudar = crearReanudar(motor, { ajustes });
  reanudar.onCambio(() => shell.refrescarProgreso());

  /*
   * El sondeo puede terminar DESPUES de que el video ya este en pantalla:
   * pasa siempre al abrir un archivo con doble clic desde el Explorador. Sin
   * esto, la ficha del transporte se queda con el marcador de posicion y sin
   * duracion mientras la lista de detras ya ensena la miniatura buena.
   */
  window.reele.library.onEnriquecido((video) => {
    if (motor.player.track?.id !== video.id) return;
    motor.player.track = video;
    transporte.pintarVideo(video);
  });

  /*
   * El color del vidrio sigue al video.
   *
   * Se engancha tambien al enriquecido porque el fotograma puede llegar
   * despues: al abrir un archivo con doble clic, el sondeo termina con la
   * pelicula ya en pantalla, y sin esto el tinte se quedaria en el de
   * reserva hasta el video siguiente.
   */
  const paleta = crearPaleta({ ajustes });
  motor.player.on('trackchange', ({ track }) => paleta.aplicar(track));
  window.reele.library.onEnriquecido((video) => {
    if (motor.player.track?.id === video.id) paleta.aplicar(video);
  });
  paleta.aplicar(motor.player.track);

  const atajos = crearAtajos({ motor, escenario, subtitulos });

  const panelAjustes = crearAjustes({ ajustes, atajos, escenario, subtitulos });

  const sistema = initSistema(motor, { activo: ajustes.mediaKeys !== false });
  window.reele.settings.onChange((patch) => {
    if (patch.mediaKeys !== undefined) sistema.setMediaKeys(patch.mediaKeys !== false);
  });

  engancharTitulo(motor);
  engancharApertura(motor);

  await shell.refrescar();
  return {
    motor, escenario, shell, cola, atajos,
    transporte, reanudar, sistema, panelAjustes, paleta,
  };
}

/**
 * El titulo de la ventana y el del centro de la barra.
 *
 * Se pone lo que se esta viendo y no el nombre de la app: en la barra de
 * tareas, con tres ventanas abiertas, "Reele" tres veces no distingue nada.
 */
function engancharTitulo(motor) {
  const centro = $('#titulo-ahora');
  motor.queue.on('track', ({ track }) => pintar(track));
  motor.player.on('trackchange', ({ track }) => pintar(track));

  function pintar(track) {
    centro.textContent = track ? track.title : 'Reele';
    document.title = track ? `${track.title} · Reele` : 'Reele';
  }
}

/**
 * Las tres formas de abrir algo: el boton, soltar en la ventana y el doble
 * clic del Explorador.
 *
 * Las tres acaban en el mismo sitio, `queue.setContext`, porque las tres
 * significan lo mismo: esto es lo que quiero ver ahora, y esta es la cola.
 */
function engancharApertura(motor) {
  const boton = $('#btn-abrir-archivos');

  boton?.addEventListener('click', async () => {
    const videos = await window.reele.library.openFiles();
    if (videos?.length) motor.queue.setContext(videos, { startIndex: 0 });
  });

  window.reele.app.onOpenFiles((videos) => {
    if (videos?.length) motor.queue.setContext(videos, { startIndex: 0 });
  });

  engancharSoltar(motor);
}

/**
 * Arrastrar y soltar sobre la ventana.
 *
 * El contador de profundidad no es un capricho: 'dragleave' salta tambien al
 * pasar de un elemento a otro DENTRO de la ventana, asi que con una simple
 * bandera la capa de "suelta aqui" parpadea todo el rato mientras se mueve
 * el raton por encima.
 */
function engancharSoltar(motor) {
  pintarGlifo($('#soltar-icono'), 'abrir');
  let profundidad = 0;

  const apagar = () => {
    profundidad = 0;
    delete raiz.dataset.soltando;
  };

  window.addEventListener('dragenter', (e) => {
    if (!traeArchivos(e)) return;
    profundidad++;
    raiz.dataset.soltando = 'true';
  });

  window.addEventListener('dragover', (e) => {
    if (!traeArchivos(e)) return;
    // Sin preventDefault, Chromium navega a la ruta del archivo soltado y la
    // aplicacion desaparece sustituida por un visor de video pelado.
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });

  window.addEventListener('dragleave', () => {
    profundidad = Math.max(0, profundidad - 1);
    if (!profundidad) apagar();
  });

  window.addEventListener('drop', async (e) => {
    if (!traeArchivos(e)) return;
    e.preventDefault();
    apagar();

    const rutas = window.reele.library.pathsFromDrop(e.dataTransfer.files);
    if (!rutas.length) return;
    const videos = await window.reele.library.addPaths(rutas);
    if (videos?.length) motor.queue.setContext(videos, { startIndex: 0 });
  });
}

function traeArchivos(evento) {
  return [...(evento.dataTransfer?.types ?? [])].includes('Files');
}

export function aplicarAjustes(ajustes) {
  if (!ajustes) return;

  if (ajustes.backdrop !== undefined) raiz.dataset.backdrop = ajustes.backdrop;
  if (ajustes.miniPlayer !== undefined) raiz.dataset.mini = String(ajustes.miniPlayer);
  if (ajustes.sidebarCollapsed !== undefined) {
    raiz.dataset.lateral = ajustes.sidebarCollapsed ? 'plegado' : 'abierto';
  }
  if (ajustes.glassOpacity !== undefined) {
    raiz.style.setProperty('--transparencia', String(ajustes.glassOpacity));
  }
  // Con el color adaptativo encendido manda el fotograma de portada: escribir
  // aqui el tinte o el acento guardados los pisaria a media transicion y el
  // vidrio daria un salto de color en mitad de la pelicula.
  if (ajustes.adaptiveColor !== undefined) adaptativo = !!ajustes.adaptiveColor;

  if (ajustes.backdropTint !== undefined && !adaptativo) {
    raiz.style.setProperty('--tinte', hexARgb(ajustes.backdropTint));
  }
  if (ajustes.accentFallback !== undefined && !adaptativo) {
    raiz.style.setProperty('--acento', hexARgb(ajustes.accentFallback));
  }
}

let adaptativo = true;

/** '#A78BFA' -> '167 139 250', que es el formato que quieren las variables. */
export function hexARgb(hex) {
  const h = String(hex ?? '').replace('#', '').trim();
  // La validacion del proceso principal ya rechaza lo que no sea #RRGGBB,
  // pero un valor viejo en settings.json puede llegar hasta aqui. Sin esta
  // comprobacion, parseInt devolvia NaN y las tres variables CSS quedaban
  // invalidas: el vidrio perdia el color sin ningun error visible.
  if (!/^[0-9a-f]{6}$/i.test(h)) return '167 139 250';
  const n = Number.parseInt(h, 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}
