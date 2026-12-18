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
  components/ComoFunciona.astro
  components/Funciones.astro
  components/Coach.astro
  components/Confianza.astro
  components/PruebaSocial.astro
  components/Precios.astro
  components/Faq.astro
  components/Prerregistro.astro
  components/Footer.astro
  components/BrandHorizon.astro  Arco de marca aplanado a todo lo ancho (Coach y Cierre)
  styles/mockup.css   Mini-mockups de la app (estilo del panel del Hero, datos ficticios)
  pages/index.astro   Monta Hero, Problema, Diferenciadores, Cómo funciona, Funciones, Coach, Confianza, Prueba social, Precios, FAQ y Cierre (el footer va en Base.astro)
tests/hero.spec.ts    Pruebas de Playwright del Hero
tests/secciones.spec.ts  Pruebas de Problema, Diferenciadores y movimiento
tests/pasos-funciones.spec.ts  Pruebas de Cómo funciona y Funciones
tests/coach-confianza.spec.ts  Pruebas de Coach y Confianza (cumplimiento, leyenda, equipo de muestra)
tests/prueba-precios-faq.spec.ts  Pruebas de Prueba social, Precios y FAQ (sin cifras, testimonios de muestra, acordeón sin JS)
tests/cierre-footer.spec.ts  Pruebas del Cierre (formulario sin red, validación, CTA) y del footer legal
tests/helpers.ts      Utilidades compartidas de las pruebas
```

Los recursos de marca originales están en `_marca/` (ignorada por git).

## Marca

- Colores: solo a través de los tokens `--wc-*` de `src/styles/tokens.css`. Los derivados (`--wc-paper`, `--wc-line`, etc.) son mezclas de la paleta, no tonos nuevos.
- Tipografía: Instrument Serif para titulares, Inter para cuerpo e interfaz, JetBrains Mono para cifras.
- Logotipo: el reducido no se usa por debajo de 240 px de ancho (guía de TI).
- El arco del Hero es el trazo del arco del logotipo maestro, con el degradado `#84D6B9 → #0F6E56 → #022B1A`. Coach y el Cierre lo usan a todo lo ancho como horizonte (componente BrandHorizon) y Confianza corona con él cada sello.
- Sobre el fondo de contraste (Coach) el texto y las líneas usan `--wc-on-contrast`, `--wc-on-contrast-muted` y `--wc-line-on-contrast`.

## Ritmo vertical

Todo el espaciado vertical sale de tokens en `src/styles/tokens.css`; las secciones nuevas deben usarlos en lugar de valores sueltos.

- `--wc-section-gap-s`, `--wc-section-gap`, `--wc-section-gap-l`: padding vertical de cada sección (separación entre secciones), en tres pasos para variar el ritmo.
- `--wc-block-gap`: entre bloques dentro de una sección (el contenido y su cierre).
- `--wc-head-gap`: del titular de sección a su contenido.
- `--wc-row-pad`: aire vertical de cada fila en listas tipo libro de cuentas.

## Movimiento

- Al cargar, el titular sube línea por línea y el texto aparece después.
- En escritorio, el arco se dibuja de izquierda a derecha y el panel aparece bajo él; cuentas y metas se despliegan después, por tiempo y no por scroll, así que el panel queda completo unos 2 s después de cargar.
- En móvil, el arco y el panel están bajo el pliegue y se revelan con el scroll.
- Una idea de movimiento por sección, una sola vez al entrar en vista: en El problema, el arco se dibuja y la frase de cierre aparece bajo él; en Diferenciadores, cada motivo se asienta sobre su línea, que se traza de izquierda a derecha; en Cómo funciona, la línea que une los pasos se traza y cada paso aparece al llegar a él; en Funciones, cada celda del bento se asienta al entrar en vista; en Coach, aparece la pregunta y el Coach escribe la respuesta (sin cambiar el tamaño de la burbuja); en Confianza, los tres sellos aparecen escalonados; en Prueba social, los dos testimonios se asientan uno tras otro; en Precios, el modelo y la nota de la app suben uno tras otro; en FAQ, las preguntas se asientan al entrar y el acordeón abre y cierra con una transición de altura; en el Cierre, el panel del formulario sube al entrar y el botón se eleva levemente al pasar el cursor (sin elevación con movimiento reducido). El footer no se anima.
- Con `prefers-reduced-motion: reduce` no hay Lenis ni animaciones. Sin JavaScript, todo el contenido es visible.
- La FAQ usa `<details name="faq">`: sin JavaScript o con movimiento reducido el navegador ya mantiene una sola pregunta abierta; con movimiento, el script quita `name` y hace la transición y la exclusividad.

## Cumplimiento

- El CTA es de prerregistro, nunca "crear cuenta".
- Sin "gratis", "seguro", "garantizado", "sin riesgo" ni promesas de rendimiento. Hay una prueba que lo verifica.
- Sin logos de terceros. El panel del Hero y los mini-mockups de Funciones usan datos ficticios y llevan la etiqueta "Ilustrativo: datos ficticios".
- El mockup de Portafolio muestra solo valor y peso de cada posición: sin P&L ni rendimientos. Hay una prueba que lo verifica.
- Cómo funciona no promete plazos de apertura.
- El mockup del Coach lleva solo una pregunta y una respuesta, sin recomendaciones, compra/venta ni rendimientos, con la etiqueta "Ilustrativo: datos ficticios" y la leyenda obligatoria visible debajo, en tamaño de lectura. Hay pruebas que lo verifican.
- El equipo de Confianza es de muestra: monogramas neutros (sin rostros) y la marca "Contenido de muestra; se sustituye por nombres, fotos y trayectoria reales.". La tabla interna de lo que se puede y no se puede decir no se publica.
- Precios no muestra cifras, porcentajes ni rangos (las comisiones siguen en revisión). Hay una prueba que lo verifica.
- Los testimonios de Prueba social son de muestra, con monograma neutro y la marca "Testimonios de muestra; en producción se usan testimonios reales con autorización escrita."; no hablan de rendimientos.
- La FAQ publica solo las 8 preguntas aprobadas; monto mínimo, impuestos y "qué pasa con mis datos" siguen pendientes y no aparecen.
- Prerregistro sin backend: el envío se valida en el navegador y solo muestra la confirmación; no hay ninguna petición de red (hay una prueba que lo verifica). Los controles no llevan `name`, así que sin JS un envío no incluye datos. El destino (AWS) está pendiente: `// TODO: endpoint de prerregistro (AWS) pendiente de definir` en `Prerregistro.astro`.
- El formulario pide solo nombre, correo, teléfono y la aceptación del aviso de privacidad; nada de documentos ni datos financieros.
- Los enlaces de documentos del footer (`href="#"`) y del aviso de privacidad (`#aviso-privacidad`) son placeholders hasta tener los archivos. El WhatsApp del footer es un número de muestra y no se enlaza.

## Lint de diseño (Hallmark, manual)

Hallmark se usa solo a mano; no hay ningún hook instalado. Con el sitio servido por `npm run preview`:

```sh
node .claude/skills/hallmark/scripts/sloplint.mjs src --genre editorial --render --url http://localhost:4321/
```

El modo `--render` necesita `puppeteer-core` (variable `HALLMARK_PUPPETEER` con la carpeta donde está instalado) y un Chrome o Chromium (`CHROME_PATH`; sirve el de Playwright).
