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
| `npm run imagenes` | Pipeline de imágenes: AVIF/WEBP/JPG en los anchos del srcset + manifiesto (corre solo antes de `dev`, `build` y `check`) |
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
  components/Header.astro  Cabecera sticky: logotipo, anclas a las secciones, CTA y menú móvil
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
  components/Imagen.astro  <picture> responsive del pipeline: AVIF/WEBP/JPG, LQIP, duotono y curva del arco
  assets/imagenes/    Fuentes de las imágenes finales (una por slot, el nombre del archivo es el slot)
  data/imagenes.json  Manifiesto generado por el pipeline (no se versiona)
scripts/imagenes.mjs      Pipeline con sharp (fuentes → public/img/, no se versiona)
  styles/mockup.css   Mini-mockups de la app (estilo del panel del Hero, datos ficticios)
  pages/index.astro   Monta Hero, Problema, Diferenciadores, Cómo funciona, Funciones, Coach, Confianza, Prueba social, Precios, FAQ y Cierre (el footer va en Base.astro)
tests/header.spec.ts  Pruebas de la cabecera (sticky, anclas, transparente a sólida, menú móvil, a11y, sin CLS)
tests/hero.spec.ts    Pruebas de Playwright del Hero
tests/secciones.spec.ts  Pruebas de Problema, Diferenciadores y movimiento
tests/pasos-funciones.spec.ts  Pruebas de Cómo funciona y Funciones
tests/coach-confianza.spec.ts  Pruebas de Coach y Confianza (cumplimiento, leyenda, equipo de muestra)
tests/prueba-precios-faq.spec.ts  Pruebas de Prueba social, Precios y FAQ (sin cifras, testimonios de muestra, acordeón sin JS)
tests/cierre-footer.spec.ts  Pruebas del Cierre (formulario sin red, validación, CTA) y del footer legal
tests/imagenes.spec.ts  Pruebas del pipeline (alt y dimensiones, AVIF servido, sin layout shift, duotono)
tests/helpers.ts      Utilidades compartidas de las pruebas
```

Los recursos de marca originales están en `_marca/` (ignorada por git).

## Marca

- Colores: solo a través de los tokens `--wc-*` de `src/styles/tokens.css`. Los derivados (`--wc-paper`, `--wc-line`, etc.) son mezclas de la paleta, no tonos nuevos.
- Tipografía: Instrument Serif para titulares, Inter para cuerpo e interfaz, JetBrains Mono para cifras.
- Logotipo: el reducido no se usa por debajo de 240 px de ancho (guía de TI).
- El arco del Hero es el trazo del arco del logotipo maestro, con el degradado `#84D6B9 → #0F6E56 → #022B1A`; corona la foto a sangre del Hero, cuyo borde superior sigue su curva. Coach y el Cierre lo usan a todo lo ancho como horizonte (componente BrandHorizon) y Confianza corona con él cada sello.
- Sobre el fondo de contraste (Coach) el texto y las líneas usan `--wc-on-contrast`, `--wc-on-contrast-muted` y `--wc-line-on-contrast`.

## Imágenes

### Pipeline

```sh
npm run imagenes            # convierte lo que cambió (incremental, por hash)
npm run imagenes -- --force # regenera todo
```

`scripts/imagenes.mjs` toma cada fuente de `src/assets/imagenes/` (PNG, JPG, WEBP, TIFF o AVIF; el nombre del archivo es el nombre del slot) y con sharp genera:

- `public/img/<slot>-<ancho>.avif`, `.webp` y `.jpg` en los anchos 480, 768, 1080, 1440, 1920 y 2400 (los mayores que la fuente se omiten y se añade el ancho de la fuente).
- `src/data/imagenes.json`: ancho, alto, anchos generados y el LQIP (miniatura WEBP de 24 px en base64).

La salida no se versiona: `predev`, `prebuild` y `precheck` corren el pipeline, así que `npm run build` (y el deploy) siempre la regeneran. Para cambiar una imagen basta con reemplazar el archivo en `src/assets/imagenes/` con el mismo nombre (la extensión puede cambiar); conviene una fuente de al menos 2400 px de ancho en la relación del slot. El pipeline falla si un slot tiene dos fuentes (por ejemplo `hero.png` y `hero.jpg`) y borra de `public/img/` las variantes que ya no corresponden a ninguna fuente.

### Slots

