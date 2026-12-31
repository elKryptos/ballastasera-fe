# Serate v2: lista que se abre, tira de días y «Segnala»

Fecha: 20/12/2026 · **En código desde el 20/12 (noche), sin commit**, en `feature/community-submissions` (lo pidió el usuario: «applica tutti i cambi del FE nel branch che stiamo»). Ver «Estado».
Última revisión del canvas: 20/12, noche (versión `1797798208-ecf1`). Incluye los cambios que pidió el usuario desde el
teléfono (menú flotante que se esconde, «Ci vai» flotante, ✓ dorado en el flyer y «Ci vado» neutro hasta que vas) y, en la
última pasada, Natale, la limpieza del código muerto, la recompensa del panel de desktop (salía dos veces) y el móvil sin
titular visible.

Canvas: «Serate v2 — propuesta UX/UI» (https://claude.ai/artifact/BnEYVugUXdah4NTPBPuSKd). La referencia es la
propuesta A (móvil y desktop, se pueden probar). B y C quedan descartadas.

Convención: `[ ]` no empezado · `[~]` escrito y compila · `[x]` probado en el navegador.

## Estado (20/12, noche)

Todo el FE de las fases 1–6 está escrito, sin commit. `pnpm build` sin avisos nuevos, 548/548 tests (539 + 9 nuevos:
fila v2, tira, `?giorno=`, `rangeFirstNight`). Home: su `<head>` prerenderizado sigue igual (no se tocó nada de SEO).

**Probado en el navegador** (`ng serve` en 4200, Chrome sin cabeza, móvil 390 × 844 y desktop 1440 × 900 / 1280 × 800 / 900 ×
800, oscuro y claro, con Natale):
- Móvil: la primera de esta noche abierta al entrar; tocar otra cierra la anterior y la deja entera a la vista; el menú se
  esconde al bajar y vuelve al subir; el «+» pasa a «Segnala» al bajar; el «+» de un día vacío abre «Lunedì 21»;
  «Ci vado» sin sesión pide entrar con el nombre de la serata; la tira se arrastra con el ratón (el soltar no elige día)
  y la rueda la mueve de lado.
- Desktop: lista + panel; tocar un día baja hasta él y la tira lo marca; el panel cabe entero con «Portami lì»; flechas
  por semana.
- `/le-tue-segnalazioni/nuova?giorno=2026-12-21` llega con «Lunedì 21 dicembre»; una fecha pasada se ignora.
- `/lista`: su barra «Segnala», la tarjeta final con dos botones y el «+» que se transforma; el menú no se esconde allí.
- Capodanno: sus 21 filas seguían siendo las clásicas (`.swipe.card`). Desde el 30/12 usa las nuevas (ver abajo).

**Sin probar todavía** (hace falta sesión o teléfono):
- La recompensa saliendo del botón con sesión (en la fila, en la tarjeta y en el panel) y que no se repite: cubierto solo
  por test.
- La tarjeta «Ci vai» flotante (solo aparece con sesión y una serata con Ci vado).
- Teléfono real: swipe, mantener pulsado, `backdrop-filter` del menú con la lista moviéndose, zona segura del iPhone.
- 1366 × 768, y las pantallas que leen `--bottom-inset` (ahora 78 px + zona segura) con el menú nuevo.
- Que el HTML prerenderizado de Capodanno sea idéntico al de `main` (se comprobó el DOM, no el diff).

**Decisiones aplicadas** (las propuestas de «Decisiones pendientes», siguiendo el canvas aprobado; se pueden cambiar):
la barra «Segnala» fuera de `/serate` y **se queda en `/lista`** (1 sí, 2 no); títulos de los días no fijos (5); menú
flotante en toda la app, pero solo `/serate` lo esconde al bajar (6); iconos sin nombre salvo el activo (7, falta
probarlo con alguien). Se hizo en esta rama, no en `feature/serate-v2` (fase 0).

**Segunda pasada (20/12, tarde-noche, pedida por el usuario tras probarlo)**:
- [x] **Desktop: al recargar no salía el panel.** Causa: el hot reload de `ng serve` (`ɵɵreplaceMetadata`) rehace la
  vista de `Serate` sin destruirla, y el `ResizeObserver` se quedaba mirando el `<main>` viejo (separado del DOM).
  Ahora el ancho (`wide`) y el observador de la línea Milano/Filtri son `effect` sobre los `viewChild` (se vuelven a
  enganchar si cambia el elemento), miden el layout real y reintentan mientras mide 0; también en `resize` de la
  ventana. Probado: recarga en 1440 × 900 y 1366 × 768, panel siempre visible.
- [x] **Panel: hueco entre la imagen y el título en pantallas altas.** El panel ya no se estira: mide lo que su
  contenido (imagen a su tamaño, título justo debajo); en pantallas bajas la imagen encoge (`.flyer-panel` con
  `max-height: 100%`, cadena de `min-h-0` sin `h-full`/`flex-1`). Probado en 1440 × 1300 y 1366 × 768.
- [x] **Fila abierta: «Chi ci va» dentro de la columna** junto al flyer (bajo precio y estilos), no en una línea aparte.
  La cabecera ya no es un botón entero: el toque que cierra va debajo (`absolute inset-0`) y el de las caras encima.
  Texto corto (`whoShort`: «Ancora nessuno: inizia tu!», «Per ora ci vai tu»). En el panel sigue la línea completa.
  Probado: abre la hoja «Chi ci va».
- [x] **Filtri sin la ciudad**: quitada la sección «Dove» de `serate.html`. El diálogo no pinta ninguna ciudad por sí
  mismo: solo lo que cada página le pasa (`filtersLead`); `/lista` le pasa su «Città». Comprobado el 21/12 en el
  navegador: en `/serate`, Filtri tiene solo «Ordina». La ciudad sigue arriba (`app-city-chip`).
- [~] **Al entrar, todas las filas cerradas** (decidido por el usuario el 20/12; antes se abría la primera de esta
  noche, como en el canvas). Quitado el `effect` de `openedFirst` en `serate.ts`.
- [~] **Color de cada día, el mismo de la tira** (pedido por el usuario: al 22 % mezclado con el fondo «parecía
  apagado»): `.ev-day-block` en `styles.css` usa el color del día al 65 % sobre el fondo (puro era demasiado fuerte, 22 % demasiado apagado; ajustar aquí), sin borde; las filas van sobre el
  fondo (`--row-wash`), así que el color las enmarca. «Stasera è tranquilla» lleva `bg-ground` para leerse. Falta
  verlo en el navegador (oscuro y claro).
- [~] **Sin líneas entre las filas cerradas** (pedido por el usuario, como en el canvas): las filas de un día van
  juntas sobre un mismo fondo (`rounded-[1.125rem] bg-ground` dentro de `.ev-day-block`, sin `gap`); el color del
  día solo enmarca. Falta verlo en el navegador, también la fila abierta y la elegida en desktop.
- [x] `pnpm test` (549/549) y `pnpm build` (limpio) pasados el 21/12, tras la tercera pasada.

**Tercera pasada (21/12, pedida por el usuario)**: canvas «Serate v2 — colore dei giorni e selezione»
(https://claude.ai/artifact/84cxpeG3EXsXgc5kuZrkBq), elegida la **B** y «superficie en relieve».
- [x] **Sin marco de color**: `.ev-day-block` es un velo del color del día al 10 % sobre el fondo, sin borde
  (`p-1`, filas con `gap-0.5` sobre el velo, `--row-wash: transparent`). Sustituye al 65 % de la segunda pasada.
- [x] **Desktop, la serata elegida**: sin el aro azul (`--ev-pick`); sube del velo con `--ev-row-picked` (oscuro:
  bone al 12 % sobre ink, con filo; claro: blanco) y `--ev-shadow`, con transición (`.row-v2`, `.row-picked`).
- [x] **Abrir y cerrar una fila (móvil), suave**: `SwipeRow.resize` anima la altura del clip (320 ms) desde la que
  tenía, y el contenido nuevo aparece en fundido; abierta, se trae a la vista al terminar. Con «Riduci movimento», de golpe.
- [x] **Panel de desktop**: la serata nueva entra en fundido (`NightPanel`, 260 ms).
- [x] **Tira de días**: una pastilla del color del día (`DayStrip.pill`) se desliza al día nuevo cambiando de color;
  en el móvil la tira se desplaza suave (la primera vez, de golpe).
- [x] **Tarjeta abierta y panel, más fáciles de leer**: los estilos son cápsulas con su color (`--ev-style-*`, tinte e
  tinta, `danceStyleNameColor` en `dance-styles.ts`; sin color propio, `--ev-pick`); «Prezzo non indicato» en el
  dorado del precio apagado hacia el gris (55 %), seminegrita: ni el blanco del título ni un precio.
- [x] **Desktop, al final de la lista el panel subía 8 px bajo la tira** (se cortaba arriba): medía hasta 1rem del
  pie de la pantalla, pero la lista acaba a 1,5rem (`pb-6`), y su `sticky` lo empujaba. Ahora `h-[calc(100dvh-12.25rem)]`.
  Probado al final de la lista en 1440 × 900 y 1280 × 720: el panel queda en su sitio (172 px).
- Probado en Chrome sin cabeza (móvil 390 y desktop 1440, oscuro y claro); 549/549 tests, build limpio.
- Ojo: el SSR de `ng serve` se quedó con la plantilla vieja de `SwipeRow` tras editar; reiniciar `ng serve` lo arregla.
- [x] **Revisión del diff (21/12)**: fuera `Serate.openNight` (buscaba la serata en la lista solo para comparar el id:
  ahora `openId()`); el ♥ de `NightCard` emitía el botón sin que nadie lo usara (`output<void>`); una sola
  comprobación de «tiene precio» (`priceKnown`); `OWN_SCROLL_MS` 900 → 1300 (abrir una fila tarda 320 ms antes de
  su scroll, que si no movía el menú y la tira); comentarios que aún decían «aro». Sin CSS ni exports sin usar.
  549/549 tests, build limpio; probado en el navegador.

**Cuarta pasada (29/12, pedida por el usuario)**: canvas «Ci vado sin saltos», elegida la
**B**. Solo desktop, salvo la dirección.
- [x] **Tira de días del ancho de la lista**; el panel sube a su lado (antes, de lado a lado).
- [x] **«Ci vai» en la línea del título** (`NextNight compact`), a la izquierda de «Segnala»: ya no le quita alto al panel.
  Sin las caras de los amigos (ni su petición). En el móvil sigue flotando igual.
- [x] **Los cuatro botones de después, en una línea** en el panel (`.after-line`, 56 px). Primero la recompensa; a los
  450 ms se abren ellos y la pastilla, y el flyer cede una sola vez. Al quitarlo se pliegan (`foldAway`). Solo cuando se
  acaba de decir (`Serate.toggled`): al cargar o elegir otra serata están sin animar.
- [x] **Dirección sin CAP** en la tarjeta abierta y el panel (`addressShort`); «Portami lì» manda la completa.
- [x] **La recompensa del panel ya se ve**: al subir el contador, el panel lo tomaba por otra serata y la cortaba
  (`NightPanel.nightId`).
- 600/600 tests, build limpio; probado a 1440, 1280 y 1100 (claro y oscuro) y 390. Falta con sesión real.
- [x] **La recompensa sin «CI VAI!»** (elegida la 2 del canvas, móvil y desktop; fila, tarjeta abierta y panel): salta el
  botón (`.go-jump`) y el «+1» salta sobre el avatar propio, con los colores del ✓, y al subir lo
  descubre (`WhoGoes`, 29/12; sin fotos, tras «N ci vanno»; no ocupa sitio). Desde el 30/12, también en Capodanno.
- [x] **El ✓ de la fila ya no se corta** al saltar: crece desde su esquina, hacia dentro del flyer (`FlyerMarks`).
- [x] **Mi piace y «Cerco qualcuno» a la altura de Ci vado** (29/12): sus marcas en el flyer, del tamaño del ✓, con
  degradado y brillo (`FlyerMarks`, las mismas en la fila, la tarjeta y el panel), también la de «Cerco qualcuno» en la tarjeta abierta y el panel,
  que no salía. Recompensa propia desde su botón (`GoBurst` `LIKE` y `PARTNER`: corazones / parejitas que suben, ondas,
  salta el botón), más pequeña que la de Ci vado. La de «Cerco qualcuno» espera a que se cierre su confirmación
  (`FreshMarks.partnerShown`). La fila y el panel comparten el estado (`PartnerMarkService`).
- [x] **Las tres marcas aparecen igual** (29/12): un solo salto (`.mark-leap`, en `FlyerMarks`, el del ✓ de la fila) y una sola
  regla (`fresh-marks.ts`): saltan en la fila y en la tarjeta o el panel, se diga donde se diga, y nunca al cargar ni al
  abrir una fila. Lo dicho en la fila abierta (móvil) salta una vez más al cerrarla (`FreshMarks.replay`). La recompensa
  (`GoBurst`) sigue saliendo solo de donde se pulsa (`rewards.ts`, la fila y el panel).
- [x] **«Cerco qualcuno» no se apaga solo** (29/12): una respuesta de `attendance/me` que salió antes del toque ya no lo
  deshace, ni una pedida mientras se guarda; al volver a una serata el panel lo enseña al momento (`PartnerMarkService`). La fila y
  el panel preguntan una sola vez, y al quitar Ci vado se olvida.
- [x] **Revisión del diff (30/12)**: lo que el backend rechaza vuelve sin saltar (`undone`); un solo estado de «Cerco
  qualcuno» por serata (`PartnerMarkService`) y un solo botón (`injectPartnerToggle`, fila y tarjeta); lo que tarda en
  cerrarse un diálogo, solo en el CSS (`--dialog-out`); `reducedMotion()`, `onNextFrame()` y `HEART_PATH` en vez de copias.
- [x] **«Cerco qualcuno» ahora es «Cerco partner», y lleno quiere decir encendido** (30/12, canvas «Cerco qualcuno: apagado y
  encendido», opción A): los botones de después de Ci vado son neutros, solo el icono en su color; encendido, «Cerchi partner»
  lleno de verde con el mismo icono de la pareja (no un ✓). «Invita amici» ya no va relleno de violeta. Los efectos no cambian.
  Donde hay sitio, «partner di ballo» (confirmación, avisos, «Chi ci va», perfil y página de la serata), para que no suene a buscar
  pareja.
- [x] **Condividi abre una hoja con la card de la serata** (30/12, canvas del botón Condividi, opción A «Locandina»): flyer
  real entero, fecha, título, local y zona; con Ci vado, la pastilla «Io ci vado!»; sin flyer, la fecha en su sitio. En
  `/serate` (tarjeta abierta, panel y menú de mantener pulsado), `/capodanno-latino-milano` y la página de la serata. Una
  serata anulada sigue compartiendo solo el enlace.
  - `shared/story-sheet` (`StorySheet`) es la hoja, la misma del perfil; `shared/night-share` pone la serata
    (`night-story.ts` dibuja); lo común de dibujar flyers y textos está en `core/utils/story-canvas.ts` (también las cards
    del admin).
  - Teléfono: «Condividi nelle storie» copia el enlace y comparte solo la imagen (con un enlace al lado, Instagram no ofrece
    las historias en todos los teléfonos); se pega con el adesivo «Link». «Invia il link» manda el enlace. Ordenador:
    «Scarica la card», también en el perfil.
  - `fitSize` mide otra vez al tamaño encontrado: la fuente de los títulos es más ancha, en proporción, cuanto más pequeña.
- [x] **`/capodanno-latino-milano` con el diseño de `/serate`** (30/12, pedido por el usuario): filas que se abren, una a la
  vez, bloques del color del día y, en desktop, panel al lado. Textos, título, datos estructurados y los 17 enlaces del HTML
  del servidor, iguales que en la publicada.
  - Lo que comparten las dos páginas: `NightRows` (estado y toques), `night-sheets`, `day-title`, `swipe-pill` y
    `rows-placeholder`.
  - Borrado lo que ya no usa nadie: el aspecto clásico de `SwipeRow` y su entrada `expandable`, `GoingChips` (sus tests,
    en `night-card.spec.ts`), `GoBurst.signs` y el CSS de «CI VAI!».
- [x] **El ♥ de la tarjeta abierta y del panel, lleno de rosa cuando está dado** (30/12, opción A): `--ev-like-on` con el
  corazón blanco, como «Ci vai» y «Cerchi partner» y como ya hacían el mapa y la página de la serata. Apagado y efectos, igual.
- [ ] Falta en teléfono real (iPhone y Android): compartir en historias y que el enlace esté copiado al llegar a Instagram.
- Ojo: `ng serve` también puede quedarse con una plantilla vieja en el navegador (HMR, `/@ng/component`), aun recargando:
  `NG0950` y flyers que no salen. Reiniciarlo lo arregla.

**Para seguir mañana, en orden** (último cambio del 20/12, noche: color de los días al 65 %; todo sin commit, el usuario lo pidió así):
1. `pnpm test` y `pnpm build` (tampoco se pasaron tras «filas cerradas» y «color más fuerte») (sin avisos; mirar el presupuesto de CSS por componente: `swipe-row.css` creció).
2. ~~Quitar «Dove» del diálogo Filtri en `/serate`~~ (hecho, ver arriba). Ver en el navegador las filas cerradas al entrar, el color de los días al 65 % y las filas sin líneas entre ellas (oscuro y claro, móvil y desktop).
3. Lo de «Sin probar todavía» (sesión: recompensa desde el botón y «Ci vai» flotante; teléfono real; pantallas con
   `--bottom-inset`; Capodanno prerenderizado igual que en `main`).
4. Enseñar el resultado al usuario y, solo con su visto bueno, commit en `feature/community-submissions` (sin
   atribución a Claude; el push lo hace él).

Herramientas de prueba (scratchpad de la sesión, pueden desaparecer): `pv.mjs` / `pvs.mjs` (Chrome sin cabeza por CDP
contra `ng serve` en 4200, pasos en `st*.mjs`, tema por `localStorage['ballastasera.theme']`); `ng.getComponent(...)`
sirve para leer señales en dev. Ojo: el `ng serve` del 4200 no es de Claude, no pararlo.

**Dónde está**: `serate/night-card`, `serate/night-panel`, `serate/day-strip` (nuevos); `SwipeRow`; `NightsList` con `allDays` y `lastNight`; `navbar` (píldora y «+» que se transforma),
`TabBarState.away`, `ContributeBarState.openSheet(día)`; `contribute-sheet` y `missing-night-card` nuevos;
`event-editor` lee `?giorno=`; tokens `--ev-on-day`, `--ev-go`, `--ev-on-go`, `--ev-go-edge` en `styles.css`.

## Qué se quiere

`/serate` más amigable y lista para la app (`docs/capacitor.md`), **sin perder el desktop ni nada de lo que ya hace**:
swipe, recompensa, mantener pulsado, chips. Solo FE: ni backend, ni peticiones nuevas, ni más carga al worker.

| | Hoy | Serate v2 |
|---|---|---|
| Tocar una fila | Abre `/evento/:id` | Móvil: la fila se abre ahí mismo. Desktop: llena el panel de la derecha. «Apri la serata» lleva a la página |
| Ci vado | Deslizar | Deslizar **o botón**, en la fila y en la tarjeta |
| Días | Chips Stasera / Domani / Weekend / Settimana, que filtran | Tira de días con un punto por serata: salta al día, no filtra. Las 3 semanas enteras: en el móvil se desliza, en desktop flechas por semana |
| Desktop | Dos columnas de filas | Lista a la izquierda, panel fijo a la derecha (~460 px) |
| Menú de abajo (móvil) | Barra pegada, cinco iconos con su nombre | Píldora flotante: solo el activo lleva nombre. Se esconde al bajar y vuelve al subir |
| Ci vado, color | ✓ y número | Neutro hasta que vas; cuando vas, oro `#ffd166` con tinta oscura, como el ✓ dorado del flyer |
| Tarjeta «Ci vai» | Arriba, se va con el scroll; abre la página | Móvil: flota sobre el menú y baja a su sitio cuando se esconde. Desktop: en la línea del título. Al tocarla abre esa serata en la lista |
| Precio y ♥ en la fila | Siempre (precio en la 3.ª línea, ♥ con su número a la derecha) | Siempre: precio en la 4.ª línea (móvil) o encima de las caras (desktop); ♥ con su número, que se pulsa |
| «Chi ci va» | Un toque en las caras de la fila | Igual: un toque en las caras de la fila; también desde la tarjeta y el panel |
| Offro / Cerco passaggio | Al final de una fila de chips que se desliza | Visibles a la vez, siguen en «Presto» |
| Cómo llegar | Solo dentro de la página de la serata | «Portami lì» en la tarjeta: Google Maps con la ruta puesta |
| Titular «Dove si balla stasera?» | Arriba, en móvil y desktop | Desktop igual. Móvil: solo para el lector de pantalla (`sr-only`); queda la línea de Milano ▾ y Filtri |
| Segnala | Barra bajo los filtros y «+» arriba, que al bajar dice «Segnala» | El «+» de arriba, igual que hoy; además «+» en los días vacíos y tarjeta al final. Sin la barra |

## Lo que NO cambia

- **Deslizar**: → Ci vado, ← Mi piace, mismos valores (`COMMIT_PX` 90, `MAX_PX` 150). En la fila cerrada y en la abierta.
- **Mantener pulsado** (`HOLD_MS` 500 → `NightActions`): igual, en la fila cerrada y en la abierta, también con el
  ratón. No está dibujado en el prototipo, pero se queda (el usuario lo pidió expresamente). La pastilla conserva
  «Tieni premuto: altro». En el panel de desktop no hace falta: sus acciones ya están a la vista.
- **Recompensa** (`GoBurst`): la normal, la de congreso y la de concierto.
- **`SwipeCoach`**: la sbirciata al entrar y la pastilla **arriba**, hasta que se aprende. En el prototipo el texto está
  al final solo para enseñar el gesto.
- LIVE y «dalle 20:30», `CommunityMark`, pastilla y signo de congreso/concierto, marca «Cerchi partner»,
  `PartnerConfirm`, toast «Ci vanno anche…», «Stasera è tranquilla», carga, error, lista vacía, aviso de lista cortada,
  orden en Filtri, Natale y Halloween.
- **`/capodanno-latino-milano`** es para Google: sus textos, títulos y datos estructurados no se tocan. ~~Su aspecto
  tampoco~~: desde el 30/12 es el de `/serate`.
- Los formularios de «Segnala»: el usuario los quiere como están.
- La home y su head (SEO).

## Natale (y las otras estaciones)

Se queda tal cual, y **se apaga solo**: no hay que tocar nada para quitarlo el 7 de enero.

- Lo decide `SeasonService` (`core/services/season.service.ts`): Natale va del 1 de diciembre al 6 de enero
  (`SEASONS`: `start: [11, 1]`, `end: [0, 6]`) y Halloween tiene sus días. Fuera de ellos `natale()` es `false` y no se
  pinta nada: ni nieve, ni luces, ni gorro en el logo. Sin despliegue. `?stagione=natale` lo enciende cualquier día
  para probarlo; el flag `seasonalThemes` las apaga todas; el menú tiene «nieve sí/no» (`ballastasera.snow`).
- En `/serate` v2 se conservan los mismos dos trozos de hoy (`shared/season/natale.ts`, estilos en
  `src/season-natale.css`):
  - `<app-natale-snow class="season-snow-page" [count]="50" />` detrás de la lista, sin recibir toques.
  - `<app-natale-lights>` en el móvil **colgadas de la barra, encima de Milano ▾ y Filtri**, como hoy (lo pidió el
    usuario el 20/12): el mismo `sticky top-(--header-h) z-5 bg-ground md:hidden`, primeras en `<main>`. Al bajar,
    Milano y Filtri se van por debajo de ellas y la tira se pega justo debajo: `top: calc(var(--header-h) +
    var(--natale-lights-h))` en Natale, `var(--header-h)` el resto del año (con `--lights-h`, que ya existe).
  - Lo que mide lo que tapa arriba (enseñar una fila, saltar a un día, marcar el día al hacer scroll) suma la tira **y
    su `top`**, no solo la altura de la tira: si no, en Natale la fila queda 32 px bajo las luces.
  - Orden de capas: las luces por encima de la tira (y de los títulos de los días, si se quedan fijos), y la
    recompensa de la fila por encima de todo (z-6, como hoy).
  - En desktop, las luces siguen en el rail (`navbar.html`) y la nieve detrás de la lista.
- Las animaciones ya cumplen: solo `translate`/`transform`/`opacity`, `@keyframes` fuera de `@media`, y nada con
  «Riduci movimento» o la nieve apagada.
- **Hueco conocido (de hoy, no de v2)**: la estación se calcula una vez al cargar. Una pestaña o la app abierta desde el
  6 de enero sigue con Natale hasta que se recarga. Si importa, que `SeasonService` vuelva a mirar la fecha en
  `visibilitychange` (sin peticiones). Mismo caso con Halloween.
- En el canvas: la propiedad `stagione` (`auto` por defecto, que sigue las mismas fechas; `natale` o `nessuna` para
  forzarlo). Nieve de 40 copos y 15 bombillas como las de la app, con los colores `--natale-*` de los dos temas.

## Comprobado en el código (20/12, `509e54a`)

Base: 539/539 tests pasan en `feature/community-submissions`.

- **Abrir una fila no cuesta nada**: flyer, dirección, estilos, precio, hora y número ya vienen en `EventCardDto`.
- **Los nombres no vienen.** El canvas pone «Giulia, Marco e altri 7», pero la lista solo trae fotos (`goingAvatars`) y
  el número. En la tarjeta: caras + «9 ci vanno», que abre «Chi ci va». Pedir los nombres sería una petición por
  serata abierta: no. Los amigos siguen en la tarjeta «Ci vai», como hoy.
- **El backend da 3 semanas** y tiene un tope (`truncated`). La tira cubre como mucho esos días; más allá del último
  día recibido no sabemos si hay serate, así que **ahí no va el «+»**.
- **En `/serate` ningún filtro esconde serate** (solo hay orden), una vez quitados los chips de días. Por eso un día
  vacío está vacío de verdad y no hace falta el caso «quita el filtro».
- **Los días se comparten con `/mappa` y `/lista`** (`EventFiltersService.range`). Si se quitan los chips sin más, quien
  venga del mapa con «Weekend» vería una lista cortada sin saber por qué.
- **Enlaces que usan los días**: `?quando=stasera` (`lesson-tonight.html`) y `?quando=halloween` (`season/halloween.ts`).
- **`GoBurst` sale siempre del ✓ del flyer** (`--cx: 55px`, `--cy: 73px` en `go-burst.css`). Con botón tiene que salir
  de donde se pulsa.
- **El ✓ del flyer ya existe**: `.mark-going` (`swipe-row.css`), con `--go-badge` oro → rosa. Solo cambia el tamaño.
- **El menú es de toda la app** (`navbar`, `.tab-bar`), no de `/serate`. `--bottom-inset` (60 px + zona segura) lo leen
  unas diez pantallas: formularios, cuenta, página de la serata, mapa, «Le tue serate», banner de instalar… Hoy solo el
  mapa lo esconde (`TabBarState`), y ahí se vuelve `inert`.
- **Presupuesto de CSS por componente**: aviso a 8 kB, error a 10 kB. `go-burst.css` (10,2 kB) y `swipe-row.css`
  (8,1 kB) ya son grandes sin minificar: lo nuevo va en componentes nuevos.
- **Halloween depende de `range`**: `NightsList.halloween` pone primero sus serate cuando el rango es `'halloween'`. Si
  `/serate` ignora `range`, `?quando=halloween` tiene que llevar a ese día y mantener ese orden (o aceptar perderlo).
- **Piezas compartidas**: `DateRangeChips` (también `/lista` y la barra del mapa), `contribute-bar` y
  `missing-night-card` (también `/lista`), `SwipeRow`, `NightActions` y `app-attendees-sheet` (también Capodanno;
  la hoja, también la página de la serata), `app-event-price` (seis sitios). `NextNight` solo está en `/serate`.
- `communitySubmissions` está en `false` en producción: con el flag apagado no hay pastilla ni «+», y un día vacío no
  hace nada.

## Medidas del canvas

Por si el canvas no está a mano. Colores: los `--ev-*` de siempre, en oscuro y claro.

| Pieza | Móvil | Desktop |
|---|---|---|
| Tira: cada día | 50 × 66, radio 14, hueco 6, se desliza; sin «Altre» | 7 a la vista (una semana), del ancho de la lista (el panel sube a su lado), 66 de alto, hueco 8; flechas de 44 × 66 a los lados |
| Grupo de un día | Radio 24, fondo con 9 % del color del día | Igual |
| Fila | Flyer 66 × 88, radio 18; 104 de alto | Flyer 58 × 72, radio 18; la elegida, aro de 2 px `--ev-pick` |
| Botón «Ci vado» de la fila | 60 × 54, radio 16, icono sobre el texto | 44 de alto, radio 14, en una línea |
| ♥ de la fila | Bajo «Ci vado», 60 × 32 sin borde (toque de 44), icono 20 y número | A la derecha de «Ci vado», 52 × 44, icono 21 y número |
| Precio en la fila | 13,5, en negrita, delante de las caras | 15, en negrita, encima de las caras |
| Tarjeta abierta / panel | Flyer 132 × 172, radio 20 | 460 de ancho con márgenes, radio 24, el flyer ocupa el alto que sobra |
| «Ci vado» grande, ♥ y condividi | 52 de alto, radio 16 | Igual |
| Cerco partner, Invita, passaggi | 44 de alto, radio 14; neutros, icono en color; «Cerchi partner», lleno de `--ev-partner` | 56 de alto, los cuatro en una línea; mismos colores |
| Tarjeta «Ci vai» | 56 de alto, radio 18, a 14 de los lados y 88 del fondo (14 con el menú escondido) | 56 de alto, radio 16, encima del panel |
| Menú flotante | 64 de alto, radio 32, a 14 de los lados y del fondo; pestañas de 50, la activa casi el doble de ancha | No hay: está el rail |
| ✓ dorado en el flyer | Fila 26, tarjeta 40, abajo a la derecha | Fila 26, panel 46 |
| Panel «Segnala» | Desde abajo, radio 24 arriba | Centrado, 460 de ancho, radio 24 |

- **Sin ir**: botones neutros con borde (`--ev-surface` en la fila, `--ev-raised` el grande). **Vas**: oro `#ffd166` con tinta `#1b1819`, en los dos temas (elegido el 20/12; el rosa liso no le gustaba), sin
  degradado, y la fila o la tarjeta en cálido (`--go-wash`). El oro → rosa queda solo en el ✓ del flyer.
- **Día de la tira**: elegido, lleno con su color; con serate, superficie y borde; vacío, sin fondo y con «+».
- **Hueco de la locandina** («Segnala»): 80 × 104, punteado de 2 px en `--ev-like`, con dos flyers detrás a −22° y 22°
  desde su base (29/12; antes 12°), que se abren al aparecer. Dentro, «Lun 21» o un «+». En «Manca una serata?», el mismo abanico en
  pequeño (hueco de 48 × 62, `FlyerFan`; 29/12, antes el hueco solo).

## Fases

### 0 · Antes de empezar
- [ ] Cerrar y mezclar `feature/community-submissions` (recomendado: toca `serate.html`, la barra y la tarjeta final).
- [x] ~~Rama `feature/serate-v2` desde `main`.~~ Hecho en `feature/community-submissions`, como pidió el usuario. Sin flag, como Menú B: lo nuevo reemplaza a lo viejo.
- [ ] Resolver las «Decisiones pendientes».

### 1 · La fila se abre
- [x] `SwipeRow`: entrada nueva `expanded` y salida `opened` (`expandable`, quitada el 30/12: todas las filas se abren).
- [x] El título sigue siendo un `<a>` a `/evento/:id`, con `aria-expanded`; el toque normal abre la fila y Ctrl/⌘ +
  clic abre la página en otra pestaña. Ojo: `RouterLink` navega aunque se llame a `preventDefault`, hay que pararlo
  en captura, como ya hace `swallow`.
- [x] Botón «Ci vado» a la derecha de la fila, en lugar de la columna de números.
- [x] **Precio y ♥ siempre en la fila** (lo pidió el usuario el 20/12: la propuesta los había escondido en la tarjeta).
  - Precio con `app-event-price`: dorado, verde si es «Gratis». **Sin precio, en la fila nada** (lo pidió el usuario:
    «Prezzo non indicato» cortaba las caras). La tarjeta abierta y el panel sí dicen «Prezzo non indicato». En el
    móvil va delante de las caras; en desktop, encima (sin precio, las caras quedan centradas).
  - ♥ que se pulsa, con `likesCount` (nada a 0), como «Mi piace» deslizando: `toggleLike`, misma recompensa. Rosa
    lleno cuando te gusta. Se queda también la marca ♥ en la esquina del flyer, como hoy.
  - El ♥ y «Ci vado» paran el slide igual que hoy: deslizar empezando encima no los pulsa.
- [x] **«Chi ci va» con un toque desde la fila**, como hoy (lo pidió el usuario: la propuesta pedía dos, abrir y luego la
  línea de caras). Las caras con «6 ci vanno» son un botón propio que abre `app-attendees-sheet`, la misma hoja de hoy;
  el resto de la fila abre la serata. En la tarjeta y en el panel, la línea «Giulia, Marco e altri 7 ›» abre lo mismo.
  - La fila ya no puede ser un solo botón (no se mete un botón en otro): el toque que la abre es una capa debajo
    (como el `after:absolute` del título de hoy) y encima, sin recibir toques, el contenido. Las caras, «Ci vado» y el ♥
    sí los reciben. El nombre para el lector: título, hora y local.
  - Zona de las caras: su ancho y 36 px de alto en el móvil (sin pisar el local de arriba), 38 en desktop.
  - Deslizar empezando sobre las caras es deslizar: no abre la hoja (probado a los dos lados).
  - Sin nadie que vaya, no son botón.
- [x] Componente nuevo `serate/night-card/`: flyer grande, hora, título, local, dirección, precio, estilos, caras,
  «Ci vado» de 52 px, ♥, condividi, «Portami lì» y «Apri la serata». Sirve para la fila abierta y para el panel.
- [~] **«Portami lì»** (decidido el 20/12, en lugar de «Sulla mappa»): `googleMapsUrl(event.address)`, como en la página de
  la serata y en las tarjetas del mapa, en otra pestaña. Nuestra mapa sigue en el menú de abajo y en «Vedi sulla mappa»,
  al mantener pulsado. Un slide que acaba sobre el enlace no lo abre. En la app nativa, comprobar que abre la app de mapas.
- [~] Degradado con borde (fila y tarjeta cálidas, «Ci vai» flotante): `background: … border-box`. Si no, el degradado se
  repite bajo el borde y asoma el color contrario en cada lado (lo vio el usuario en un botón del prototipo).
- [~] ✓ dorado sobre el flyer: salta al decir Ci vado, no cada vez que se abre la fila.
- [x] **Al abrir una fila, entera a la vista**: entre la tira de días y lo que flota abajo. Al abrir se cierra la de
  arriba y todo sube, así que se mide después. Si no cabe, manda la parte de arriba.
- [x] Una sola abierta a la vez. Al entrar, abierta la primera de esta noche.
- [~] Después de Ci vado: Cerco partner e Invita, y debajo Offro y Cerco passaggio («Presto»). Condividi pasa al botón
  cuadrado.
- [~] Deslizar empezando sobre un botón funciona y no lo pulsa al soltar.
- [x] Con la tarjeta abierta no se duplican las acciones de teclado y lector (`.row-action`).

### 2 · Recompensa desde el botón
- [~] `--cx` / `--cy` como valor que pone quien la lanza; si no, el ✓ del flyer.
- [~] **Sale una sola vez.** Abrir o cerrar a mitad la termina (`endBurst`), no la repite. El usuario vio este fallo en el
  prototipo. Lo mismo con el ♥ (`.pop`) y la entrada de los chips: se animan al decirlo, no en cada apertura.
- [~] En desktop sale donde se pulsa: en la fila o en el panel, nunca en los dos. Y **elegir otra serata y volver no la
  repite** (fallo visto en el prototipo en la revisión final: el panel guardaba la recompensa de la anterior; se corrige
  terminándola al cambiar, `settle`). Volver a tocar la que ya está en el panel no hace nada.
- [~] Los `scroll-margin` de la fila cuentan la tira (arriba) y el menú más «Ci vai» (abajo). Medir con `offsetHeight`:
  durante el golpe de la recompensa la fila es más pequeña (fallo visto en el prototipo).

### 3 · Tira de días
- [x] Componente nuevo `serate/day-strip/`, fijo bajo la barra (en Natale, bajo las luces), con los colores
  `--ev-day-0…6`. Los puntos salen de `list.groups()`; máximo 4.
- [x] **Las 3 semanas enteras, sin «Altre date»** (decidido el 20/12). Desde hoy hasta el último día que da el backend.
  Si llega `truncated`, la tira acaba en el último día recibido y sin «+» (ver arriba).
- [x] Móvil: la tira se desliza con el dedo. Con ratón (ventana estrecha) también: se arrastra, y la rueda vertical la
  mueve de lado, salvo en sus extremos, donde deja bajar la página. Un arrastre no elige el día donde se suelta. Al
  hacer scroll en la lista, el día marcado se mantiene a la vista.
- [x] Desktop: una semana a la vista (hoy + 6). Flechas ‹ › de 44 × 66 a los lados, apagadas en la primera y la última
  semana. Mueven solo la tira, con `scroll-snap` y desplazamiento suave (sin él con «Riduci movimento»); la lista no se
  mueve hasta que se elige un día. Con el trackpad también se pasa, y las flechas lo siguen. Al hacer scroll en la lista,
  la tira va a la semana del día marcado.
- [~] En la tarjeta «Ci vai», más allá de esta semana el día lleva número: «Sabato 2 alle 22:30».
- [x] Tocar un día baja hasta él; al hacer scroll se marca solo y se mantiene a la vista. Mientras baja no salta entre
  días, y al final de la lista marca el último.
- [x] `NightsList`: opción para que `/serate` **ignore** `range` y muestre siempre todo. `/lista` y `/mappa`, igual.
- [~] `?quando=stasera|domani|weekend|halloween`: en `/serate` lleva al primer día de ese rango, sin filtrar.
- [x] Ciudad a la vista, arriba (`app-city-chip`), además de en Filtri.
- [x] **Titular en el móvil, solo para el lector** (decidido el 20/12): el `h1` «Dove si balla stasera?» se queda en el
  HTML, primero, pero con `sr-only` por debajo de `@5xl` (o `md`, el mismo punto que el panel). Repetía el logo, la
  pestaña «Serate» y el grupo «Stasera», y bajaba la lista unos 30 px al entrar. En desktop se ve como hoy. El head
  (`PAGE_SEO.serate`) no cambia.

### 4 · Desktop
- [x] Container query en `<main>`, como ahora: con sitio, lista + panel fijo; sin sitio, filas que se abren como en el
  móvil. Comprobar con el rail abierto y cerrado.
- [x] El panel muestra la primera serata al entrar; la fila elegida se marca con `--ev-pick` y `aria-pressed`.
- [~] El panel cabe en pantallas bajas (1366 × 768): el flyer encoge, los botones siempre a la vista.
- [~] Si la serata elegida termina o se cambia de ciudad, pasa a la primera.

### 5 · Menú flotante y «Ci vai»
- [x] `navbar` en el móvil: píldora flotante con los colores de siempre. Solo la pestaña activa lleva nombre; las demás,
  `aria-label`. Se conservan la foto en «Tu», su punto de novedades y las pestañas que piden entrar.
- [x] Se esconde al bajar (28 px seguidos) y vuelve al subir otros 28, arriba del todo (60 px) y al final de la página. Un
  scroll que hace la app (saltar a un día, enseñar una fila) no lo esconde.
- [~] Escondido, vuelve al recibir el foco del teclado: no usar `inert` como en el mapa, o no se podría llegar a él.
- [~] `TabBarState`: el mapa y el scroll lo esconden por separado, sin pisarse. Al cambiar de página, visible.
- [~] `--bottom-inset` con la altura nueva (64 + 14 + zona segura) y revisar todas las pantallas que lo leen. Los botones
  fijos de los formularios no pueden quedar flotando en el aire cuando el menú se esconde.
- [~] El desenfoque (`backdrop-filter`) sobre una lista que se mueve cuesta en móviles flojos: medir, y si no, fondo opaco.
- [~] Respeta «Riduci movimento» y conserva `view-transition-name`.
- [~] `NextNight`: en el móvil flota sobre el menú y baja con él; en desktop, encima del panel. Sigue con los amigos que
  van, con su única petición de ahora.
- [~] Tocarla abre esa serata y la deja entera a la vista (en desktop, en el panel).
- [~] Hueco al final de la lista: 104 px con el menú, 172 px si además está «Ci vai».

### 6 · Segnala
- [x] **En el móvil, el «+» de arriba se queda como hoy** (lo pidió el usuario): solo «+» al entrar, «+ Segnala» al bajar,
  «+» otra vez arriba del todo. Hoy lo enciende `contribute-bar` al salir de la pantalla; sin esa barra, tiene que
  encenderlo la línea de Milano ▾ y Filtri (en el móvil el título ya no se ve) con el mismo `IntersectionObserver` (`ContributeBarState.passed`, y apagarlo al irse).
- [x] **El «+» se transforma, no se cambia** (hoy `navbar.html` pone un botón u otro con `@if`: salto brusco, visto por el
  usuario). Una sola pieza, siempre montada, en `navbar`, así que mejora también en `/lista`:
  - El «+» es el mismo trazo y no se mueve: gira 90° y pasa a tinta. Su marco crece y se borra; detrás sale el círculo rosa.
  - La pastilla se despliega desde el «+» con `clip-path: inset(… round 12px)`, de 36 px a su ancho. El texto entra
    desde 10 px a la izquierda, 80 ms después.
  - Abrir: 420 ms, `cubic-bezier(.32,.72,0,1)`, opacidades en 70 ms. Cerrar: 260 ms, `cubic-bezier(.4,0,.2,1)`; el
    texto se va primero y el fondo y el círculo a la vez, al final (120 ms desde el 160).
  - El botón cambia de ancho sin transición y lo de dentro no recibe toques: plegado no se pulsa donde no se ve nada.
  - «Riduci movimento»: solo opacidad. El prototipo enciende a 72 px y apaga a 40, para que no parpadee; con el
    observador, dos marcas en el título en vez de una.
- [x] En desktop, pastilla «Segnala» fija junto a Filtri: ahí no hay barra de arriba.
- [~] Organizadores y admin conservan su «+» de publicar.
- [x] `contribute-sheet` con la gráfica nueva: hueco punteado delante de dos flyers, y debajo los mismos dos botones
  que «Manca una serata?» (`ContributeChoices`, 29/12; antes, uno rosa sobre el otro): «Segnala serata» en el par invertido
  (`--ev-primary`, como el «Segnala» de arriba, elegido el 29/12) y «Segnala locale» neutro. Los flyers salen de lo ya
  cargado (`CityEventsService.entries()`); si no hay, solo el hueco.
- [x] «+» en los días vacíos: el mismo panel con «Lunedì 21» y «Ancora nessuna serata. Sai dove si balla? Dillo a tutti.».
  Desde la pastilla: «Cosa manca?» y «Una serata, una scuola, un locale: dillo a tutti.»
- [x] `/le-tue-segnalazioni/nuova?giorno=2026-12-21`: el editor llega con el día puesto, solo si es una fecha válida y no
  pasada. El borrador de quien vuelve de Google manda sobre el parámetro.
- [x] `missing-night-card` con los dos botones, también en `/lista`.
- [x] Quitar `contribute-bar` de `/serate`. `ContributeBarState` se queda: lo usa el «+» de arriba.

### 7 · Cierre

**Código que se borra al terminar** (solo lo que deja de usarse; lo compartido se queda):
- [ ] En `/serate`: `app-date-range-chips`, `app-contribute-bar` y sus imports. Los componentes se quedan: los usan
  `/lista` y el mapa (si se decide quitar la barra también de `/lista`, entonces sí se borra `contribute-bar`).
- [ ] En `navbar.html`: el `@if (contributeBarPassed())` que cambia un botón por otro y la clase `.contribute-pill`, que
  sustituye la pieza que se transforma.
- [ ] La `NextNight` de arriba de la lista (su sitio pasa a flotar): lo que no use la versión flotante.
- [x] En `SwipeRow`, la columna de números de la derecha: borrada el 30/12, al pasar Capodanno a la fila nueva.
- [ ] CSS que quede sin selector en `serate`, `swipe-row.css` y `navbar.css` (buscar cada clase antes de borrarla).
- [ ] Tests de lo borrado; los de `/lista` y del mapa no se tocan.

**No romper** (comprobar uno por uno antes de mezclar):
- [ ] `/lista` y `/mappa` siguen filtrando por días con sus chips, y `?quando=` sigue funcionando en los dos.
- [x] Capodanno (`/capodanno-latino-milano`): el HTML del servidor lleva las mismas serate, enlaces, título y datos
  estructurados que la publicada (30/12).
- [ ] La página de la serata: «Chi ci va», precio y botones iguales.
- [ ] Las diez pantallas que leen `--bottom-inset`, con el menú visible y escondido.
- [ ] El mapa esconde el menú como hoy (`TabBarState`), sin pisarse con el del scroll.
- [x] El «+» de arriba en `/lista`, con la pieza nueva.
- [~] Natale: con `?stagione=natale` las luces cuelgan de la barra sobre Milano y Filtri, la tira se pega debajo y no tapan nada; sin él (o con fecha fuera), nada.
- [ ] Sin sesión: «Ci vado», ♥ y «Chi ci va» piden entrar como hoy (`PendingNight`), y al volver se completa.

- [ ] Tests nuevos: abrir/cerrar, recompensa una sola vez, tira (puntos, días vacíos, lista cortada), `?quando=`,
  `?giorno=`. Los de Capodanno, en `holidays.spec.ts`.
- [ ] Móvil real, con y sin sesión: swipe, mantener pulsado, scroll vertical sobre la fila abierta, última fila sobre la
  barra, menú que se esconde y vuelve, tema claro, «Riduci movimento».
- [ ] Teclado y lector de pantalla. Botones de 44 px como mínimo.
- [ ] Animaciones solo con `transform` / `scale` / `opacity`, y `animation` fuera de `@media` en el CSS (se rompe en la build).
- [ ] `pnpm build` sin avisos nuevos (inicial: aviso a 570 kB) y home prerenderizada idéntica a `main`.

## Decisiones pendientes (del usuario)

1. **¿Se quita la barra «Segnala» de `/serate`?** Propuesta: sí, con las tres entradas de la fase 6.
2. **¿Y la de `/lista`?** Propuesta: también, para que sean iguales.
3. **¿Esperamos a mezclar «Segnala»?** Propuesta: sí.
4. ~~«Altre date»~~ **Decidido el 20/12**: fuera. El móvil desliza las 3 semanas; desktop, flechas por semana (fase 3).
5. **Títulos de los días**: hoy se quedan fijos. Propuesta: que se quede fija solo la tira y no los títulos, para no
  ocupar dos franjas en el móvil.
6. **¿El menú flotante en toda la app o solo en `/serate`?** Propuesta: en toda, porque es el mismo menú. Va en su propia
  rama o al final, para no mezclarlo con la lista.
7. **Iconos sin nombre**: «Le tue serate» y «Tu» son los dos rosas y sin texto se reconocen peor. Propuesta: probarlo en el
  teléfono con alguien que no conozca la app antes de decidir.
8. ~~Color de «Ci vai»~~ **Decidido el 20/12: oro** (`#ffd166`, tinta `#1b1819`), entre rosa lleno, tinta de rosa, oro
  e invertido. Solo ese botón; la fila cálida, el ✓ y la tarjeta «Ci vai» no cambian.

9. ~~Titular en el móvil~~ **Decidido el 20/12**: solo para el lector de pantalla; en desktop se ve (fase 3).

Sin respuesta todavía (20/12): no dar por hecha ninguna propuesta.

## Qué tiene de ejemplo el prototipo

Los «ci vanno», los ♥, los nombres y las iniciales. Los enlaces de «Segnala», «Apri la serata» y Filtri no llevan a
ningún sitio. Las propiedades del canvas (`theme`, `going`, `stagione`…) son para probar, no para la app. Serate, flyers, horas y precios son los reales del 20/12, las 21 de las 3 semanas.

**Visto en los datos reales**: «Gran Galà di Capodanno» (Encanto, 31/12) tiene el flyer de «Party Natalizio» del 20/12.
Es un dato que corregir en la serata, no en este diseño.

### Mapa en móvil y hojas (21/12)

- El mapa y su hoja llegan al pie de la pantalla, por debajo de la píldora del menú: la hoja la rellena por dentro (`pb-(--bottom-inset)`), sin la franja de fondo vacía alrededor de la píldora.
- `--map-inset-*` se miden desde un `effect` sobre los `viewChild` (antes una vez en `ngAfterViewInit`): al cargar `/mappa` directamente a veces se quedaban en 0, y «Intorno a me» y la atribución caían bajo la hoja.
- La línea de arrastre está a 6 px del borde en todas las hojas (mapa, Sheet, Filtri, asistentes, confirmación), igual en todas: 40×5, `--ev-edge`.
- Las tarjetas de la hoja del mapa (NightSummary) tienen el local en su propia línea y más aire (`py-2`, `min-h-20`). Sin precio conocido no se dice nada, y la línea de precio desaparece si tampoco va nadie.
- Barras de botones fijas (`.ev-dock`, styles.css): detalle de evento, editor, «Le mie serate», proponer local, solicitud de organizador. Llegan al pie de la pantalla por detrás de la píldora, con su propio relleno (`--dock-pb` + `--bottom-inset`), y la página que tiene una deja de reservar su hueco abajo (`:has(.ev-dock)`). En la capa components: las utilidades de cada página (`@5xl:static`, `@5xl:p-0`) siguen mandando.
- La barra de abajo no se escondía en `/serate` después de tocar una pestaña (p. ej. desde la landing): el enlace tocado se quedaba con el foco y `.tab-bar-away:not(:focus-within)` la mantenía a la vista. Ahora solo la trae de vuelta el foco de teclado (`:has(:focus-visible)`).
- Swipe en las filas: con `--row-wash: transparent` (opción B) la capa de debajo se veía a través de toda la tarjeta (la fila entera crema/marino o rosa). Ahora las filas llevan el propio velo (`--day-veil`), opaco e igual a la vista; y «Ci vado» se revela en el dorado de su botón (`--ev-go` / `--ev-on-go`) en las filas v2, no en `--ev-primary`.
- La capa del swipe se recorta al hueco que deja la tarjeta más la curva de su esquina (`goClip`/`likeClip`, `clip-path`), y al soltar se cierra con la misma curva que la tarjeta: debajo de ella no queda nada, así que en el móvil ya no asoma una línea de 1 px de su color por el borde de la tarjeta (que se pinta en su propia capa mientras se mueve).
- Orden «popolari» estable durante la visita (`NightsList.rankOf`): ordena por los contadores con los que cada serata llegó, no por los vivos. Un «Ci vado» o un ♥ ya no lleva la serata a lo alto del día, fuera de la vista y sin saber dónde ha ido; la tarjeta muestra el contador nuevo, y en la próxima visita ya aparece en su puesto. Vale también para /lista.
- «Portami lì» y «Apri la serata» (pie de la tarjeta abierta) en el color del texto (`.foot`); «Portami lì» lleva su señal de giro (`DIRECTIONS_PATH`, icons.ts) en el verde agua del local (`--ev-place`). Antes era una flecha que en pequeño se confundía con el avión de «Invita amici»; el mismo dibujo va en las dos tarjetas del mapa y en las páginas de la serata y del local.
