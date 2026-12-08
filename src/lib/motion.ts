import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export interface Motion {
  gsap: typeof gsap;
  ScrollTrigger: typeof ScrollTrigger;
  lenis: Lenis | null;
  /** true cuando el usuario pidió movimiento reducido: sin Lenis ni animaciones. */
  reduced: boolean;
}

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

let instance: Motion | null = null;

export function prefersReducedMotion(): boolean {
  return window.matchMedia(REDUCED_QUERY).matches;
}

/**
 * Inicializa una sola vez Lenis + GSAP/ScrollTrigger para toda la página.
 * Con movimiento reducido no crea Lenis y deja el scroll nativo.
 */
export function initMotion(): Motion {
  if (instance) return instance;

  gsap.registerPlugin(ScrollTrigger);
  const reduced = prefersReducedMotion();
  let lenis: Lenis | null = null;

  if (!reduced) {
    lenis = new Lenis({
      duration: 1.1,
      easing: (t) => 1 - Math.pow(1 - t, 4),
      anchors: true,
      autoRaf: false,
    });
    // Lenis avanza con el ticker de GSAP para que ScrollTrigger lea la misma posición.
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis?.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Si el usuario activa movimiento reducido con la página abierta, se detiene el scroll suave.
  window.matchMedia(REDUCED_QUERY).addEventListener('change', (event) => {
    if (event.matches) lenis?.destroy();
  });

  // Las fuentes cambian la altura del texto: recalcula los disparadores al cargarlas.
  document.fonts?.ready.then(() => ScrollTrigger.refresh());

  document.documentElement.dataset.motion = reduced ? 'reduced' : 'on';
  instance = { gsap, ScrollTrigger, lenis, reduced };
  return instance;
}
