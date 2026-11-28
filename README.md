# TP 09 - Actualización y eliminación de reservas de salas

## 1. Origen de la copia

Se partió de una copia funcional del TP 08 (`tp-08-salas-http-mongodb`) y se la nombró **`tp-09-salas-crud-mongodb`**. El TP 08 se conserva sin cambios. Se copiaron fuentes, `package.json`, `package-lock.json`, configuración de calidad (`eslint.config.js`, Prettier) y `.gitignore`. No se copiaron `.git`, `node_modules` ni `.env`.

Novedad de esta unidad: la API completa el CRUD de reservas con **reemplazo (PUT)**, **cambio parcial (PATCH)** y **eliminación física (DELETE)**. El sitio HTML y la API usan la misma base y el mismo servicio asíncrono.

## 2. Versiones y entorno

| Componente | Versión |
| --- | --- |
| Node.js | v22.14.0 |
| npm | 10.9.2 |
| Express | 4.x (la del lockfile) |
| Mongoose | 9.12.x (la del lockfile) |
| Base de datos | MongoDB Atlas Free (M0) confirmado |

Base: `reservas_salas_u9`. Colección: `reservas`. Es una base nueva: no se tocaron los datos del TP 08.

## 3. Preparación y arranque

1. `npm install`
2. En Atlas (Free M0): usuario de base con lectura y escritura, IP permitida y URI de Node.js.
3. Copiar la plantilla y completarla (la base de la URI debe ser `reservas_salas_u9`):

   ```bash
   cp .env.example .env      # en Windows: copy .env.example .env
   ```

   `.env` no se entrega ni se sube a Git. El `HOST` de la plantilla es solo un marcador.

4. Iniciar (primero se espera la conexión; recién después se abre el puerto):

   ```bash
   npm start
   ```

   `npm start` ejecuta `node --env-file=.env src/index.js`.

### DNS

`src/config/base-datos.js` ejecuta `dns.setServers(["8.8.8.8", "1.1.1.1"])` una sola vez al cargarse. Solo afecta al DNS de Node. Sin ajustes adicionales.

### Otros comandos

| Qué hace | Comando |
| --- | --- |
| Probar la conexión | `node --env-file=.env scripts/comprobar-conexion.js` |
| Crear una reserva ficticia (terminal) | `node --env-file=.env scripts/crear-reserva.js` |
| Listar reservas (terminal) | `node --env-file=.env scripts/listar-reservas.js` |
| Probar reglas de validación (sin Atlas) | `npm run probar:validaciones` |
| Simular un fallo 500 en cada operación (sin Atlas) | `npm run simular:500` |
| Formatear | `npm run format` |
| Verificar formato y reglas | `npm run check` |

Con `Ctrl+C` (SIGINT) o SIGTERM se cierra primero el servidor HTTP y después la conexión a MongoDB. No se inserta ningún dato al iniciar ni al consultar.

## 4. Estructura por capas

```text
src/
  index.js                    Arranque: entorno -> conexión -> servicio -> app -> listen; cierre ordenado
  app.js                      Express: middleware global, sitio HTML, API, 404, errores
  errores.js                  ErrorEntrada (entrada inválida -> 400)
  config/                     PORT/NODE_ENV/MONGODB_URI y conexión (DNS, diagnóstico sin secretos)
  modelos/reserva.js          Esquema Mongoose (reglas del dominio)
  servicios/reservas.js       Servicio asíncrono: crear, leer, reemplazar, actualizarParcial, eliminar
  controladores/              HTML (reservas.js) y API (api-reservas.js)
  rutas/                      Routers HTML y API
  middleware/
    reservas.js               Validación de tipos y listas de campos admitidos (POST, PUT, PATCH)
    async.js                  atrapar(): envuelve controladores async
    errores.js                Middleware de errores, al final
    solicitudes.js            ID de solicitud y duración
scripts/                      Programas de terminal y pruebas aisladas
```

La validación está en dos niveles compatibles: el **middleware** controla tipos, campos admitidos y rango de `personas`; el **esquema** (`runValidators: true`) vuelve a controlar enums, `@`, entero y rango. El servicio no responde HTTP; el controlador traduce el resultado a 200/204/404.

## 5. Campos y reglas de validación

