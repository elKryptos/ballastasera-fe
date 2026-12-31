# «Ci vado» y «Cerco partner» en una sola llamada

Guía para hacerlo paso a paso. Estado: **por hacer** (escrita el 30/12/2026).

- **Backend:** un endpoint nuevo, `GET /rest/users/me/attendance/marks`. 5 archivos y 2 tests.
- **Frontend:** usarlo en `/serate`, `/lista` y Capodanno. Después del backend.

## Por qué

Hoy la app pregunta serata por serata con `GET /rest/events/{id}/attendance/me`:

| | Al cargar `/serate` | Al elegir una serata a la que vas (desktop) |
|---|---|---|
| Hoy | 1 llamada por cada «Ci vado» | 1 cada vez |
| Con `marks` | 1 en total | 0 |

Respuesta del endpoint nuevo, con todas las serate en curso o futuras a las que va el usuario:

```json
[{ "eventId": "2841f57b-56dc-4aeb-adab-2e67bf165c43", "lookingForPartner": true }]
```

No se añade el campo a `/me/attendance` porque `EventCardDto` lo comparten el mapa, los favoritos, el admin y los
organizadores, y porque `GET /users/{id}/attendance` usa el mismo `findMyAttendance`: mostraría la marca a otros.

## Backend (`ballastasera-be/ballastasera`)

Las rutas son desde `src/main/java/com/kryptosystems/ballastasera/`.

### 1. `models/dtos/AttendanceMarkDto.java` (archivo nuevo)

```java
package com.kryptosystems.ballastasera.models.dtos;

import java.util.UUID;

/** GET /users/me/attendance/marks: una serata a la que va el usuario logueado y si busca con quien bailar. */
public record AttendanceMarkDto(UUID eventId, boolean lookingForPartner) {
}
```

### 2. `repositories/EventAttendanceRepository.java`

Import:

```java
import com.kryptosystems.ballastasera.models.dtos.AttendanceMarkDto;
```

Método, por ejemplo después de `findUpcomingEventsIdsByUserId`:

```java
    /** Para /me/attendance/marks: las mismas serate que findUpcomingEventsIdsByUserId, sin paginar y solo con su marca
     * «Cerco qualcuno». Sin end_at, en curso = empezo despues de liveSince (now - EventTimingUtils.DEFAULT_DURATION). */
    @Query("""
            SELECT new com.kryptosystems.ballastasera.models.dtos.AttendanceMarkDto(a.id.eventId, a.lookingForPartner)
            FROM EventAttendance a JOIN a.event e
            WHERE a.id.userId = :userId AND e.status = :published
            AND (e.endAt > :now OR (e.endAt IS NULL AND e.startAt > :liveSince))
            """)
    List<AttendanceMarkDto> findUpcomingMarks(@Param("userId") UUID userId,
                                              @Param("published") EventStatus published,
                                              @Param("now") OffsetDateTime now,
                                              @Param("liveSince") OffsetDateTime liveSince);
```

### 3. `services/manager/UserActivityService.java`

Import:

```java
import com.kryptosystems.ballastasera.models.dtos.AttendanceMarkDto;
```

Método, después de `countMyAttendance`:

```java
    /** Todas las serate en curso o futuras a las que va, cada una con su marca «Cerco qualcuno». Solo para el
     * propio usuario: no se usa con las serate de otro. */
    List<AttendanceMarkDto> findMyAttendanceMarks(UUID userId);
```

### 4. `services/implementations/UserActivityServiceImpl.java`

Imports (el `static` va al final de todos):

```java
import com.kryptosystems.ballastasera.enums.EventStatus;
import com.kryptosystems.ballastasera.models.dtos.AttendanceMarkDto;
```

```java
import static com.kryptosystems.ballastasera.utilities.EventTimingUtils.DEFAULT_DURATION;
```

Método, después de `countMyAttendance`:

```java
    @Override
    public List<AttendanceMarkDto> findMyAttendanceMarks(UUID userId) {
        OffsetDateTime now = OffsetDateTime.now();
        return eventAttendanceRepository.findUpcomingMarks(userId, EventStatus.PUBLISHED, now, now.minus(DEFAULT_DURATION));
    }
```

### 5. `controllers/UsersController.java`

Import:

```java
import com.kryptosystems.ballastasera.models.dtos.AttendanceMarkDto;
```

Constante, debajo de `MY_ATTENDANCE`:

