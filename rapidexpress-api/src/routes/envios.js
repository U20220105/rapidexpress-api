const { crudRouter } = require('../crud');

// CRUD 3: colección envios
module.exports = crudRouter({
  collection: 'envios',
  prefix: 'ENV',
  required: ['codigo_rastreo', 'cliente_id', 'destino.departamento', 'destino.municipio', 'peso_kg', 'costo', 'estado'],
  normalize: (b) => {
    for (const f of ['peso_kg', 'costo']) if (b[f] !== undefined && b[f] !== '') b[f] = Number(b[f]);
    for (const f of ['fecha_envio', 'fecha_entrega']) if (f in b) b[f] = b[f] ? new Date(b[f]) : null;
    // ruta_id y repartidor_id pueden ser null (envío sin asignar)
    for (const f of ['ruta_id', 'repartidor_id']) if (b[f] === '') b[f] = null;
    return b;
  },
});