| Campo | Regla |
| --- | --- |
| `estudiante` | Texto obligatorio, `trim` |
| `email` | Texto obligatorio, `trim`, debe contener `@` |
| `sala` | `Sala Norte`, `Sala Sur` o `Sala Multimedia` |
| `fecha` | Texto obligatorio, `trim` |
| `turno` | `Mañana`, `Tarde` o `Noche` |
| `personas` | Número entero entre 1 y 6 (número o texto numérico no vacío) |
| `estado` | `pendiente` o `confirmada`; por defecto `pendiente` al crear |

- **POST**: acepta los seis campos originales. `estado` y `_id` enviados por el cliente **se ignoran** (comportamiento conservado del TP 08): siempre se crea `pendiente` con un `_id` nuevo.
- **PUT**: exige los **siete** campos editables, incluido `estado`. Si falta uno responde 400; **no** se completa con un valor por defecto.
- **PATCH**: admite solo `personas` y `estado`, con al menos uno presente.
- En PUT y PATCH se rechazan (400, sin modificar): cuerpo ausente o vacío, arreglos, campos desconocidos, `_id`, operadores como `$set` o `$inc`, y valores de tipo incorrecto. Para `personas` se rechazan booleanos, `null`, arreglos y objetos; el texto numérico se convierte y luego se comprueba finitud, entero y rango (`0`, `7`, `2.5`, `"abc"`, `""`, `"Infinity"` dan 400).
- **Fuera de alcance** (no se controlan): fecha real o futura, disponibilidad de sala, solapamientos, cupo compartido, unicidad. Cambiar `estado` a `confirmada` es una decisión explícita y **no** comprueba esas condiciones.

El servicio arma el reemplazo y el `$set` con **listas de campos admitidos** (`camposReemplazo`, `camposParciales`); nunca pasa `req.body` completo al modelo. Las actualizaciones usan `runValidators: true`, `new: true` (devuelven el documento posterior) y `upsert: false` (actualizar un ID ausente no crea nada).

## 6. Contrato HTTP

| Método y dirección | Resultado |
| --- | --- |
| `POST /api/reservas` | 201, recurso y `Location`; `estado: "pendiente"` |
| `GET /api/reservas` | 200 y arreglo de reservas (sin metadatos) |
| `GET /api/reservas/:id` | 200 y recurso, o 404 |
| `PUT /api/reservas/:id` | 200, reemplazo completo, mismo ID |
| `PATCH /api/reservas/:id` | 200, cambios parciales permitidos, mismo ID |
| `DELETE /api/reservas/:id` | 204 sin cuerpo si eliminó un documento |
| ID mal formado | 400 JSON |
| ID válido ausente (GET, PUT, PATCH, DELETE) | 404 JSON, sin creación |
| Entrada o consulta inválida | 400 JSON, sin modificación |
| Ruta `/api/...` desconocida (por ejemplo `DELETE /api/reservas`) | 404 JSON |
| Fallo inesperado | 500 JSON genérico, sin trazas ni secretos |

El ID se valida en `router.param("id")`, antes de validar el cuerpo y de consultar la base. `GET /api/reservas?sala=...` (filtro exacto del TP 08) se conserva tal cual; no se agregan consultas avanzadas (unidad 10).

### Criterio de borrado: eliminar vs. cambiar estado

- **DELETE** es un borrado **físico** de un solo documento: el registro desaparece de MongoDB. Un segundo DELETE y un GET posterior dan 404, y el listado tiene una reserva menos.
- **Cambiar `estado`** (PATCH/PUT) conserva el documento; solo modifica su campo `estado` entre `pendiente` y `confirmada`.
- No hay marca de borrado lógico ni ruta para vaciar la colección.

### JSON de ejemplo

`PUT /api/reservas/:id` (los siete campos):

```json
{
  "estudiante": "Ana Ejemplo",
  "email": "ana@example.com",
  "sala": "Sala Norte",
  "fecha": "2026-10-28",
  "turno": "Mañana",
  "personas": 2,
  "estado": "confirmada"
}
```

`PATCH /api/reservas/:id`: `{ "personas": 3 }` o `{ "estado": "pendiente" }`.

Respuesta de error (400): `{ "error": "La reserva no es valida.", "detalles": ["El email debe contener un @"] }`

## 7. Recorrido en Postman (escritorio)

Con `npm start` y puerto 3000. En GET y DELETE, Body en `none`. En POST, PUT y PATCH: Body > raw > JSON y `Content-Type: application/json`.

