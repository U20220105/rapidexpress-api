const { Router } = require('express');
const { getDb } = require('../db');

const r = Router();
const db = () => getDb();

// Utilidades para leer filtros de la URL
const lista = (v, def) => (v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : def);
const num = (v) => (v === undefined || v === '' || isNaN(Number(v)) ? undefined : Number(v));
const rango = (min, max) => {
  const f = {};
  if (min !== undefined) f.$gte = min;
  if (max !== undefined) f.$lte = max;
  return Object.keys(f).length ? f : undefined;
};

// 1) Envíos pendientes o en ruta, filtrados por departamento y costo
// GET /api/busquedas/envios?estado=pendiente,en_ruta&departamento=San Miguel&costoMin=10&costoMax=50
r.get('/envios', async (req, res, next) => {
  try {
    const { departamento } = req.query;
    const filtro = { estado: { $in: lista(req.query.estado, ['pendiente', 'en_ruta']) } };
    if (departamento) filtro['destino.departamento'] = departamento;
    const costo = rango(num(req.query.costoMin), num(req.query.costoMax));
    if (costo) filtro.costo = costo;
    res.json(await db().collection('envios').find(filtro).sort({ costo: -1 }).toArray());
  } catch (e) { next(e); }
});

// 2) Repartidores disponibles por zonas asignadas (rutas), con filtros de disponibilidad y zona
// GET /api/busquedas/repartidores-disponibles?disponibilidad=activo&zona=San Miguel
r.get('/repartidores-disponibles', async (req, res, next) => {
  try {
    const { zona } = req.query;
    const disponibilidad = (req.query.disponibilidad || 'activo').toLowerCase();
    const pipeline = [
      { $match: { estado: disponibilidad } },
      { $lookup: { from: 'rutas', localField: '_id', foreignField: 'repartidor_id', as: 'rutas' } },
    ];
    if (zona) {
      pipeline.push(
        { $addFields: { rutas: { $filter: { input: '$rutas', as: 'r', cond: { $or: [
          { $eq: ['$$r.departamento', zona] },
          { $in: [zona, { $ifNull: ['$$r.municipios', []] }] },
        ] } } } } },
        { $match: { 'rutas.0': { $exists: true } } },
      );
    }
    pipeline.push(
      { $project: { nombre: 1, telefono: 1, estado: 1, vehiculo: 1, zonas_asignadas: '$rutas.nombre', departamentos: '$rutas.departamento' } },
      { $sort: { nombre: 1 } },
    );
    res.json(await db().collection('repartidores').aggregate(pipeline).toArray());
  } catch (e) { next(e); }
});

// 3) Pagos que requieren revisión: filtro por estado, monto y método de pago
// GET /api/busquedas/pagos-revision?estado=pendiente,fallido&montoMin=20&montoMax=100&metodo=tarjeta
r.get('/pagos-revision', async (req, res, next) => {
  try {
    const filtro = { estado: { $in: lista(req.query.estado, ['pendiente', 'fallido']) } };
    const monto = rango(num(req.query.montoMin), num(req.query.montoMax));
    if (monto) filtro.monto = monto;
    if (req.query.metodo) filtro.metodo = req.query.metodo;
    res.json(await db().collection('pagos').find(filtro).sort({ monto: -1 }).toArray());
  } catch (e) { next(e); }
});

// 4) Clientes con mayor cantidad de envíos y costos acumulados
// GET /api/busquedas/clientes-top?minEnvios=2&limite=10
r.get('/clientes-top', async (req, res, next) => {
  try {
    const minEnvios = num(req.query.minEnvios) ?? 1;
    const limite = num(req.query.limite) ?? 10;
    const data = await db().collection('envios').aggregate([
      { $group: { _id: '$cliente_id', total_envios: { $sum: 1 }, costo_acumulado: { $sum: '$costo' } } },
      { $match: { total_envios: { $gte: minEnvios } } },
      { $sort: { total_envios: -1, costo_acumulado: -1 } },
      { $limit: limite },
      { $lookup: { from: 'clientes', localField: '_id', foreignField: '_id', as: 'cliente' } },
      { $unwind: '$cliente' },
      { $project: { _id: 0, cliente_id: '$_id', nombre: '$cliente.nombre', total_envios: 1, costo_acumulado: { $round: ['$costo_acumulado', 2] } } },
    ]).toArray();
    res.json(data);
  } catch (e) { next(e); }
});

// 5) Repartidores con alto volumen de entregas (filtro por cantidad de envíos entregados)
// GET /api/busquedas/repartidores-volumen?minEntregados=5
r.get('/repartidores-volumen', async (req, res, next) => {
  try {
    const minEntregados = num(req.query.minEntregados) ?? 5;
    const data = await db().collection('envios').aggregate([
      { $match: { estado: 'entregado', repartidor_id: { $ne: null } } },
      { $group: { _id: '$repartidor_id', envios_entregados: { $sum: 1 } } },
      { $match: { envios_entregados: { $gte: minEntregados } } },
      { $sort: { envios_entregados: -1 } },
      { $lookup: { from: 'repartidores', localField: '_id', foreignField: '_id', as: 'repartidor' } },
      { $unwind: '$repartidor' },
      { $project: { _id: 0, repartidor_id: '$_id', nombre: '$repartidor.nombre', estado: '$repartidor.estado', envios_entregados: 1 } },
    ]).toArray();
    res.json(data);
  } catch (e) { next(e); }
});

module.exports = r;
