# Análisis del codebase — SEPOMEX

**Fecha de revisión:** 2026-12-01  
**Alcance:** revisión estática del backend, frontend, configuración de Docker Compose, documentación y estructura del repositorio.

## 1. Resumen ejecutivo

SEPOMEX es un prototipo pequeño de conciliación compuesto por una API en Node.js/Express, un frontend estático y una base de datos SQL Server restaurada desde un respaldo `.bak`.

La separación básica entre rutas, controladores y frontend es comprensible, pero el proyecto **no está listo para producción**. Los riesgos principales son:

1. **Inyección SQL** en la generación de reportes.
2. **Credenciales de base de datos fijas en el código y en Compose**, además de una configuración incompatible entre ambos.
3. **Reportes incorrectos o fallidos** por un índice equivocado al recorrer los resultados.
4. **Peticiones que pueden quedar sin respuesta** por errores no propagados y una ruta con controlador vacío.
5. **Problemas de concurrencia y portabilidad** en las conexiones SQL y los archivos temporales.
6. **Ausencia de pruebas, lockfile, linting, configuración por entorno y documentación operativa suficiente.**

La prioridad recomendada es corregir primero seguridad y correctitud; después estabilidad, reproducibilidad y mantenibilidad.

## 2. Arquitectura actual

| Componente | Tecnología | Observaciones |
|---|---|---|
| Backend | Node.js, CommonJS, Express 4, `mssql` | API en el puerto `8084`; sin estructura de configuración por entorno. |
| Frontend | HTML, CSS, JavaScript, jQuery 3.2.1, Bootstrap 4.0.0, Popper y SweetAlert | Sitio estático sin proceso de build; dependencias vendorizadas. |
| Base de datos | SQL Server | Respaldo `behappy.bak`; Compose usa `mcr.microsoft.com/mssql/server:2022-latest`. |
| Infraestructura | Docker Compose | Solo define SQL Server; no incluye backend, frontend ni una inicialización funcional de la base. |
| Calidad | Sin suite de pruebas, linter, formatter ni CI | `npm test` es el script placeholder que termina con error. |

### Flujo principal

1. Al abrir [frontend/index.html](frontend/index.html), [main.js](frontend/assets/js/main.js) solicita `GET /api/sepomex/company`.
2. La API consulta `SEPOMEX_Cliente` y devuelve los clientes en JSON.
3. Al seleccionar un cliente, el frontend solicita `GET /api/sepomex/report/:id`.
4. El backend consulta `SEPOMEX_Conciliacion`, crea un archivo `.txt` y lo devuelve con `res.download()`.
5. El frontend usa esa misma respuesta para llenar una vista previa y vuelve a llamar al endpoint al descargar.

### Endpoints expuestos

| Método y ruta | Controlador | Estado actual |
|---|---|---|
| `GET /` | Inline en [server.js](backend/server.js) | Devuelve `hello friend`. |
| `GET /api/sepomex/company` | `ListCompanies` | Consulta y devuelve clientes; errores solo se registran en consola. |
| `GET /api/sepomex/company/:id` | `CompanyPerId` | Controlador vacío; la petición queda sin respuesta. |
| `GET /api/sepomex/report/:id` | `ReportPerId` | Genera un archivo, pero contiene riesgos de seguridad y errores de implementación. |

## 3. Aspectos positivos

- El proyecto es pequeño y su flujo principal es fácil de seguir.
- Las rutas están separadas de los controladores.
- El frontend no requiere una cadena de build para ejecutarse.
- Existe un primer acercamiento a infraestructura reproducible mediante [docker-compose.yaml](docker-compose.yaml).
- La sintaxis de los archivos JavaScript propios revisados es válida.
- La configuración de Compose es sintácticamente válida.

## 4. Hallazgos y puntos de mejora

### Prioridad crítica

#### C-01. Inyección SQL en el reporte por cliente

