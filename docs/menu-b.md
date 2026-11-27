# Menú B: barra abajo, tab Tu y Serate por días

Fecha: 27/11/2026 · Rama `feature/menu-b` (desde `main`), **sin flag**: el menú nuevo reemplaza al viejo, sin
convivir. Merge cuando esté probado. Backend: nada nuevo (ver «Datos»).

Canvas: «ballastasera · Menu rivisto» (https://claude.ai/artifact/3U26LCx6NFYyhnVrPQNMDQ), sección «Menu 2.0 ·
proposta B (scelta)» y «Serate · come gestire Ci vado…» (la Prova del swipe es la versión final).

Convención: `[ ]` no empezado · `[~]` escrito y compila · `[x]` probado en el navegador.

## ▶ Dónde lo dejamos (27/11, sesión cortada por el límite de uso)

Commits en `feature/menu-b` (sin push): `a12c3aa` fuera /menu · `735363e` barra abajo + /tu · `0acd7c5` Serate (/serate) ·
`ac3e51d` mapa (chip Scuole, cards compactas, barra oculta con card abierta) · `09da5e8` swipe en Serate.
**Nada se ha visto todavía en el navegador.** `environment.ts` tiene un cambio local del usuario (`social: true`) que
nunca se incluye en los commits.

**Hecho después (27/11):** la fila del swipe igualada a la Prova del canvas (colores sólidos debajo, crema y fucsia;
marcas ✓ crema, ♥ fucsia y «Cerco qualcuno» ámbar en el flyer; destellos oro/rosa; se hunde al mantener; 4 líneas de
texto; los chips dentro de la tarjeta). `SwipeRow` lleva su propio `injectPartnerMark` y pinta `GoingChips` dentro;
`NightSummary` queda solo para el carrusel del mapa.

**Después:** fase 5 (punto en el tab Tu), el toast «Lo sai? Dalla lista basta scorrere», y probar todo en el móvil
(ver «Qué probar» abajo). Al final, comparar la home prerenderizada con `main` otra vez y merge cuando el usuario diga.

**Qué probar en el móvil:** barra abajo y header (el «+» solo con organizador/admin), /tu en las 4 variantes (usuario sin
solicitud, en revisión, rechazada, organizador/admin), Serate (Filtri con ciudad/km/orden, días compartidos con el mapa,
«Ci vai» arriba, «Stasera è tranquilla»), /lista desde Mappa | Lista (sin cambios), mapa (chip Scuole, carrusel de 64px
encima de la barra, la barra se esconde con una serata abierta), swipe (scroll vertical suave, umbral 90px, mantener
pulsado sin menú del navegador, chips deslizables, la sbirciata solo las primeras visitas), y que las barras sticky
(serata, formularios, «Salva») queden encima de la barra de abajo.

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
| M8 | Amigos en la lista | Solo el número («48 ci vanno»). Nombres solo en la card «Ci vai» de arriba y en la página de la serata (`friends-going`, una serata) |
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
   su número a la derecha, las marcas en el flyer con pop, coriandoli y el corazón que explota; con «Riduci movimento»
   nada se mueve. Después de Ci vado, `GoingChips`: Cerco qualcuno (`injectPartnerMark`, el mismo de la página de la
   serata), Invita (la `InviteSheet` de la serata), Condividi (`injectPageShare`, ahora acepta una ruta), y los
   pasajes apagados con «Presto». Toast «Ci vai! Ci vanno anche…» (`friends-going` de esa serata). La sbirciata y la
   pastilla: `SwipeCoach` (localStorage, máx. 3 visitas). Teclado y lector de pantalla: los mismos tres botones bajo
   cada fila, visibles al enfocarlos. «Vedi sulla mappa» y la página de la serata comparten
   `MapViewStateService.showEvent`. Compila y pasan los tests; **falta probarlo en un móvil**. Sin hacer: el toast
   «Lo sai? Dalla lista basta scorrere» en la página de la serata (punto 4 de «Come lo scoprono»).
5. `[ ]` **Punto en Tu** cuando la solicitud de organizador se aprueba o se rechaza.

## Datos (sin BE nuevo)

- Serate y Mappa: `GET /rest/events`, como hoy.
- Card «Ci vai» y número de Le tue serate: `GET /users/me/attendance?past=false&limit=1` (`items[0]`, `total`);
  sus amigos: `GET /events/{id}/friends-going`.
- Tu: `@user · N amici` con el `total` de `GET /users/me/friends?limit=1`; la solicitud: `GET /organizer-requests/me`.

## A tener en cuenta

- **SEO de la home**: la landing va dentro de `NavLayout` (con `navbarAuth`), así que la barra nueva sale en ella.
  Comparar la home prerenderizada con `main` al terminar la fase 1.
- **Vice City** termina el 30/11 (`docs/eliminar-vice-city.md`): el header nuevo conserva sus ganchos hasta entonces.
- Páginas nuevas: añadir su host a las listas de tokens `--ev` de `styles.css` (dark y light).
