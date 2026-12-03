# RapidExpress API - Parcial 3

**Estudiante:** Cristian Josué Gómez Majano
**Carné:** U20220105
**Materia:** Programación de Bases de Datos - Sección A, UNIVO
**Grupo de trabajo:** individual (o escribe aquí el nombre de tu pareja)

API REST con **Express** y **MongoDB Atlas** (base `sistema_envios`), configurada con variables de entorno y consumida por un front-end en HTML, CSS y JavaScript (carpeta `public/`).

## Ejecución local

```bash
npm install
cp .env.example .env     # completa MONGODB_URI con tu cadena de Atlas
npm start                # http://localhost:3000
```

Variables de entorno (`.env`): `MONGODB_URI`, `DB_NAME` (por defecto `sistema_envios`) y `PORT`.
En Atlas (Network Access) debe estar permitida la IP desde donde corre la API (la de tu PC y, el 3 de diciembre, la IP de la máquina virtual).

## Ejecución con Docker (máquina virtual)

```bash
docker build -t rapidexpress-api .
# Reemplaza 8014 por tu puerto asignado
docker run -d --name rapidexpress -p 8014:3000 --env-file .env --restart unless-stopped rapidexpress-api
```

## CRUD (3 colecciones)

| Colección | Rutas |
|---|---|
| clientes | `GET/POST /api/clientes`, `GET/PUT/DELETE /api/clientes/:id` |
| repartidores | `GET/POST /api/repartidores`, `GET/PUT/DELETE /api/repartidores/:id` |
| envios | `GET/POST /api/envios`, `GET/PUT/DELETE /api/envios/:id` |

## Búsquedas con filtros (5)

| Búsqueda | Ruta y filtros |
|---|---|
| Envíos pendientes o en ruta | `GET /api/busquedas/envios?estado=pendiente,en_ruta&departamento=San Miguel&costoMin=10&costoMax=50` |
| Repartidores disponibles por zona | `GET /api/busquedas/repartidores-disponibles?disponibilidad=activo&zona=San Miguel` |
| Pagos que requieren revisión | `GET /api/busquedas/pagos-revision?estado=pendiente,fallido&montoMin=20&montoMax=100&metodo=tarjeta` |
| Clientes con más envíos y costo acumulado | `GET /api/busquedas/clientes-top?minEnvios=2&limite=10` |
| Repartidores con alto volumen de entregas | `GET /api/busquedas/repartidores-volumen?minEntregados=5` |

## Estructura

```
server.js            arranque de Express y rutas
src/db.js            conexión a MongoDB Atlas (variables de entorno)
src/crud.js          generador de CRUD reutilizable
src/routes/          clientes, repartidores, envios y busquedas
public/              front-end (index.html, styles.css, app.js)
```
