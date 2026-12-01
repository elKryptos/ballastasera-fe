# Menú B: barra abajo, tab Tu y Serate por días

Fecha: 27/11/2026 · Rama `feature/menu-b` (desde `main`), **sin flag**: el menú nuevo reemplaza al viejo, sin
convivir. Merge cuando esté probado. Backend: nada nuevo (ver «Datos»).

Canvas: «ballastasera · Menu rivisto» (https://claude.ai/artifact/3U26LCx6NFYyhnVrPQNMDQ), sección «Menu 2.0 ·
proposta B (scelta)» y «Serate · come gestire Ci vado…» (la Prova del swipe es la versión final).

Convención: `[ ]` no empezado · `[~]` escrito y compila · `[x]` probado en el navegador.

## ▶ Dónde lo dejamos (28/11, noche)

Rama `feature/menu-b`, **32 commits sin push** (contando este del plan). Compila, la build de producción sale sin
avisos (inicial 551 kB, aviso subido a 560 kB) y pasan 353/354 tests (solo falla `app.spec.ts`, lo de Transloco de
siempre). `environment.ts` tiene un cambio local del usuario (`social: true`) que nunca entra en los commits
(`git add -A -- . ':!src/environments/environment.ts'`).

**Hecho el 28/11** (detalle en cada sección de abajo):
- Fase 5 (punto en Tu, toast «Lo sai?») y la limpieza de toda la rama («Limpieza (28/11)»).
- Serate: tocar abre la serata; mantener pulsado abre el menú a los 0,5 s con el dedo aún abajo; LIVE como la
  lista del mapa; un solo verde (`--ev-partner`); el borde de la fila ya no se corta en las esquinas.
- «Chi ci va» desde la lista: tocando las caras o desde el menú; con el nombre de la serata y el local, alto según
  la gente, filas grises solo si el VPS tarda; se reabre al volver de un perfil (`reopenAttendees`).
- «Cerco qualcuno» explicado: la hoja de confirmación cada vez, también con perfil privado («Accendilo lo stesso»).
- Deslizar hacia abajo para cerrar: el menú, los Filtri, «Chi ci va» y todas las `app-sheet`; sin el salto feo al
  abrir o cerrar.
- Las caras (M8): hasta 4 encima del ✓ y «+N», la primera encima; la tuya la primera en cuanto vas.
- Ci vado/Mi piace desde la página de la serata se ven en las listas al volver (`EventEngagementService`).
- Desktop: la barra de abajo ya no sale; en el admin, «Nuova serata» junto al título.

**Backend:** `AVATAR_PREVIEW_LIMIT = 4` (`EventAttendanceServiceImpl.java:31`) hecho y desplegado en el VPS por
el usuario (01/12). Sin verlo aún con datos reales: en prod ninguna serata pasa de 2 que van; se comprueba con una
de 4 o más (o en local).

**Pendiente del usuario:**
- El **trailer** de Instagram va aparte, en `ballastasera-trailer-menu-b/` (fuera de este repo), con su
  `PLAN-menu-b.md`; falta elegir la música.

**Siguiente, en este orden:**
1. **Control de errores**: `/code-review` de la rama; probar en el móvil **con sesión** (lista de abajo); arreglar
   lo que salga.
2. Comparar otra vez la home prerenderizada con `main` (los dos con `build:staging`, head idéntico: `<title>`,
   metas, links, JSON-LD y el texto del body) y `pnpm build` de producción, mirando también los avisos.
3. Merge a `main` cuando el usuario lo diga (él hace el push).

**Qué probar en el móvil** (lo de sin sesión ya se vio en Chrome con emulación táctil; falta lo que pide sesión):
- Barra abajo y header (el «+» solo con organizador/admin); /tu en las 4 variantes (sin solicitud, en revisión,
  rechazada con su punto, organizador/admin).
- Serate: Filtri (ciudad, km, orden), días compartidos con el mapa, «Ci vai» arriba, «Stasera è tranquilla».
- Swipe: → Ci vado con el «Sblocco» (rayos, chispas, «CI VAI!», luego la fila cálida con su anillo) y los chips de colores, también en el tema claro; ← Mi piace; mantener pulsado; la sbirciata solo las primeras visitas.
- Después de Ci vado: tu cara la primera; «Cerco qualcuno» con su confirmación (perfil público y privado) y el
  punto verde; Invita; Condividi.
- «Chi ci va»: abrir a alguien, «Vedi il profilo», volver atrás → la lista otra vez (Serate y la página de la serata).
- Mapa (chip Scuole, carrusel encima de la barra, la barra se esconde con una serata abierta) y que las barras
  sticky (serata, formularios, «Salva») queden encima de la barra de abajo.
- Sin sesión: la misma barra; Amici y Le tue serate abren el login.

## Decisiones (27/11)

| # | Tema | Decisión |
|---|---|---|
| M1 | Navegación móvil | Barra abajo con 5 tabs: Serate (`/serate`), Mappa (`/mappa`), Amici (`/amici`, solo con el flag `social`), Le tue serate (`/le-tue-serate`), Tu (`/tu`). Sin hamburguesa ni drawer en móvil |
| M2 | Sin sesión | La misma barra. Amici y Le tue serate abren el login; Tu funciona sin sesión con «Accedi» en lugar del perfil |
| M3 | Header móvil | Logo al centro, campanita a la derecha (social). El «+» a la izquierda (→ Pubblica una serata) solo para organizadores y admin con `eventManagementPage`; para los demás el hueco queda vacío. Sin sesión, a la derecha el botón Accedi de siempre |
| M4 | Desktop | La sidebar se queda como rail, con Serate, Mappa, Scuole e locali y el resto de hoy (Gestione, tema, lengua) |
| M5 | `/menu` | Se borra (feature, flag `menuPage`, enlaces). Todo lo que iba a `/menu` va a `/serate` (`HOME_URL`), y `/menu` redirige ahí |
| M6 | Icono de Serate | No la luna (se confunde con el tema oscuro): una bola de discoteca, en la barra y en la rail |
| M7 | Tab Tu | Perfil · 5 tessere (Le tue serate, Trova amici, Scuole e locali, Impara a ballare, Playlist) · USER: «Organizza» con la card de la solicitud (la de hoy, `OrganizerMenuCard`) · organizador/admin: «Gestione» (Pubblica una serata, Serate pubblicate, Pannello admin) · Il tuo account, tema, lengua · caffè, Instagram, Esci |
| M8 | Quién va, en la lista | **Cambiado el 28/11 (usuario, canvas «Serate · righe, proposta»):** hasta 4 caras de 18px en la columna derecha, encima del ✓ (usuario, 28/11: «así queda claro»), y un «+N» con el resto como en la página de la serata (usuario, 28/11; N = goingCount − caras, el total real); la primera encima de las demás; nada si nadie muestra cara. Pide `AVATAR_PREVIEW_LIMIT = 4` en el BE (lo cambia el usuario); con 3 se ven 3. La tuya va primera en cuanto vas (usuario, 28/11: el backend manda las 3 primeras en decir Ci vado, así que el cuarto no se veía ni al pulsar ni tras recargar): `facesSeenBy` en las 4 listas (Serate, menú, Lista, card del mapa), solo para ti y solo con perfil público y «Chi ci va» a todos, como el resto la ve en la página de la serata. La cuarta línea solo con «Ci vai». LIVE: la pastilla de la lista del mapa junto a «dalle 20:30». Nombres solo en la card «Ci vai» de arriba y en la página de la serata |
| M9 | Ci vado / Mi piace | Como la Prova: deslizar → Ci vado, ← Mi piace, mantener pulsado para compartir/invitar |
| M11 | Dos listas (27/11) | **Serate** (`/serate`, el tab): compacta, por días, **más populares primero** (más «Ci vado»), toda la ciudad; Filtri solo con ciudad, distancia y orden. **Lista del mapa** (`/lista`, el «Lista» de Mappa | Lista): la de cards grandes, con todos los filtros del mapa. Los días se comparten entre mapa, Lista y Serate (`EventFiltersService.range`); estilos, tipo y precio no se aplican en Serate. La búsqueda es una sola, `shared/nights-list` (`NightsList`), que cada página provee con sus opciones |
| M10 | Código | Una sola fuente por cosa: los iconos de navegación en un componente, la lógica de tema/lengua/Gestione compartida entre rail y Tu. Lo que el drawer móvil deja sin uso se borra (closeDrawer, estilos `[data-mobile]`, araña de Halloween del drawer…) |

## Fases

1. `[~]` **Estructura**: borrar `/menu`; `NavIcon`; barra abajo y header nuevos en `Navbar`; página `/tu`; rail con
   Serate/Mappa/Scuole; quitar lo del drawer móvil; `--bottom-inset` para que las páginas y el mapa dejen sitio a
   la barra. Hecho el 27/11, compila y pasan los tests; **falta verlo en el navegador**.
   - El menú es uno solo, `shared/navbar/nav-menu` (`variant="rail"` en la sidebar de desktop, `"page"` en `/tu`):
     perfil, Organizza/Gestione, tema, lengua y pie son el mismo código; cambian solo los accesos (filas en la rail,
     tessere en Tu). Iconos: `shared/nav-icon`.
   - En el perfil, la segunda línea es `@usuario` (o el email si no tiene): el «N amici» del canvas no está, pediría
     una llamada más.
   - Las páginas no suman la barra a mano: `app-nav-layout > router-outlet ~ :not(app-map)` lleva
     `padding-bottom: var(--bottom-inset)`; lo que llena la pantalla usa `--page-h`; lo sticky/fijo abajo,
     `bottom-(--bottom-inset)`. El mapa se lo resta en su `<main>`.
   - `/menu` redirige a `/lista`. El script de `index.html` que abre `/menu` con sesión no se tocó (es la home): pasa
     por esa redirección.
2. `[~]` **Serate** (`/serate`, nueva): «Dove si balla stasera?», Filtri + días en una fila, card «Ci vai» arriba
   (`NextNight`: la próxima serata con ✓ entre las de la ciudad, sin llamada nueva; sus amigos con `friends-going`),
   cards compactas por día con «N ci vanno», «Stasera è tranquilla» con Tutte y nada esta noche. Compila y pasan los
   tests; **falta verlo en el navegador**. El ✓/♥ desde la card llega con el swipe (fase 4).
3. `[~]` **Mappa**: chip «Scuole» junto a Filtri en móvil (la capa «Scuole», que ya existía; su chip «Solo scuole» se
   quita ahí), carrusel compacto (cards de 64px, `shared/night-summary`, la misma card que Serate, con el día delante
   de la hora), y la barra de abajo se esconde con una serata o un lugar abiertos (`TabBarState`; el mapa ocupa su
   sitio con `--bottom-inset`). Compila y pasan los tests; **falta verlo en el navegador**.
4. `[~]` **Swipe** en Serate (la Prova): cada fila es un `SwipeRow` (→ Ci vado, ← Mi piace, umbral 90px con vibración
   corta en Android, mantener 0,5 s → `NightActions`: Condividi, Invita, Vedi sulla mappa, Apri la serata); ✓ y ♥ con
   su número a la derecha, las marcas en el flyer con pop, el «Sblocco» de Ci vado (canvas, nota «Ci vado · la ricompensa»: rayos, chispas, «CI VAI!», la fila queda cálida con un anillo rosa→oro y los chips llenos de color, 01/12) y el corazón que explota; con «Riduci movimento»
   nada se mueve. Después de Ci vado, `GoingChips`: Cerco qualcuno (`injectPartnerMark`, el mismo de la página de la
   serata), Invita (la `InviteSheet` de la serata), Condividi (`injectPageShare`, ahora acepta una ruta), y los
   pasajes apagados con «Presto». Toast «Ci vai! Ci vanno anche…» (`friends-going` de esa serata). La sbirciata y la
   pastilla: `SwipeCoach` (localStorage, máx. 3 visitas). Teclado y lector de pantalla: los mismos tres botones bajo
   cada fila, visibles al enfocarlos. «Vedi sulla mappa» y la página de la serata comparten
   `MapViewStateService.showEvent`. Compila y pasan los tests; **falta probarlo en un móvil**. El toast «Lo sai?» de
   la página de la serata (punto 4 de «Come lo scoprono») quedó con la fase 5.
   - Arreglado el 28/11 (lo vio el usuario en el móvil): tras deslizar o mantener pulsado, el móvil no manda click y
     el toque siguiente se perdía (ya no abría la serata); y el menú de mantener pulsado se abría bajo el dedo y el
     levantarlo lo cerraba (light dismiss del diálogo). Ahora la vibración avisa a los 0,5 s y el menú se abre al
     levantar el dedo. `swipe-row.spec.ts` cubre los dos.
   - Y con ratón (de ayer, 09da5e8): la fila capturaba el puntero al pulsar, así que el click caía en la tarjeta y no
     en el enlace. Ahora lo captura solo al empezar a arrastrar. Comprobado en Chrome (ratón y táctil). Las caras de
     quién va en la fila, en tamaño pequeño (`GoingFaces small`, 18px), para no agrandar la tarjeta.
5. `[~]` **Punto en Tu** (28/11): `OrganizerRequestsService.unseenRefusal`, una solicitud REJECTED o CANCELLED (por el
   admin) sin `acknowledgedAt`, enciende un punto rosa en el avatar del tab Tu (y «, novità sulla tua richiesta» para
   el lector de pantalla). La card «Organizza» la marca como vista (`acknowledge`, el BE lo acepta en REJECTED) en
   cuanto se muestra, y el punto se apaga; en desktop eso pasa en la rail. La aprobada no enciende el punto: ya lleva
   a `/benvenuto-organizzatore` desde cualquier página y la marca como vista ahí. La card nunca marca una aprobada
   (la rail podría enseñarla como de usuario un momento antes de que cambie el rol). Compila y pasan los tests;
   **falta verlo en el móvil** (rechazar una solicitud desde el admin con la app abierta).
   - Toast «Lo sai? Dalla lista basta scorrere» (`injectSwipeTip`, en `serate/swipe-coach.ts`): al guardarse un Ci vado
     en la página de la serata, una sola vez (localStorage `ballastasera.swipe-tip`), y nunca a quien ya deslizó una fila.

## Datos (sin BE nuevo)

- Serate y Mappa: `GET /rest/events`, como hoy.
- Card «Ci vai» y número de Le tue serate: `GET /users/me/attendance?past=false&limit=1` (`items[0]`, `total`);
  sus amigos: `GET /events/{id}/friends-going`.
- Tu: `@user · N amici` con el `total` de `GET /users/me/friends?limit=1`; la solicitud: `GET /organizer-requests/me`.

## «Cerco qualcuno», explicado (28/11)

Canvas «Serate · Cerco qualcuno, spiegato» (SerateCercoQualcuno). El chip de la fila ya no lo enciende al
primer toque:

- Encenderlo abre siempre `PartnerConfirm` (`features/serate/partner-confirm`): la fila del usuario como la
  ven en «Chi ci va», con el pallino verde, y qué hace (solo esta serata, se quita cuando quiera). «Sì, cerco
  qualcuno» / «Annulla». Apagarlo: un toque, sin hoja.
- Perfil privado: lo dice, lleva a `/il-tuo-account` y deja «Accendilo lo stesso» (queda guardado; se ve
  cuando el perfil sea público).
- Un solo verde: `--ev-partner` (mint de noche, `#0f766e` de día, para leerse como texto) en el chip, la
  marca del flyer y las palabras; el pallino sigue `--color-mint`. Antes, en Serate, eran amarillos.
- «Chi ci va» (`AttendeesSheet`): la leyenda «Il pallino verde: cerca qualcuno con cui ballare» si alguien lo
  tiene, y bajo su nombre «cerca qualcuno con cui ballare» en lugar del Instagram.
- La página de la serata no cambia: ya tiene el interruptor con su explicación al lado.
- Probado con tests (`going-chips.spec.ts`); **falta verlo en el móvil con sesión** (los chips salen tras Ci vado).

## «Chi ci va» desde la lista (28/11)

Canvas «Serate · chi ci va, dalla lista» (SerateChiCiVa). Con `dancerProfile`, como en la página de la serata:

- Las caras de la fila: una zona de 88×44 px (botón transparente, «Chi ci va: N persone») en la esquina de la
  parte alta de la fila, nunca sobre los chips de Ci vado. Deslizar y mantener pulsado desde ahí siguen siendo
  de la fila.
- Mantener pulsado: «Chi ci va» la primera acción de `NightActions`, con las caras y «N persone», si alguien va.
- Los dos abren `AttendeesSheet`, ahora en `shared/attendees-sheet/` (con `attendee-profile`): una sola en
  la página, que pide la gente solo al abrirse.
- Arreglado de paso: tras mantener pulsado, el móvil manda un click al enlace de la serata, y RouterLink navega
  aunque se le haga preventDefault; el menú se abría y la serata detrás. La fila para ese click en captura,
  antes de que llegue a nada (`swipe-row.ts`, el constructor). Probado en Chrome móvil.
- Volver de un perfil (usuario, 28/11): de «Chi ci va» a «Vedi il profilo» (`/persona/…`) y atrás, la página
  se rehace y la lista se perdía. Ahora la hoja marca su entrada del historial (`history.state.attendeesOf`,
  sin tocar la URL) al abrirse y la limpia al cerrarse; Serate y la página de la serata la reabren con
  `reopenAttendees` en cuanto tienen esa serata. Vuelve a la lista, no al perfil. Probado en Chrome (ida y
  vuelta del router; cerrada antes de salir, sigue cerrada).

## Limpieza (28/11)

Revisión de toda la rama contra `main` (reutilización, simplificación, eficiencia, altura). Hecho:

- La rail ya no se crea en móvil (`@if (!isMobile())` en navbar.html): el contenido proyectado se construía
  igual, y su card «Organizza», invisible, marcaba el rechazo como visto y apagaba el punto de Tu.
- `EventEngagementService` mueve él mismo los números de la caché de la ciudad (`CityEventsService`): las
  páginas ya no lo hacen a mano (mapa, Le tue serate, la serata, NightsList), y Amici «Stasera» y las
  serate de un perfil, que no lo hacían, ya cuadran.
- La barra de abajo: `flex md:hidden` en la plantilla, sin `display` en navbar.css (que, sin capa, le
  ganaba a Tailwind); altura `var(--bottom-inset)`.
- Compartido: `ANY_TAB` (nav-state), `app-live-badge` (las 4 pastillas LIVE), `nightPlace` (event-format),
  `goingWords` (going-faces), `injectSwipeTip` y el localStorage del coach en `core/utils/swipe-hints.ts`
  (la serata ya no importa de features/serate).
- `GoingFaces`: `beside` en lugar de `small` + `moreChip` + `!flex-none` + `w-10.5`; el host ya no es
  `flex-1` (lo pone quien lo quiere: la card del mapa).
- Fuera: `NightsList.loading`, `NightSummary.withDay`, el `onSaved` de `toggleLike`, comentarios del
  drawer; `friendsWho(…, allUpTo)` dice lo que hace; temporizadores de los bursts acotados; el coach ya no
  depende de cada tick de la lista.

Propuesto, sin hacer (más grande o cambia comportamiento):

- Gesto de la fila en una directiva (`swipeGesture`) y los bursts en un componente: swipe-row.ts mezcla
  gesto, vibración, recompensas y vista.
- `nav-menu` con un slot para «los accesos» en vez de `variant` (rail/page) en 315 líneas; tokens
  `--drawer-*` → `--menu-*` y sobre `app-nav-menu`, no sobre sus dos hosts.
- Serate y la lista del mapa repiten el selector de ciudad, error, vacío y «tante serate»: piezas
  compartidas junto a `shared/nights-list`; `selectCity` y el tema de Halloween en `NightsList`.
- SwipeRow y NightSummary dibujan casi la misma serata: componer una en la otra.
- «Cerco qualcuno»: una petición por fila con Ci vado (`injectPartnerMark`); lo ideal, que el BE lo
  mande con `getMyUpcomingGoingIds` (cambio de BE, sin tocar).
- NightsList recalcula filtros, distancias y grupos en cada tick de 30 s: separar lo que depende del
  reloj.
- `TabBarState.hideWhile(signal)` y `--bottom-inset` derivado de él (hoy el mapa lo lleva a mano en
  cuatro sitios); `InviteSheet` a shared/ (Serate la importa de event-details).
- El script de `index.html` aún manda a `/menu` (dos saltos): es la home, no se tocó.

## A tener en cuenta

- **SEO de la home**: la landing va dentro de `NavLayout` (con `navbarAuth`), así que la barra nueva sale en ella.
  Comparar la home prerenderizada con `main` al terminar la fase 1.
- Páginas nuevas: añadir su host a las listas de tokens `--ev` de `styles.css` (dark y light).