| Slot | Componente | Relación | Carga | Forma |
| --- | --- | --- | --- | --- |
| `hero` | Hero | 16:9 | eager, `fetchpriority="high"` | a sangre bajo el arco (`forma="fondo-arco"`): en escritorio cubre la sección, con el texto a la izquierda sobre papel marfil translúcido, la persona al centro y el panel Patrimonio a la derecha; en móvil empieza bajo el texto y el panel, condensado, va sobre su parte baja |
| `metas` | Diferenciadores | 4:3 | lazy | junto a «Frente a otras opciones», a su altura |
| `acompanamiento` | Confianza | 4:3 | lazy | junto al bloque de equipo, a su altura |
| `orden` | Cierre | 16:9 | lazy | fondo decorativo a sangre de toda la sección (`forma="fondo"`), bajo el arco de marca y un velo de contraste; el formulario flota encima |

Las fuentes son las fotos finales (JPG). Su proporción es la del slot con una tolerancia del 2% (el hero mide 2752×1536). En el Hero el papel del texto es marfil al 82% con un leve desenfoque; una prueba mide el píxel más desfavorable detrás de cada texto (papel sobre la foto) y exige AA, y otra que el Hero quepa en 1440×900. En Diferenciadores y Confianza la foto toma la altura del bloque vecino y se recorta por los lados. En el Cierre la foto cubre la sección (`object-fit: cover`, con el foco en la base de la escultura para que asome a los lados del formulario) bajo un velo de `--wc-contrast`: denso en la franja del titular y en el disclaimer, más claro en medio, con una sombra radial detrás del formulario en tablet y escritorio. Una prueba mide el píxel más desfavorable detrás del titular, el subtítulo y el disclaimer y exige contraste AA (4.5:1). Los textos alternativos viven en cada componente y las pruebas los verifican literalmente; `orden` es decorativa (alt vacío y `aria-hidden`).

### Componente `<Imagen>`

```astro
<Imagen nombre="metas" alt="…" sizes="(min-width: 960px) 500px, 100vw" forma="panel" tono="verde" />
```

- `alt` es obligatorio: si falta o está vacío, el build falla (también si el slot no existe o falta `sizes`). La excepción es `decorativa`: alt vacío y `aria-hidden="true"` (y el build falla si además lleva alt).
- `<picture>` con `<source>` AVIF y WEBP y un `<img>` JPG de respaldo; cada variante lleva `srcset`, `sizes`, `width` y `height`. La caja usa `aspect-ratio`, así que no hay layout shift.
- `loading="lazy"` y `decoding="async"` por defecto; `prioridad` (solo el Hero) pasa a `eager` con `fetchpriority="high"`.
- Mientras carga se ve el LQIP desenfocado sobre un color de marca. Con JS, la imagen perezosa aparece con un fundido; con `prefers-reduced-motion` no hay transición y sin JS la imagen se muestra tal cual.
- `forma`: `recta`, `panel` (esquinas de panel), `curva` (borde superior con la curva interior del arco del logotipo), `arco` (curva + el trazo del arco encima), `fondo` (sin proporción propia: llena su contenedor, que fija el tamaño, con `object-fit: cover`) o `fondo-arco` (como `fondo`, con la curva y el trazo del arco).
- `--imagen-foco` mueve el punto de la foto que se conserva al recortar (`object-position` de la imagen y del LQIP); por defecto, el centro.
- Si el contenedor la estira (Diferenciadores, Confianza), la imagen toma la altura del bloque vecino con `object-fit: cover` y nunca baja de su relación: no quedan huecos.

### Duotono

Todas las imágenes (y su LQIP) pasan por un duotono CSS: la imagen en escala de grises, una capa `--imagen-luz` en `multiply` y una capa `--imagen-sombra` en `screen`. Para re-teñir no hace falta regenerar nada:

```css
.mi-seccion [data-imagen] { --imagen-sombra: var(--wc-contrast); --imagen-luz: var(--wc-background); }
```

Tonos del componente (`tono`), todos con la misma sombra (`--wc-contrast`): `marfil` (luz marfil), `verde` (luz marfil con 15% de verde suave, para fotos sobre fondo claro; el verde suave puro satura piel y muros) y `bosque` (luz 40% verde suave sobre verde primario, para fotos sobre el verde de contraste). Hoy Hero, Diferenciadores y Confianza usan `verde` y el Cierre `bosque`, así el set se lee como un sistema.

