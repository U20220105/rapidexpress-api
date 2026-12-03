require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const { connect } = require('./src/db');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/clientes', require('./src/routes/clientes'));
app.use('/api/repartidores', require('./src/routes/repartidores'));
app.use('/api/envios', require('./src/routes/envios'));
app.use('/api/busquedas', require('./src/routes/busquedas'));

app.get('/api/salud', (req, res) => res.json({ ok: true }));

app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// Manejo central de errores
app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === 11000) return res.status(409).json({ error: 'Ya existe un documento con ese _id' });
  res.status(500).json({ error: 'Error interno del servidor' });
});

const PORT = process.env.PORT || 3000;
connect()
  .then(() => app.listen(PORT, () => console.log(`API lista en http://localhost:${PORT}`)))
  .catch((e) => { console.error('No se pudo conectar a MongoDB:', e.message); process.exit(1); });