1. **Crear**: `POST http://localhost:3000/api/reservas` con los datos ficticios de Ana. Anotar 201, `id` y `Location` (en Headers de la respuesta; si es relativa, anteponer `http://localhost:3000`).
2. **Reemplazar**: `PUT .../api/reservas/ID_RECIBIDO` con los seis campos y `estado: "confirmada"`. Esperar 200, mismo ID y los siete valores.
3. **Modificar**: `PATCH` con `{ "personas": 3 }` (200, otros campos intactos) y luego con `{ "estado": "pendiente" }`.
4. **Rechazos**: PUT sin un campo (400); PATCH `{}`, `{ "sala": "Sala Sur" }`, `{ "_id": "..." }`, `{ "$set": { "personas": 1 } }` (400). Después de cada uno, GET por ID para comprobar que no cambió nada. 5. **Eliminar**: elegir una reserva creada para el ejercicio, verificar su ID con GET, enviar `DELETE` (204, cuerpo vacío), repetir DELETE y GET (404) y comprobar que el listado tiene una reserva menos.  No se borran datos del TP 08, no se cambian accesos de Atlas ni se vacía la colección.  ## 8. Matriz de resultados observados  Completar con lo **observado** (no inventar). Indicar el recurso usado y la cantidad de reservas antes y después.  \vert{} Caso \vert{} Esperado \vert{} Observado \vert{} Recurso / cantidad antes-después \vert{} Evidencia \vert{} \vert{} --- \vert{} --- \vert{} --- \vert{} --- \vert{} --- \vert{} \vert{} POST válido \vert{} 201, `Location`, `pendiente` \vert{} COMPLETAR \vert{} \vert{} \vert{} \vert{} PUT completo \vert{} 200, mismo ID, siete campos \vert{} COMPLETAR \vert{} \vert{} \vert{} \vert{} PUT incompleto \vert{} 400, recurso intacto \vert{} COMPLETAR \vert{} \vert{} \vert{} \vert{} PATCH personas o estado \vert{} 200, resto conservado \vert{} COMPLETAR \vert{} \vert{} \vert{} \vert{} PATCH vacío / campo extra / `_id` / `$set` | 400, sin modificación | COMPLETAR | | |
| personas 0, 7, 2.5, true, arreglo, objeto | 400, sin modificación | COMPLETAR | | |
| estado o enum inválido | 400, sin modificación | COMPLETAR | | |
| ID mal formado | 400 | COMPLETAR | | |
| ID válido ausente en PUT/PATCH | 404, sin creación | COMPLETAR | | |
| JSON mal formado o cuerpo ausente | 400 JSON | COMPLETAR | | |
| DELETE existente | 204 sin cuerpo; una reserva menos | COMPLETAR | | |
| Repetir DELETE / GET posterior | 404 | COMPLETAR | | |
| Reinicio tras actualizar y eliminar | Cambios persistidos | COMPLETAR | | |
| Sitio, formulario y `/estado` | Contratos conservados | COMPLETAR | | |
| Fallo inesperado (aislado) | 500 sin secretos | `npm run simular:500`: COMPLETAR | | |

Prueba aislada de validaciones (`npm run probar:validaciones`): ejecutado correctamente, todas las aserciones pasaron sin conexión a Atlas.

## 9. Evidencia de reinicio

1. Reserva actualizada: ID = COMPLETAR, valores posteriores = COMPLETAR.
2. Otra reserva de ejercicio eliminada: ID = COMPLETAR.
3. Cerrar con `Ctrl+C` y volver a iniciar con la misma base.
4. GET del primer ID: conserva el estado posterior = COMPLETAR. GET del segundo ID: 404 = COMPLETAR.
5. `/estado` y `/reservas` reflejan la cantidad real = COMPLETAR.

## 10. Calidad y continuidad del sitio

- `npm run format` y `npm run check` sobre `src` y `scripts`: ejecutados correctamente, formato con Prettier y sin errores en ESLint.
- Navegador: inicio, CSS, listado, detalle, `/estado`, formulario válido (302) e inválido (400, valores conservados). Los cambios hechos por la API se ven en estas vistas.

## 11. Seguridad

No se publican `.env`, credenciales ni datos personales reales: `.env` y `node_modules/` están en `.gitignore`, `.env.example` solo tiene marcadores y los datos de prueba son ficticios. Los errores se registran sin URI ni traza y las respuestas no incluyen detalles internos. Esta entrega no incluye autenticación ni despliegue público.