## Ritmo vertical

Todo el espaciado vertical sale de tokens en `src/styles/tokens.css`; las secciones nuevas deben usarlos en lugar de valores sueltos.

- `--wc-section-gap-s`, `--wc-section-gap`, `--wc-section-gap-l`: padding vertical de cada sección (separación entre secciones), en tres pasos para variar el ritmo.
- `--wc-block-gap`: entre bloques dentro de una sección (el contenido y su cierre).
- `--wc-head-gap`: del titular de sección a su contenido.
- `--wc-row-pad`: aire vertical de cada fila en listas tipo libro de cuentas.

## Cabecera

- Sticky y en el flujo: ocupa siempre su alto (`--wc-header-h`: 64, 72 y 80 px), así que fijarse no mueve nada.
- Logotipo reducido a 240 px desde 520 px de ancho; por debajo, el icono de la app, como pide la guía de TI. El enlace del logo se llama «WealthCoach, inicio».
- Enlaces: Cómo funciona (`#como-funciona`), La app (`#la-app`, Funciones), Confianza (`#confianza`), Precios (`#precios`) y Preguntas (`#preguntas`, FAQ), más el CTA «Quiero mi lugar» (`#prerregistro`). En la barra desde 1080 px; por debajo, logo, CTA y hamburguesa con un panel que se cierra al elegir, con Esc o al tocar fuera.
- Arriba de todo es transparente sobre el marfil con el que arranca el Hero; al hacer scroll pasa a marfil sólido con sombra sutil y enlaces en verde de marca. Sin JavaScript queda sólida y en móvil muestra el logo y el CTA.
- El enlace de la sección a la vista lleva `aria-current="true"` y un subrayado.
- Las anclas aterrizan bajo la cabecera con `scroll-padding-top`, que leen tanto el scroll nativo como Lenis.

## Movimiento

- Al cargar, el titular sube línea por línea y el texto aparece después.
- En escritorio, el arco se dibuja de izquierda a derecha sobre la foto y el panel aparece a la derecha; cuentas y metas se despliegan después, por tiempo y no por scroll, así que el panel queda completo unos 2 s después de cargar.
- En móvil, el arco y el panel (condensado: solo la celda Patrimonio) están bajo el pliegue y se revelan con el scroll.
- Una idea de movimiento por sección, una sola vez al entrar en vista: en El problema, el arco se dibuja y la frase de cierre aparece bajo él; en Diferenciadores, cada motivo se asienta sobre su línea, que se traza de izquierda a derecha; en Cómo funciona, la línea que une los pasos se traza y cada paso aparece al llegar a él; en Funciones, cada celda del bento se asienta al entrar en vista; en Coach, aparece la pregunta y el Coach escribe la respuesta (sin cambiar el tamaño de la burbuja); en Confianza, los tres sellos aparecen escalonados; en Prueba social, los dos testimonios se asientan uno tras otro; en Precios, el modelo y la nota de la app suben uno tras otro; en FAQ, las preguntas se asientan al entrar y el acordeón abre y cierra con una transición de altura; en el Cierre, el panel del formulario sube al entrar y el botón se eleva levemente al pasar el cursor (sin elevación con movimiento reducido). El footer no se anima. Las imágenes no se animan (salvo el fundido de carga); en el Hero, el arco se dibuja sobre la imagen con la entrada.
- Al elegir un ancla, Lenis lleva a la sección con scroll suave. Con `prefers-reduced-motion: reduce` no hay Lenis ni animaciones: el ancla salta directo y la cabecera cambia de estado sin transición. Sin JavaScript, todo el contenido es visible.
- La FAQ usa `<details name="faq">`: sin JavaScript o con movimiento reducido el navegador ya mantiene una sola pregunta abierta; con movimiento, el script quita `name` y hace la transición y la exclusividad.

## Cumplimiento

- El CTA es de prerregistro, nunca "crear cuenta".
- Sin "gratis", "seguro", "garantizado", "sin riesgo" ni promesas de rendimiento. Hay una prueba que lo verifica.
- Sin logos de terceros: las imágenes de los slots son las fotos finales del shot list, siempre en el duotono de marca. El equipo de Confianza sigue sin fotos. El panel del Hero y los mini-mockups de Funciones usan datos ficticios y llevan la etiqueta "Ilustrativo: datos ficticios".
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
