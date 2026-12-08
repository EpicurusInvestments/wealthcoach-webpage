# WealthCoach by Epicurus: landing

Landing de prerregistro de WealthCoach by Epicurus. Sitio estático en Astro, con Lenis (scroll suave) y GSAP + ScrollTrigger para el movimiento.

Fase 2: andamiaje, sistema de diseño de marca y la sección Hero. Las demás secciones aún no existen; los enlaces `#prerregistro` y `#como-funciona` de los CTA apuntan a secciones futuras.

## Requisitos

- Node.js 18.20 o superior (probado con Node 24)
- npm

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm install` | Instala dependencias |
| `npm run dev` | Servidor de desarrollo en http://localhost:4321 |
| `npm run build` | Genera el sitio estático en `dist/` |
| `npm run preview` | Sirve `dist/` localmente para revisarlo |
| `npm run check` | Revisión de tipos de Astro y TypeScript |
| `npm run test:install` | Descarga Chromium para Playwright (una sola vez) |
| `npm test` | Compila, levanta `preview` en el puerto 4322 y corre las pruebas de Playwright |

Las pruebas guardan capturas en `tests/screenshots/` (ignoradas por git):

- `hero-desktop.png` y `hero-mobile.png`: primera pantalla a 1440×900 y 390×844, tras la animación de entrada.
- `hero-desktop-full.png` y `hero-mobile-full.png`: página completa con `prefers-reduced-motion: reduce`.

Astro 7 permite un solo servidor `preview` a la vez. Si `npm test` dice que ya hay uno corriendo, detenlo con `npx astro preview stop`.

## Estructura

```
public/
  brand/          Logotipos SVG (principal color, principal negativo, reducido color)
  fonts/          WOFF2 autohospedadas + licencias OFL
  iconos/         Iconos de app y favicons PNG
  favicon.ico, favicon.svg, site.webmanifest
src/
  styles/tokens.css   Tokens de marca (colores, tipografía, espacio, forma, movimiento)
  styles/fonts.css    @font-face con font-display: swap
  styles/global.css   Base, foco, selección, Lenis y sello de Hallmark
  layouts/Base.astro  <head>, SEO es-MX, favicon, manifest, cabecera y <main>
  lib/motion.ts       Lenis + GSAP/ScrollTrigger; respeta prefers-reduced-motion
  lib/brand.ts        Trazo del arco del logotipo, compartido por las secciones
  components/Hero.astro
  components/Problema.astro
  components/Diferenciadores.astro
  pages/index.astro   Monta Hero, Problema y Diferenciadores
tests/hero.spec.ts    Pruebas de Playwright del Hero
tests/secciones.spec.ts  Pruebas de Problema, Diferenciadores y movimiento
```

Los recursos de marca originales están en `_marca/` (ignorada por git).

## Marca

- Colores: solo a través de los tokens `--wc-*` de `src/styles/tokens.css`. Los derivados (`--wc-paper`, `--wc-line`, etc.) son mezclas de la paleta, no tonos nuevos.
- Tipografía: Instrument Serif para titulares, Inter para cuerpo e interfaz, JetBrains Mono para cifras.
- Logotipo: el reducido no se usa por debajo de 240 px de ancho (guía de TI).
- El arco del Hero es el trazo del arco del logotipo maestro, con el degradado `#84D6B9 → #0F6E56 → #022B1A`.

## Movimiento

- Al cargar, el titular sube línea por línea y el texto aparece después.
- En escritorio, el arco se dibuja de izquierda a derecha y el panel aparece bajo él. Al hacer scroll, el panel se despliega desde la celda Patrimonio hasta mostrarse completo. Si la página no tuviera recorrido de scroll suficiente, el panel se mostraría completo desde el inicio.
- En móvil, el arco y el panel están bajo el pliegue y se revelan con el scroll.
- Una idea de movimiento por sección, una sola vez al entrar en vista: en El problema, el arco se dibuja y la frase de cierre aparece bajo él; en Diferenciadores, cada motivo se asienta sobre su línea, que se traza de izquierda a derecha.
- Con `prefers-reduced-motion: reduce` no hay Lenis ni animaciones. Sin JavaScript, todo el contenido es visible.

## Cumplimiento

- El CTA es de prerregistro, nunca "crear cuenta".
- Sin "gratis", "seguro", "garantizado", "sin riesgo" ni promesas de rendimiento. Hay una prueba que lo verifica.
- Sin logos de terceros. El panel Patrimonio usa datos ficticios y lleva la etiqueta "Ilustrativo: datos ficticios".

## Lint de diseño (Hallmark, manual)

Hallmark se usa solo a mano; no hay ningún hook instalado. Con el sitio servido por `npm run preview`:

```sh
node .claude/skills/hallmark/scripts/sloplint.mjs src --genre editorial --render --url http://localhost:4321/
```

El modo `--render` necesita `puppeteer-core` (variable `HALLMARK_PUPPETEER` con la carpeta donde está instalado) y un Chrome o Chromium (`CHROME_PATH`; sirve el de Playwright).