- **Ubicación:** `ReportPerId` en [sepomex.controller.js](backend/controllers/sepomex.controller.js), línea 21.
- **Problema:** `req.params.id` se interpola directamente en la consulta SQL.
- **Impacto:** un usuario puede alterar la consulta, leer información no autorizada o ejecutar operaciones no previstas, según los permisos de la conexión.
- **Recomendación:** validar que el ID sea un entero positivo y usar parámetros de `mssql`, por ejemplo `.input('idCliente', sql.Int, id)` con `WHERE IdCliente = @idCliente`. No basta con reemplazar comillas o concatenar valores sanitizados manualmente.

#### C-02. Credenciales fijas y privilegios excesivos

- **Ubicación:** [webconfig.js](backend/config/webconfig.js) y [docker-compose.yaml](docker-compose.yaml).
- **Problema:** la API contiene usuario, contraseña, host y base de datos fijos; utiliza `sa`. Compose también define una contraseña de administrador fija.
- **Impacto:** exposición de credenciales, imposibilidad de configurar entornos sin editar código y mayor impacto si la aplicación se ve comprometida.
- **Recomendación:** cargar configuración desde variables de entorno, usar un archivo `.env.example` sin secretos, excluir `.env` con `.gitignore`, emplear un usuario de aplicación con permisos mínimos y rotar cualquier credencial que haya sido compartida o publicada.

#### C-03. API sin autenticación ni autorización

- **Ubicación:** [server.js](backend/server.js) y [sepomex.route.js](backend/routes/sepomex.route.js).
- **Problema:** cualquier cliente que alcance el servicio puede listar clientes y solicitar reportes. CORS está completamente abierto.
- **Impacto:** si los datos son reales o el servicio se expone fuera de una red confiable, puede haber divulgación no autorizada de información.
- **Recomendación:** definir si el sistema es estrictamente local o requiere control de acceso. Para un entorno compartido o productivo, agregar autenticación, autorización por recurso, CORS con orígenes permitidos y límites de peticiones.

### Prioridad alta

#### A-01. El reporte repite la segunda fila y falla con menos de dos registros

- **Ubicación:** [sepomex.controller.js](backend/controllers/sepomex.controller.js), línea 30.
- **Problema:** dentro del ciclo se usa `y.recordset[1]` en lugar de `y.recordset[index]`.
- **Impacto:** con cero o una fila se produce un error; con varias filas se repite siempre la segunda y se omite el resto.
- **Recomendación:** usar el elemento del índice actual o construir el contenido con `y.recordset.map(row => row.rowdata).join('\n')`. Agregar casos de prueba para 0, 1 y varios registros.

#### A-02. Errores que dejan peticiones abiertas

- **Ubicación:** `ListCompanies` y `ReportPerId` en [sepomex.controller.js](backend/controllers/sepomex.controller.js).
- **Problema:** los bloques `catch` ejecutan `console.dir()` pero no envían una respuesta ni llaman a `next(err)`.
- **Impacto:** el cliente puede esperar hasta agotar el tiempo de espera; no existe un contrato de error consistente.
- **Recomendación:** centralizar el manejo de errores de Express, responder con códigos HTTP apropiados y registrar el error con contexto sin filtrar secretos ni datos sensibles.

#### A-03. Ruta `company/:id` sin implementación

- **Ubicación:** [sepomex.route.js](backend/routes/sepomex.route.js) y `CompanyPerId` en [sepomex.controller.js](backend/controllers/sepomex.controller.js).
- **Problema:** la ruta está registrada, pero su controlador está vacío.
- **Impacto:** toda llamada a ese endpoint queda sin respuesta.
- **Recomendación:** implementar el caso de uso con validación y respuesta `404` cuando corresponda, o retirar la ruta hasta que sea necesaria.

#### A-04. Manejo de conexiones SQL inseguro para concurrencia

- **Ubicación:** [sepomex.controller.js](backend/controllers/sepomex.controller.js) y [sql.core.common.js](backend/common/sql.core.common.js).
- **Problema:** cada operación llama a `sql.connect()` y después a `sql.close()` sobre la conexión global del paquete.
- **Impacto:** peticiones simultáneas pueden interferir entre sí; una puede cerrar la conexión mientras otra todavía la utiliza.
- **Recomendación:** crear y reutilizar un pool durante el arranque, inyectarlo en la capa de acceso a datos y cerrarlo únicamente al detener la aplicación.

