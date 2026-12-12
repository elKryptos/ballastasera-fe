# Tema Natale: cómo quitarlo

El tema se apaga solo el 7 de enero y vuelve solo el 1 de diciembre (`SEASONS` en `season.service.ts`).
Este documento es para cuando quieras **eliminarlo del código del todo**.

Si solo quieres que no se vea este año, sin tocar código: quita la línea
`{ season: 'natale', start: [11, 1], end: [0, 6] },` de `SEASONS` (paso 2.1) y despliega. Todo lo demás
queda inerte.

Después de quitarlo, busca `natale`, `Natale`, `season-snow` y `NataleSnow` en `src/`: no debe quedar
nada. Luego `ng build` y `ng test`.

---

## 1. Archivos que se borran enteros

| Archivo | Qué es |
|---|---|
| `src/season-natale.css` | Todos los estilos: paleta, nieve, luces, aislamiento de páginas, pausa con `data-snow` |
| `src/app/shared/season/natale.ts` | Los componentes `NataleSnow` (`app-natale-snow`) y `NataleLights` (`app-natale-lights`) |

`src/app/core/services/season.service.spec.ts` **no se borra entero**: también prueba Halloween. Solo se
quita el test de Natale (paso 2.1).

## 2. Archivos donde se quitan trozos

### 2.1 `src/app/core/services/season.service.ts` (compartido con Halloween, cuidado)

Quitar:
- En el tipo, `| 'natale'`: queda `type Season = 'halloween';`.
- La entrada `{ season: 'natale', start: [11, 1], end: [0, 6] },` de `SEASONS`.
- `const SNOW_KEY = 'ballastasera.snow';`.
- `readonly natale = computed(...)`, `snowOff`, `snowing`.
- En `afterNextRender`, la línea `if (season === 'natale') this.applySnow(readSnowOff());`.
- Los métodos `toggleSnow()` y `applySnow()`.
- La función `readSnowOff()` del final.
- En los comentarios, las menciones a Natale, a `season-natale.css` y a `?stagione=natale`.

**Se puede dejar** el cálculo que cruza el fin de año dentro de `seasonOf` (el `first <= last ? ... : ...`):
es genérico y no estorba. Si lo quitas, quita también el test de Natale en `season.service.spec.ts` (el
que prueba 30/11, 1/12, 31/12, 1/1, 6/1 y 7/1).

### 2.2 `src/styles.css`

Quitar estas dos líneas, debajo del import de Halloween:
```css
/* Natale's, inert outside <html data-season="natale">. */
@import './season-natale.css';
```

### 2.3 `src/app/shared/navbar/navbar.html`

- En el SVG del logo, los 4 elementos con `class="season-natale"` (el gorro: cono, su sombra, la franja y el pompón),
  con su comentario `<!-- Natale only ... -->`.
- La clase `brand-drop` de la gota del logo puede quedarse: sin `season-natale.css` no hace nada
  (o quítala junto con su comentario).
- Dentro de `header.mobile-bar`: el bloque `@if (natale()) { <app-natale-snow class="season-snow-bar" [count]="14" /> }`.
- En el rail: `@if (natale()) { <app-natale-snow [count]="24" /> }`.
- En el rail: `@if (natale()) { <app-natale-lights class="rail-hide -mx-3.5 -my-1" /> }`.

### 2.4 `src/app/shared/navbar/navbar.ts`

- `import { NataleLights, NataleSnow, injectNataleLed } from '../season/natale';`.
- En el constructor, `injectNataleLed();` y su comentario (el LED del logo).
- `NataleSnow` y `NataleLights` en `imports`.
- `protected readonly natale = this.seasonService.natale;` y su comentario.

### 2.5 `src/app/shared/navbar/nav-menu/nav-menu.html`

- El botón «Neve» entero: `@if (natale()) { <button ... aria-label="Neve" ...> ... </button> }` y su comentario.
- **Opcional:** el `<ng-template #switchKnob>` se creó para que el interruptor del tema y el de Neve
  compartieran el mismo knob. Si quitas Neve, puede quedarse como está (funciona igual) o puedes volver a
  poner su contenido (los dos `<span>` del track y el knob) dentro del botón del tema, en lugar de
  `<ng-container *ngTemplateOutlet="switchKnob" />`.

### 2.6 `src/app/shared/navbar/nav-menu/nav-menu.ts`

- `protected readonly natale`, `protected readonly snowing` y el método `toggleSnow()`.
- **Opcional:** `private readonly season = inject(SeasonService);` se añadió para compartirlo. Se puede
  dejar, o volver a `protected readonly halloween = inject(SeasonService).halloween;`.

### 2.7 `src/app/features/serate/serate.html` / `serate.ts`

- HTML: `@if (natale()) { <app-natale-snow class="season-snow-page" [count]="50" /> }` antes de `<main>`.
- HTML: `@if (natale()) { <app-natale-lights class="-mx-4 -mt-4 md:hidden" /> }` antes del `<h1>`.
- TS: los imports de `SeasonService` y de `NataleLights, NataleSnow`, los dos en `imports` y
  `protected readonly natale = inject(SeasonService).natale;`.

### 2.8 `src/app/features/event-list/event-list.html` / `event-list.ts` (/lista)

- HTML: `@if (natale()) { <app-natale-snow class="season-snow-page" [count]="50" /> }` antes de `<main>`.
- TS: el import de `SeasonService` y de `NataleSnow` (solo la nieve: sin luces, su cabecera es la barra de la mapa),
  `NataleSnow` en `imports` y `protected readonly natale = inject(SeasonService).natale;`.

### 2.9 `src/app/features/landing/landing.html` / `landing.ts`

- HTML: `@if (natale()) { <app-natale-snow class="season-snow-page [--snow-z:1]" [count]="50" /> }`
  debajo de `.glow` y `.grain`.
- HTML: `@if (natale()) { <app-natale-lights class="absolute inset-x-0 top-(--header-h) md:hidden" /> }`
  al principio de `<div class="page ...">`, con su comentario.
- TS: los imports de `SeasonService` y de `NataleLights, NataleSnow`, los dos en `imports` y
  `protected readonly natale = inject(SeasonService).natale;`.

## 3. Lo que no hay que tocar

- `src/season-halloween.css`, `src/app/shared/season/halloween.ts`, `DateRangeChips`: son de Halloween.
- El flag `seasonalThemes` en los `environment*.ts`: lo usan todas las temporadas.
- La tarjeta de Capodanno de la landing (`holidays()`): ya existía antes del tema, no es parte de él.

## 4. En el navegador de los usuarios

Quien paró la nieve tiene `ballastasera.snow = off` en localStorage. Sin el código no hace nada; no hace
falta limpiarlo.
