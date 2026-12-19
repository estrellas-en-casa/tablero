# Modelo de datos y publicación segura

Documento de la fase 0 del plan de mejora. Describe cómo guarda los datos la
app hoy, para poder cambiar el código sin perder los datos de la familia.
Todo vive en el dispositivo: no hay cuentas ni servidor con datos.

## Dónde se guarda cada cosa

| Qué | Dónde | Clave |
|---|---|---|
| Estado principal y eventos | `localStorage` | `fcal.v1` → JSON `{ "S": {...}, "EV": {...} }` |
| Fotos del carrusel | IndexedDB, base `fcal`, almacén `kv` | clave `photos`: lista de data URLs JPEG |
| Fotos (formato antiguo) | `localStorage` | `fcal.photos`: solo se lee para migrar a IndexedDB y se borra al guardar |
| Página del móvil (`movil.html`) | `localStorage` del móvil | `movil.names`, `movil.items`, `movil.who` |
| Modo demo (`?demo=1`) | claves separadas | `fcal.demo.v1`, `fcal.demo.photos`, IndexedDB `fcal-demo`, `movil.demo.*` |

La app instalada en la pantalla de inicio del iPad puede tener un
almacenamiento distinto del de Safari: instalar primero y meter los datos
después, o exportar la copia en Safari e importarla en la app instalada
(las fotos hay que volver a elegirlas, no van en la copia).

## Estado principal `S`

Al cargar, cada clave guardada sustituye a la de por defecto; las claves
nuevas que añada una versión futura no rompen datos antiguos, y las claves
desconocidas se conservan al guardar.

| Campo | Tipo | Qué es |
|---|---|---|
| `family` | texto | Nombre de la casa (cabecera) |
| `members` | lista | Miembros, máximo 6 en la interfaz; el primero es «Familia» y no se puede borrar |
| `notes` | texto | Nota escrita |
| `draw` | texto | Dibujo de la nota, data URL PNG (vacío si no hay) |
| `night` | booleano | Tema oscuro |
| `paper` | booleano | Carrusel de fotos tras 3 minutos sin tocar |
| `awake` | booleano | Reservado; la pantalla siempre encendida se pide con Wake Lock |
| `lunch` / `menu` | lista de 7 textos | Comida y cena por día, lunes = índice 0 |
| `tasks` | lista | Tareas |
| `done` | objeto | Tareas hechas hoy: `{ "AAAA-MM-DD": { idTarea: 1 } }`; al cambiar de día se conserva solo el día actual |
| `stars` | objeto | Estrellas por miembro: `{ idMiembro: número }` |
| `timers` | lista | Temporizadores en marcha |
| `rewards` | lista | Premios canjeables |
| `claims` | lista | Premios canjeados pendientes de entregar |
| `pin` | texto | PIN de padres de 4 cifras, en claro y solo en el dispositivo; vacío = aún no creado. **Nunca va en la copia de seguridad** |
| `extras` | lista | Extraescolares |
| `goals` | objeto | Meta elegida por miembro: `{ idMiembro: idPremio }` |
| `behavior` | lista | Historial privado de estrellas quitadas por comportamiento (v25); datos antiguos sin este campo cargan con lista vacía |

### Miembro

```json
{ "id": "m1", "name": "Nora", "color": "#c2446a", "face": "🦊" }
```

Los ids de ejemplo son `m0` (Familia), `m1`, `m2`, `m3`; los nuevos llevan
`m` + id único. Si un evento o tarea apunta a un miembro borrado, la app
usa el primero de la lista.

### Tarea

```json
{ "id": "t…", "member": "m1", "title": "Hacer la cama",
  "days": [0,1,2,3,4,5,6], "from": "", "to": "", "mins": 0 }
```