```java
    private static final String MY_ATTENDANCE_MARKS = "/me/attendance/marks";
```

Método, después de `findMyAttendance`:

```java
    /** Requiere estar autenticado. Las serate en curso o futuras a las que va, solo id y «Cerco qualcuno»: los ✓ y la
     * marca de las listas en una sola request, como /me/favorites/ids para los corazones. */
    @GetMapping(MY_ATTENDANCE_MARKS)
    public ResponseEntity<List<AttendanceMarkDto>> findMyAttendanceMarks(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(userActivityService.findMyAttendanceMarks(principal.getId()));
    }
```

`SecurityConfig` no se toca: `anyRequest().authenticated()` ya exige login en esta ruta. La base de datos tampoco: la
columna `looking_for_partner` ya existe.

### 6. Tests, en `src/test/.../controllers/InCommonIntegrationTest.java`

Import:

```java
import static org.hamcrest.Matchers.containsInAnyOrder;
```

Tests:

```java
    /** Una sin marca, una con marca y una empezada hace 2 horas (sin end_at dura 4). Ni las pasadas, ni las no
     * publicadas, ni las de otro. */
    @Test
    void myMarksListTheSerateNotOverYet() throws Exception {
        Users ana = createUser("Ana");
        Users luca = createUser("Luca");
        UUID plain = createEvent("Salsa al Tropical");
        UUID looking = createEvent("Bachata in Darsena");
        UUID live = createEventStartingIn("Kizomba in corso", "-2 hours");
        UUID over = createEventStartingIn("Bachata di ieri", "-1 days");
        UUID cancelled = createEvent("Annullata");
        attend(luca, plain);
        attendWith(luca, looking, "{ \"lookingForPartner\": true }");
        attend(luca, live);
        attend(luca, over);
        attend(luca, cancelled);
        jdbcTemplate.update("UPDATE events SET status = 'CANCELLED' WHERE id = ?", cancelled);
        attend(ana, createEvent("Solo di Ana"));

        mockMvc.perform(get("/rest/users/me/attendance/marks").with(as(luca)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].eventId").value(
                        containsInAnyOrder(plain.toString(), looking.toString(), live.toString())))
                .andExpect(jsonPath("$[?(@.lookingForPartner == true)].eventId").value(contains(looking.toString())));
    }

    @Test
    void myMarksNeedTheLogin() throws Exception {
        mockMvc.perform(get("/rest/users/me/attendance/marks")).andExpect(status().isUnauthorized());
    }
```

### 7. Probarlo

Con Docker Desktop abierto, desde `ballastasera-be/ballastasera` (PowerShell):

```powershell
.\mvnw.cmd test "-Dtest=InCommonIntegrationTest"   # 12 tests, unos 2 minutos
.\mvnw.cmd test                                    # todos, antes del commit
```

A mano, con la app en marcha y tu token: `GET http://localhost:8080/rest/users/me/attendance/marks`.

- [ ] Salen tus serate no terminadas, y solo esas.
- [ ] `lookingForPartner` es `true` donde tienes activo «Cerco partner».
- [ ] Sin token responde 401.

Este código ya se probó el 30/12/2026 en una copia del backend: compila y pasan los 12 tests de
`InCommonIntegrationTest`. El resto de los tests del backend no se ejecutó.

## Frontend (después del backend)

- [ ] `core/api/endpoints.ts`: añadir `/rest/users/me/attendance/marks`.
- [ ] `core/services/user-activity.service.ts`: pedir `marks` en lugar de `getMyUpcomingGoingIds()`, que hoy descarga
  las cards completas, página a página, solo para quedarse con los ids.
- [ ] `core/services/event-engagement.service.ts`, `syncAllGoing()`: con esa respuesta, rellenar los ✓ y pasar las
  marcas a `PartnerMarkService`.
- [ ] `core/services/partner-mark.service.ts`: no preguntar si la respuesta ya se sabe o está en camino. Al decir
  «Ci vado», la marca empieza apagada, sin preguntar.
- [ ] Tests: `/serate` con varios «Ci vado» no hace ninguna llamada a `/events/{id}/attendance/me`, ni al cargar ni al
  elegir otra serata.

`/attendance/me` se queda para la página de una serata abierta con un enlace directo. «Le tue serate» sigue usando
`/me/attendance` sin cambios.

## Orden de publicación

Primero el backend, después el frontend. El endpoint solo se añade, así que el frontend actual sigue funcionando.
