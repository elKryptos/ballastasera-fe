# App Android e iOS con Capacitor

Fecha: 12/12/2026 · Aún sin rama (cuando empecemos: `feature/capacitor` desde `main`).

Convención: `[ ]` no empezado · `[~]` escrito y compila · `[x]` probado en el dispositivo.

## Decisión

- **Capacitor**, no TWA (ya probada, no gustó) ni Flutter (sería reescribir todo y mantener dos códigos: la web
  tiene que seguir en Angular por el SEO de la home y de `/evento/:id`).
- **Un solo código.** Todo sale de `src/`; la app es otra configuración de build. Lo único nuevo en el repo:
  `capacitor.config.ts` y las carpetas nativas `android/` e `ios/` (generadas, se versionan).
- **La web no cambia:** `pnpm run deploy` / `deploy:staging` con wrangler, igual que hoy, con SSR y prerender.
- **La app lleva el código dentro** (no `server.url` apuntando a `ballastasera.it`): Apple rechaza las apps que
  solo cargan una web remota (guideline 4.2) y así funciona también sin conexión al abrir.

```
Web:  pnpm run build          → dist/        → wrangler deploy      (como siempre)
App:  pnpm run build:mobile   → dist-mobile/ → pnpm exec cap sync  → Android Studio / Xcode
```

## Por qué encaja

- El JWT va en localStorage y viaja como `Authorization: Bearer` (`auth.interceptor.ts`), no en cookies: en el
  WebView no hay problemas de cookies entre dominios.
- `environment.apiUrl` es absoluta (`https://api.ballastasera.it`).
- Casi todo se pinta en el navegador (`app.routes.server.ts`, `'**': RenderMode.Client`); el SSR es solo para
  SEO y previsualizaciones de enlaces, que en la app no hacen falta.
- MapLibre/Leaflet, Transloco, temas, temporadas y feature flags funcionan igual en un WebView.

---

## Fase 1 · Build `mobile` y esqueleto (solo FE)

- [ ] `angular.json`: configuración `mobile` (y `development-mobile` para `ng serve`):
  - `outputMode: "static"`, `server: false`, `ssr: false` → SPA pura, sin prerender.
  - sin `serviceWorker` (en la app no aporta nada).
  - `outputPath: "dist-mobile"`.
  - `fileReplacements` → `src/environments/environment.mobile.ts` (sus propios flags; `isMobileApp: true`).
  - `index: "src/index.mobile.html"`: un `index.html` propio para la app, con
    `viewport-fit=cover` (para las safe areas). **No tocar `src/index.html`**: es el head de la home (SEO).
- [ ] Scripts en `package.json`: `build:mobile`, `cap:sync`, `cap:android`, `cap:ios`.
- [ ] `pnpm add @capacitor/core` + `pnpm add -D @capacitor/cli`, `pnpm exec cap init`
  (appId `it.ballastasera.app`, appName `Ballastasera`, `webDir: dist-mobile/browser`).
- [ ] `pnpm add @capacitor/android @capacitor/ios`, `pnpm exec cap add android` (iOS más tarde, necesita Mac).
- [ ] `.gitignore`: `dist-mobile/`, y lo que Capacitor ya ignora dentro de `android/`.
- [ ] Comprobar que `provideClientHydration` no molesta sin SSR (no debería: arranca normal).
- [ ] Primera prueba en el emulador / móvil Android: la app abre, navega, se ve el mapa (sin login aún).

## Fase 2 · Lo que en el WebView se rompe (solo FE)

- [ ] **Enlaces para compartir**: hoy salen `https://localhost/...` en la app. Usar `ORIGIN` de `seo.service.ts`:
  - `core/utils/page-share.ts:43` (`window.location.href`)
  - `features/event-details/event-details.ts:288` (`document.location.origin`)
  - `features/event-details/event-details.ts:440` (el `.ics` con `window.location.href`)
- [ ] **Descargas** (`<a download>` + `createObjectURL` no funcionan en el WebView) → `@capacitor/filesystem` +
  `@capacitor/share`:
  - el `.ics` de la serata (`event-details.ts:442`)
  - la tarjeta del perfil (`my-profile/share-sheet/share-sheet.ts:93`)
  - `admin/social-posts` (solo admin: puede quedarse solo en la web).
- [ ] **Compartir** → `@capacitor/share` en la app, `navigator.share` en la web (`page-share.ts`).
- [ ] **Geolocalización** → `@capacitor/geolocation` en la app (`user-location.service.ts:68`), con permisos en
  `AndroidManifest.xml` e `Info.plist`.
- [ ] **Aviso de instalar la PWA**: ocultarlo en la app (`install-prompt.service.ts`, `config/pwa.ts`).
- [ ] **Enlaces externos** (`target="_blank"`, WhatsApp, Instagram, mailto, tel): que abran la app/navegador del
  sistema y no dentro del WebView (`@capacitor/browser` o `@capacitor/app-launcher`).
- [ ] Un servicio `Platform` (`Capacitor.isNativePlatform()`) para todos estos `if`.

## Fase 3 · Que se sienta app (solo FE)

- [ ] **Safe areas**: notch arriba, barra inferior del Menú B abajo (`--bottom-inset` en `styles.css` ya usa
  `env(safe-area-inset-bottom)`; falta el de arriba en el header).
- [ ] **Botón atrás de Android** (`@capacitor/app`, `backButton`) → `injectGoBack` de `core/routing/go-back.ts`;
  en la raíz, salir de la app.