#### A-05. Escritura de reportes no portable y sin ciclo de vida

- **Ubicación:** `ReportPerId` en [sepomex.controller.js](backend/controllers/sepomex.controller.js).
- **Problemas:**
  - Se usa `\` como separador de rutas, lo cual no es portable a Linux/macOS.
  - Los archivos se escriben dentro del directorio de controladores.
  - El nombre basado en fecha e ID puede colisionar entre peticiones.
  - No se eliminan archivos después de descargarlos.
  - `throw err` dentro del callback de `fs.writeFile()` puede terminar el proceso en lugar de pasar por el manejo de errores de Express.
- **Recomendación:** para reportes pequeños, generar el texto en memoria y responder con `res.attachment()`/`res.send()`. Para reportes grandes, usar streaming. Si realmente se requieren archivos temporales, usar `path.join()`, un directorio temporal, nombres únicos y limpieza garantizada.

#### A-06. La configuración de Docker no coincide con la aplicación

- **Ubicación:** [webconfig.js](backend/config/webconfig.js) y [docker-compose.yaml](docker-compose.yaml).
- **Problema:** el backend apunta a un host de Windows y a una credencial distinta de la definida para el contenedor.
- **Impacto:** levantar SQL Server con Compose no hace que la API pueda conectarse automáticamente.
- **Recomendación:** definir una configuración común por entorno; dentro de una red de Compose, usar el nombre del servicio `sqlserver` y las mismas credenciales provisionadas de forma segura.

#### A-07. La inicialización de la base de datos no está implementada

- **Ubicación:** [docker-compose.yaml](docker-compose.yaml) e [init.sql](init.sql).
- **Problema:** `init.sql` es actualmente un directorio vacío, aunque Compose lo monta como si fuera un archivo. Además, copiar o montar un script en `/var/opt/mssql/backups/` no hace que SQL Server lo ejecute.
- **Impacto:** no existe un proceso reproducible para restaurar el respaldo o crear el esquema desde cero.
- **Recomendación:** implementar un contenedor/comando de inicialización que espere a SQL Server, restaure el `.bak` o ejecute migraciones, y verifique el resultado. Agregar un healthcheck y documentar el procedimiento.

### Prioridad media

#### M-01. Errores funcionales en el frontend

- **Ubicación:** [main.js](frontend/assets/js/main.js).
- `componentDownload.classList.remove = 'btn-primary'` asigna una propiedad en lugar de llamar a `classList.remove('btn-primary')`.
- La opción placeholder con valor `0` puede provocar llamadas a `/report/0`; debe ignorarse.
- No se limpian de forma consistente el enlace, el texto y el estado visual de descarga al cambiar de cliente o fallar una petición.
- Conviene usar `textContent`, `forEach()` para efectos laterales y estados explícitos de carga/error.

#### M-02. URL de API fija y generación duplicada del reporte

- **Ubicación:** [main.js](frontend/assets/js/main.js), líneas 1, 47 y 59.
- **Problema:** `http://localhost:8084/` no es portable a otros equipos o entornos. Además, la vista previa y la descarga ejecutan el endpoint por separado.
- **Impacto:** el frontend desplegado en otro host intentará conectarse al `localhost` del usuario; cada descarga repite la consulta y la escritura del archivo.
- **Recomendación:** externalizar la URL o servir frontend y API desde el mismo origen. Separar vista previa y descarga, o reutilizar el contenido ya obtenido mediante un `Blob`.

#### M-03. HTML inválido y problemas de accesibilidad

- **Ubicación:** [index.html](frontend/index.html) y [site.css](frontend/assets/css/site.css).
- El `<select>` tiene dos atributos `id`; el `<label>` no queda asociado correctamente.
- El logo usa `width=200px` dentro de `style`; debe ser `width: 200px`.
- `male.png` no existe entre los recursos del proyecto.
- Falta `lang="es"` en `<html>`.
- El pie fijo puede tapar contenido en pantallas pequeñas si no se reserva espacio.
- **Recomendación:** corregir el marcado, agregar un validador HTML y revisar navegación por teclado, foco, contraste y comportamiento responsive.

