const { crudRouter } = require('../crud');

// CRUD 1: colección clientes
module.exports = crudRouter({
  collection: 'clientes',
  prefix: 'CLI',
  required: ['nombre', 'correo', 'telefono', 'direccion.departamento', 'direccion.municipio'],
});
