# Optimizaciones pendientes

Cada una con su porqué y sus pasos. La de «Ci vado» y «Cerco partner» tiene su propia guía:
[attendance-marks.md](attendance-marks.md).

## 1. La ciudad en la card de una serata (`cityId` en `EventCardDto`)

Estado: **por hacer** (escrita el 01/01/2027).

- **Backend:** un campo nuevo en la card. 2 archivos y 1 test.
- **Frontend:** volver a poner el aviso de la ciudad en las cards de «Le tue segnalazioni». Después del backend.

### Por qué

En «Le tue segnalazioni», la card de un local en espera avisa si su ciudad todavía no está abierta («Bari è in arrivo:
compare sulla mappa quando apriamo la città»). La de una serata solo dice «In revisione»: el aviso está en el formulario y
en la página de la serata, pero no en la lista, porque la card no trae la ciudad.

El 01/01/2027 se probó a pedir el detalle de cada serata en revisión solo para leerla (hasta 5 peticiones por visita,
`MAX_PENDING_SUBMISSIONS`) y se quitó: no compensaba. Con `cityId` en la card, el aviso sale sin ninguna petición por serata.

Se añade `cityId` y no `cityName`: `city` es LAZY, pero su id ya está en la propia serata, así que no hace falta otra
query ni tocar `findAllWithDetailsByIdIn`. Con el nombre habría que añadir `LEFT JOIN FETCH e.city`, o saldría una query
por ciudad. Los locales ya se comparan por `cityId`.

La card la comparten el mapa, las listas, los favoritos y el admin: todos recibirán el campo, que es solo un número.

### Backend (`ballastasera-be/ballastasera`)

Las rutas son desde `src/main/java/com/kryptosystems/ballastasera/`.

**1. `models/dtos/EventCardDto.java`**, debajo de `address`:

```java
    /** La ciudad de la serata: «Le tue segnalazioni» avisa si todavía está en arrivo (D21). */
    private Long cityId;
```

**2. `models/mappers/EventsMapper.java`**, en `toEventCardDto`, debajo de `venueName`:

```java
    // Solo el id: city es LAZY y su id ya está en el proxy, así que no hace falta otra query (con city.name sí).
    @Mapping(target = "cityId", source = "city.id")
```

**3. Test**, en `src/test/.../models/mappers/EventsMapperTest.java`. Import:

```java
import com.kryptosystems.ballastasera.models.entities.Cities;
```

```java
    @Test
    void aCardCarriesItsCity() {
        Cities city = new Cities();
        city.setId(7L);
        Events event = event();
        event.setCity(city);

        assertThat(mapper.toEventCardDto(event).getCityId()).isEqualTo(7L);
    }
```

**4. Probarlo**, desde `ballastasera-be/ballastasera` (PowerShell):

```powershell
.\mvnw.cmd test "-Dtest=EventsMapperTest"   # no necesita Docker
.\mvnw.cmd test                             # todos, con Docker Desktop abierto, antes del commit
```

- [ ] Las cards de «Le tue segnalazioni» traen `cityId`.
- [ ] En el log de SQL no aparece ninguna query nueva a `cities` al cargar el mapa o las listas.
- [ ] `docs/API.md` (backend): añadir `cityId` donde se describe la card.

Este código ya se probó el 01/01/2027 en una copia del backend: compila y pasan los 7 tests de `EventsMapperTest`. El
resto de los tests del backend no se ejecutó, ni se miró el log de SQL.

### Frontend (después del backend)

- [ ] `core/models/event.model.ts`, `EventCardDto`: añadir `cityId: number`.
- [ ] `features/event-management/managed-events/managed-events.ts`, como en `proposed-venues.ts` (con `inject(CitiesService)`
  en un campo `citiesService`, y los imports de `isOverAt` y `upcomingCityOf`):

  ```ts
  /** The cities in arrivo, for whoever proposed the nights. Failing to load, a card just says «In revisione». */
  private readonly upcomingCities = toSignal(
    this.proposing ? this.citiesService.getUpcomingOrNone() : of<CityDto[]>([]),
    { initialValue: [] },
  );

  /** The city in arrivo a waiting night is in (D21). */
  protected waitingCity(event: EventCardDto): string | null {
    if (!this.proposing || event.status !== 'PENDING' || isOverAt(event, this.now)) return null;
    return upcomingCityOf(this.upcomingCities(), event.cityId)?.name ?? null;
  }
  ```

- [ ] `managed-events.html`: `[waitingCity]="waitingCity(event)"` en `<app-managed-event-card>`.
- [ ] `managed-event-card.ts`: `readonly waitingCity = input<string | null>(null);` e importar `UpcomingCityNote`.
- [ ] `managed-event-card.html`, en la parte de `submitter`, debajo del estado:

  ```html
  @if (waitingCity(); as city) {
  <app-upcoming-city-note class="mt-0.5" [city]="city">la pubblichiamo quando apriamo la città.</app-upcoming-city-note>
  }
  ```

- [ ] Tests: la card muestra el aviso con `waitingCity`, y la lista **no** llama a `getManaged`.

### Orden de publicación

Primero el backend, después el frontend. El campo solo se añade, así que el frontend actual sigue funcionando. Al revés, el
aviso no saldría en las cards hasta publicar el backend.