#### M-04. Configuración incompleta de Express

- **Ubicación:** [server.js](backend/server.js).
- `app.set(bodyParser.urlencoded(...))` no registra el middleware; debería usar `app.use()` si realmente se necesita.
- El `Router` local no se utiliza.
- No existen middlewares de errores, 404, logging HTTP ni apagado ordenado.
- **Recomendación:** simplificar el arranque, eliminar código innecesario y agregar los middlewares requeridos. Valorar `helmet`, límites y logging estructurado según el entorno de despliegue.

#### M-05. Dependencias antiguas y resolución no reproducible

- **Ubicación:** [backend/package.json](backend/package.json) y dependencias vendorizadas del frontend.
- No existe `package-lock.json`.
- Las versiones declaradas de Express, `mssql`, `body-parser` y otras dependencias son antiguas; Bootstrap 4.0.0 y jQuery 3.2.1 también requieren revisión.
- No hay script `start`, rango de Node en `engines`, linter ni herramientas de desarrollo.
- **Recomendación:** actualizar de forma incremental, generar y versionar el lockfile, ejecutar auditoría de dependencias y definir una versión de Node soportada. No se afirma aquí la existencia de vulnerabilidades concretas porque no se ejecutó una auditoría de paquetes.

#### M-06. Código y dependencias sin uso o incompletos

- **Ubicación:** [sql.core.common.js](backend/common/sql.core.common.js), [server.js](backend/server.js) y [backend/package.json](backend/package.json).
- `ExecuteQuery` no devuelve el resultado ni responde al cliente; su `catch` retorna el texto literal `'err.message'`.
- `cookie-parser` y `promise` no se importan en el código revisado.
- `body-parser` se importa, pero no queda registrado correctamente.
- **Recomendación:** eliminar lo innecesario o completar una abstracción de acceso a datos que sí sea utilizada y probada.

#### M-07. Escalabilidad limitada de los reportes

- **Ubicación:** [sepomex.controller.js](backend/controllers/sepomex.controller.js) y [main.js](frontend/assets/js/main.js).
- **Problema:** se consulta todo el reporte, se carga completo en memoria, se concatena en una cadena y luego se copia al textarea.
- **Impacto:** reportes grandes pueden aumentar memoria, tiempo de respuesta y bloqueo de la interfaz.
- **Recomendación:** definir límites, paginación o streaming; evitar consultas y renderizados ilimitados.

### Prioridad baja / mantenibilidad

#### B-01. Documentación insuficiente

- **Ubicación:** [README.md](README.md).
- Las instrucciones no indican claramente que `npm install` y `node server.js` deben ejecutarse dentro de `backend/`.
- No se documentan variables de entorno, versiones de Node, endpoints, configuración de CORS ni el uso de Compose.
- La referencia a SQL Server 2015 debe aclararse y alinearse con la imagen 2022 de Compose.
- **Recomendación:** documentar requisitos, instalación, configuración, restauración de datos, ejecución, pruebas y solución de errores comunes.

#### B-02. Higiene del repositorio

- No existe `.gitignore`; deben excluirse `node_modules/`, `.env`, reportes generados, logs y artefactos temporales.
- El esquema depende de un respaldo binario; conviene versionar migraciones SQL para hacer revisables los cambios.
- El frontend conserva versiones minificadas, no minificadas y mapas de varias bibliotecas; conviene conservar solo lo necesario o administrar dependencias con un manifiesto.
- Al momento de la revisión, Git mostraba `db/behappy.bak` eliminado y `behappy.bak`, `docker-compose.yaml` y `.github/` sin seguimiento. Estos cambios preexistentes no fueron modificados por este análisis.

#### B-03. Ausencia de automatización de calidad

- No se encontraron pruebas, configuración de linting ni workflows de CI.
- **Recomendación:** comenzar con pruebas del controlador y la capa SQL, linting y una canalización mínima que instale dependencias, valide sintaxis y ejecute pruebas.

## 5. Plan de mejora sugerido

