/**
 * Barra de titulo propia con semaforo de macOS.
 *
 * La ventana va sin marco, asi que minimizar, maximizar y cerrar los tiene
 * que dibujar y cablear la pagina. El arrastre lo resuelve
 * `-webkit-app-region: drag` desde el CSS.
 */

import { $ } from './dom.js';

export function initTitlebar() {
  const maximizar = $('#btn-maximizar');

  $('#btn-minimizar').addEventListener('click', () => window.reele.window.minimize());
  $('#btn-cerrar').addEventListener('click', () => window.reele.window.close());
  maximizar.addEventListener('click', () => window.reele.window.toggleMaximize());
  $('#btn-salir-mini').addEventListener('click', () => window.reele.window.setMini(false));

  /**
   * El estado puede cambiar sin pasar por el boton: doble clic en la barra,
   * Win+flecha o arrastrar la ventana al borde. Por eso se pinta desde el
   * aviso de la ventana y no desde el clic.
   *
   * El icono es un SVG, no un glifo PUA: en algunas instalaciones de Windows
   * los codigos de Segoe no existen y los botones de ventana acababan
   * dibujados como dos circulos de color.
   */
  const pintar = (maximizado) => {
    maximizar.dataset.maximizado = String(!!maximizado);
    const etiqueta = maximizado ? 'Restaurar' : 'Maximizar';
    maximizar.title = etiqueta;
    maximizar.setAttribute('aria-label', etiqueta);
  };

  window.reele.window.onState(({ maximized }) => pintar(maximized));
  window.reele.window.getState().then((estado) => {
    if (estado) pintar(estado.maximized);
  });

  return { pintar };
}