`days`: lunes = 0 … domingo = 6. `from`/`to`: ventana horaria opcional
`HH:MM` (ambas o ninguna). `mins`: minutos de cronómetro opcional.
Marcarla suma 1 estrella al miembro; desmarcarla la resta, salvo que ya
esté canjeada. Las tareas traídas del móvil pueden no llevar `mins`.
Las predefinidas de casa llevan además `preset` (`dientes`, `mesa`,
`cama`, `juguetes`, `leer`, `ropa`, `plegar`); la de `mesa` muestra
«Preparar la mesa» o «Quitar la mesa» alternando por día y entre
hermanos, calculado desde la fecha sin guardar nada más. Las de Papá y
Mamá con los niños llevan `preset` `padre-*` y `withKid` con el id del
niño: el título («Leer con Nora») se calcula con el nombre actual.
Quitar una tarea desde Ajustes no borra estrellas ni canjes; si estaba
hecha ese día se apunta en `removedDone[fecha]` y al volver a ponerla
el mismo día vuelve marcada, sin ganar otra estrella.

### Premio y canje

```json
{ "id": "r…", "title": "Elegir la película", "cost": 10, "face": "🎬" }
{ "id": "c…", "member": "m1", "title": "Elegir la película",
  "cost": 10, "face": "🎬", "date": "2026-12-14" }
```

Al canjear se restan las estrellas y se crea un `claim` pendiente de
entregar; un adulto lo marca entregado o lo anula devolviendo estrellas.
Los premios del catálogo de la app llevan `catalog` con su clave y
`audience` (`nino` o `adulto`): hay catálogo de niños (16, con invitar
a un amig@, cine y bolera) y de Papá/Mamá (11, con siesta sol@ y día
libre de los papás). Si la casa aún no tiene ningún premio, ambos
catálogos entran solos; si ya hay premios, los del catálogo adoptan
los valores nuevos (también si eran la meta de alguien: mismo premio,
nuevo coste) y los personalizados se conservan intactos. Papá y Mamá
también ganan estrellas con sus tareas y canjean igual que los niños.

### Comportamiento (quitar estrellas)

```json
{ "id": "b…", "member": "m1", "behavior": "mentir", "stars": 1,
  "note": "texto opcional de los padres", "date": "2026-12-19",
  "time": "19:40", "undone": false, "repaired": 0 }
```

Solo niños y siempre tras PIN: desde Ajustes → Estrellas y comportamiento
o desde el desplegable «⭐ Extra…» junto al contador de estrellas de cada
niño en Inicio (y en su panel de la carrera), que pide el PIN cada vez y
ofrece «Quitar estrellas…» e «Historial» de ese niño. `behavior` es una clave del
catálogo (mentir, pegarse, no-caso, desobedecer, insultar, molestar,
romper, no-recoger, palabrotas, otro). Al aplicar se restan `stars`
del saldo sin bajar nunca de 0 (si no hay suficientes no se aplica
nada). Anular devuelve las estrellas que queden en el registro y marca
`undone`; reparar devuelve 1 estrella, resta 1 de `stars` y suma 1 a
`repaired` (al llegar a 0 el registro queda anulado). Va en la copia de
seguridad y al importar se fusiona por `id` sin duplicar.

### Extraescolar

```json
{ "id": "x…", "member": "m1", "title": "Fútbol", "face": "⚽",
  "days": [0,2], "from": "17:00", "to": "18:00" }
```

### Temporizador

```json
{ "id": "…", "name": "Dientes · Nora", "start": 1765…, "end": 1765… }
{ "id": "…", "name": "Dientes", "start": 1765…, "end": 1765…, "paused": true, "left": 83000 }
```

`start`/`end` en milisegundos desde epoch. Persisten al recargar. Desde la fase visual, un temporizador en pausa lleva además `paused: true` y `left` (milisegundos restantes); los temporizadores antiguos sin esos campos siguen funcionando.

## Eventos `EV`

Objeto por id, no lista:

```json
{ "e…": { "id": "e…", "title": "Dentista", "date": "2026-12-15",
          "time": "10:30", "member": "m1", "repeat": "none",
          "birthday": false, "count": false } }
```