### Fase 1 — Seguridad y correctitud inmediata

1. Parametrizar la consulta del reporte y validar `id`.
2. Corregir el recorrido de `recordset`.
3. Implementar o retirar `CompanyPerId`.
4. Responder todos los errores mediante middleware centralizado.
5. Mover credenciales a variables de entorno y dejar de usar `sa` para la aplicación.
6. Definir autenticación/autorización si el servicio no será estrictamente local.

### Fase 2 — Estabilidad y portabilidad

1. Reutilizar un pool SQL y agregar cierre ordenado.
2. Eliminar la escritura innecesaria de archivos o hacerla portable, única y con limpieza.
3. Corregir los errores de `main.js` e `index.html`.
4. Externalizar la URL de la API y evitar la doble generación del reporte.
5. Alinear credenciales/host de Compose con el backend e implementar la inicialización de la base.

### Fase 3 — Mantenibilidad y calidad

1. Actualizar dependencias y fijar versiones con lockfile.
2. Agregar scripts `start`, `dev`, `lint` y `test`.
3. Incorporar pruebas unitarias e integración con SQL Server de prueba.
4. Agregar `.gitignore`, migraciones, README operativo y CI.
5. Revisar accesibilidad, responsive y peso de los recursos del frontend.

### Fase 4 — Preparación para producción

1. Agregar healthchecks, logging estructurado y observabilidad.
2. Configurar CORS, cabeceras de seguridad, límites y control de acceso.
3. Definir estrategia de despliegue para backend y frontend.
4. Implementar streaming/paginación para volúmenes grandes y respaldos automatizados.

## 6. Pruebas prioritarias recomendadas

| Caso | Resultado esperado |
|---|---|
| `GET /report/1 OR 1=1` o un ID no numérico | `400`; no se ejecuta una consulta con entrada concatenada. |
| Cliente sin registros de conciliación | Respuesta vacía controlada, sin excepción. |
| Cliente con un registro | El archivo contiene exactamente esa fila. |
| Cliente con varios registros | Todas las filas aparecen una sola vez y en orden definido. |
| Error de conexión o consulta SQL | Respuesta de error controlada; la petición no queda abierta. |
| Varias descargas simultáneas | No se cierran conexiones compartidas ni se mezclan archivos. |
| `GET /company/:id` | Respuesta implementada o ruta ausente; nunca espera indefinida. |
| Selección del placeholder en frontend | No se realiza una llamada a `/report/0`. |
| Error al cargar clientes o reporte | Estado visual y enlace de descarga se restablecen correctamente. |
| Inicialización desde un volumen Docker vacío | SQL Server queda disponible y la base se restaura o migra correctamente. |

## 7. Validaciones realizadas y limitaciones

### Ejecutado

- `node --check` sobre los JavaScript propios de backend y `frontend/assets/js/main.js`: **sin errores de sintaxis**.
- `docker compose config --quiet`: **configuración sintácticamente válida**.
- Revisión de archivos versionados, manifiestos, rutas, controladores, frontend y recursos de inicialización.

### No ejecutado

- No se ejecutó la aplicación ni se estableció una conexión real con SQL Server.
- No se restauró ni inspeccionó el contenido del respaldo `behappy.bak`.
- No se ejecutaron pruebas automatizadas porque el proyecto no define una suite funcional.
- No se ejecutó una auditoría de vulnerabilidades de paquetes; las observaciones sobre dependencias se basan en las versiones declaradas y vendorizadas.
- La validez sintáctica de Compose no garantiza que la restauración de la base o el arranque integral funcionen; de hecho, la inicialización actual está incompleta.

## 8. Conclusión

El código es adecuado como demostración inicial, pero requiere correcciones antes de considerarse confiable. Los bloqueadores más urgentes son la consulta SQL parametrizable, las credenciales fijas, el índice incorrecto del reporte, las peticiones sin respuesta y el manejo de conexiones/archivos. Después de resolverlos, el proyecto puede evolucionar de forma ordenada hacia una aplicación reproducible y mantenible mediante configuración por entorno, pruebas, dependencias actualizadas y una inicialización real de la base de datos.