- [ ] **Status bar** con el color del tema claro/oscuro (y del tema de temporada) → `@capacitor/status-bar`.
- [ ] **Splash e iconos** → `@capacitor/splash-screen` + `@capacitor/assets` desde el logo.
- [ ] Quitar «cosas de web»: rebote del scroll, selección de texto en botones, resaltado al tocar
  (`-webkit-tap-highlight-color`, `user-select`, `overscroll-behavior`).
- [ ] Pantalla sin conexión decente (hoy la API falla sin aviso claro).
- [ ] Haptics en «Ci vado» con `@capacitor/haptics` (hoy `navigator.vibrate`, que en iOS no existe).

## Fase 4 · Login y cuenta (BE + FE) — imprescindible para publicar

El backend **lo cambia el usuario** (no tocar `ballastasera-be`); aquí solo lo que hace falta.

- [ ] **Login con Google nativo.** Google bloquea OAuth dentro de un WebView (`disallowed_useragent`), y hoy
  `auth.service.ts:51` hace `window.location.href` hacia el backend.
  - FE: plugin de Google Sign-In nativo (p. ej. `@capgo/capacitor-social-login`) → obtiene un `idToken`.
  - BE: endpoint nuevo, p. ej. `POST /auth/google/mobile { idToken }`: verifica el token con Google (audiencias:
    client IDs de Android e iOS), crea/busca el usuario igual que `OAuth2LoginSuccessHandler` y devuelve el
    mismo JWT. El FE lo guarda con `AuthService.setToken()` como en `/oauth2/callback`.
  - Google Cloud Console: client IDs de Android (con el SHA-1 del keystore de firma, el de debug y el de Play) e iOS.
- [ ] **Sign in with Apple** (obligatorio en iOS si hay login de Google, guideline 4.8).
  - BE: `POST /auth/apple/mobile { identityToken }`, verificado con las claves públicas de Apple. Ojo: Apple
    puede dar un email oculto (`@privaterelay.appleid.com`) y el nombre solo la primera vez.
  - Solo hace falta para iOS: puede esperar a la fase 6.
- [ ] **CORS en el BE**: aceptar los orígenes `https://localhost` (Android) y `capacitor://localhost` (iOS).
- [ ] **Borrar la cuenta desde la app** (obligatorio en Apple 5.1.1(v) y en Google Play; hoy **no existe**):
  - BE: `DELETE /rest/users/me` (¿qué pasa con sus serate, organizador, amigos, «Ci vado»?).
  - FE: opción en `/account` con confirmación. Google Play pide además una URL web para pedir el borrado.
- [ ] **Política de privacidad** pública (URL) y la ficha de «Seguridad de los datos» (Play) / «Privacy
  Nutrition Label» (Apple).

## Fase 5 · Publicar en Android

- [ ] Cuenta de Google Play Console (25 $ una vez). Si es cuenta personal nueva: test cerrado con 12 testers
  durante 14 días antes de poder publicar en producción.
- [ ] Keystore de firma (guardarlo bien, fuera del repo) + Play App Signing.
- [ ] Ficha: textos en italiano (tono «lo faccio io»), capturas, icono, gráfico destacado.
- [ ] **App Links**: `public/.well-known/assetlinks.json` (lo sirve el mismo wrangler) para que
  `ballastasera.it/evento/123` y `ballastasera.it/@nombre` abran la app → `@capacitor/app` `appUrlOpen` →
  `router.navigateByUrl`. Comprobar que el worker (`server.ts`) lo sirve tal cual y con `application/json`.

## Fase 6 · iOS

- [ ] Mac con Xcode, o compilar en la nube (Codemagic, GitHub Actions con runner macOS). Desde Windows no se puede.
- [ ] Apple Developer Program (99 $ al año).
- [ ] `pnpm exec cap add ios`, permisos en `Info.plist`, Sign in with Apple (fase 4).
- [ ] **Universal Links**: `public/.well-known/apple-app-site-association` (sin extensión, `application/json`).
- [ ] Revisar contra la 4.2 antes de enviar: que haya push (fase 7), compartir nativo, sin aviso de PWA, sin
  rebote de web.

## Fase 7 · Notificaciones push (BE + FE)

Lo que más valor nativo da (y lo que más convence a Apple). Encaja con la campanita que ya existe
(`notifications.service.ts`: `NEW_FOLLOWER`, `NEW_FRIEND`, `INVITE`).

- [ ] FE: `@capacitor/push-notifications`, pedir permiso en un momento con sentido (no al abrir), mandar el token.
- [ ] BE: guardar tokens por usuario/dispositivo (`POST/DELETE /rest/users/me/devices`), enviar con Firebase Cloud
  Messaging (FCM sirve también para iOS con la clave APNs).
- [ ] Al tocar la notificación, abrir la pantalla que toca (amigo, invitación, serata).
- [ ] ¿Avisar de serate nuevas en tu ciudad? (decisión de producto).

## Después

- **Live updates** (Capgo o Appflow): cambios de JS/CSS sin pasar por la tienda. Decidir si compensa.
- **Compatibilidad de la API**: habrá apps viejas instaladas; un cambio que rompa la API rompe esas apps.
  Mandar la versión de la app en una cabecera y, si hace falta, un «actualiza la app» forzado.
- **Temporadas y flags**: la app los lleva dentro del build; un flag cambiado en `environment.ts` no llega a la app
  hasta la próxima versión (o live update).

## Decisiones pendientes del usuario

- appId definitivo (`it.ballastasera.app`?) y nombre en la tienda.
- ¿Cuenta de Play personal o de empresa? (la de empresa evita el test de 12 testers).
- ¿Qué pasa con los datos al borrar una cuenta?
- ¿Mac propio o build en la nube para iOS?
- ¿Live updates sí o no?