- `date`: `AAAA-MM-DD`; en cumpleaños es la fecha de nacimiento y se
  repite cada año (el 29 de febrero se celebra el 28 en años no bisiestos).
- `time`: `HH:MM` o vacío (todo el día).
- `repeat`: `none`, `daily`, `weekly`, `monthly` o `yearly`. Editar un
  evento repetido edita toda la serie; no hay excepciones por ocurrencia.
- `count`: mostrar en la cuenta atrás (los cumpleaños siempre salen).

## Fotos

Hasta 200. Al elegirlas se reducen a 1400 px máximo y se guardan como
JPEG (calidad 0,8) en IndexedDB. No van en la copia de seguridad.

## Traer del móvil

`movil.html` copia un JSON `{ "movil": 1, "items": [...] }` que el iPad
pega en «Del móvil» (tras PIN). Tipos: `event`, `task`, `extra`, `note` y
`menu`. Se deduplica por `id` en tareas y extraescolares, y por texto en
notas. El miembro se busca primero por nombre exacto (`whoName`) y si no,
por id (`who`).

## Copia de seguridad

Exportar (Ajustes → Copia de seguridad) genera el JSON `{ "S": ..., "EV": ... }`
**sin el PIN y sin las fotos**, para copiar o descargar como
`calendario-AAAA-MM-DD.json`.

Importar **fusiona**, no restaura de cero:

- Eventos: se añaden o sustituyen por `id` (solo los válidos).
- Miembros, comida, cena, estrellas, metas, premios y canjes: sustituyen
  a los actuales si vienen en la copia.
- Tareas y extraescolares: se añaden solo las que no existan por `id`
  (las borradas en el iPad pueden reaparecer si la copia es antigua).
- Nombre de la casa, nota y dibujo: se aplican si vienen con contenido.
- No se importan: PIN, fotos, tareas hechas hoy, temporizadores ni tema.

Por eso, antes de una actualización importante: exportar la copia, guardarla
fuera del iPad y, tras actualizar, comprobar miembros, tareas, calendario
y menú. Para una instalación limpia, importar la copia recupera miembros,
tareas, premios, extraescolares, calendario, menú y nota; habrá que crear
PIN nuevo y volver a elegir las fotos.

## Modo demo

Añadir `?demo=1` a la dirección abre la app con datos de ejemplo
(Nora y Leo) guardados en claves separadas (`fcal.demo.v1`, IndexedDB
`fcal-demo`). No lee ni escribe los datos reales, y se ve el distintivo
«MODO DEMO». Sirve para probar cambios y hacer capturas sin tocar la
casa. Sin el parámetro, el comportamiento es el de siempre. El parámetro `?hora=10` o `?hora=22:30` solo fuerza el ambiente visual (mañana/noche) y el reloj mostrado, para probar y capturar; no cambia fechas ni datos. Para empezar
la demo de cero, borrar las claves `fcal.demo.*` del navegador.

## Lista de comprobación de publicación

1. Exportar la copia de seguridad en el iPad y guardarla fuera.
2. Probar el cambio en local y en modo demo, sin errores de consola.
3. Subir la versión de `CACHE` en `sw.js` (p. ej. `nuestra-casa-v8` → `v9`).
4. Publicar en GitHub Pages (rama `main`) y esperar a que despliegue.
5. En el iPad, abrir la app con conexión: debe salir el aviso
   «Hay una versión nueva»; tocarlo y comprobar que recarga.
6. Comprobar que siguen ahí miembros, tareas, estrellas, calendario,
   menú, nota y fotos, y que Chispa habla.
7. Probar en modo avión tras la primera carga con conexión.
8. Si algo va mal: volver al commit anterior en GitHub, subir otra vez la
   versión de `CACHE` y repetir los pasos 5 y 6. Los datos no se pierden
   al volver atrás mientras el modelo de datos no cambie de forma
   incompatible; si una fase lo cambia, documentarlo aquí antes.
