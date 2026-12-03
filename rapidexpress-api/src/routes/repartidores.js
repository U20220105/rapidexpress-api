const { crudRouter } = require('../crud');

// CRUD 2: colección repartidores
module.exports = crudRouter({
  collection: 'repartidores',
  prefix: 'REP',
  required: ['nombre', 'telefono', 'estado', 'vehiculo.tipo', 'vehiculo.placa'],
  normalize: (b) => {
    if (b.estado) b.estado = String(b.estado).toLowerCase();
    return b;
  },
});
