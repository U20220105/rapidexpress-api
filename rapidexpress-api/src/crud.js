const { Router } = require('express');
const { getDb } = require('./db');

// Lee un campo con notación de punto: get(obj, 'direccion.municipio')
const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);

// Crea un CRUD completo (Create, Read, Update, Delete) para una colección
function crudRouter({ collection, prefix, required, normalize = (b) => b }) {
  const r = Router();
  const col = () => getDb().collection(collection);

  // Genera el siguiente _id con el estilo de la base: CLI001, REP005, ENV029...
  async function nextId() {
    const last = await col().find({ _id: { $regex: `^${prefix}\\d+$` } }).sort({ _id: -1 }).limit(1).toArray();
    const n = last.length ? parseInt(last[0]._id.slice(prefix.length), 10) + 1 : 1;
    return prefix + String(n).padStart(3, '0');
  }

  const missing = (b) => required.filter((f) => get(b, f) === undefined || get(b, f) === '' || get(b, f) === null);

  // READ (lista)
  r.get('/', async (req, res, next) => {
    try { res.json(await col().find().sort({ _id: 1 }).limit(500).toArray()); } catch (e) { next(e); }
  });

  // READ (uno)
  r.get('/:id', async (req, res, next) => {
    try {
      const doc = await col().findOne({ _id: req.params.id });
      if (!doc) return res.status(404).json({ error: 'No encontrado' });
      res.json(doc);
    } catch (e) { next(e); }
  });

  // CREATE
  r.post('/', async (req, res, next) => {
    try {
      const body = normalize({ ...req.body });
      const faltan = missing(body);
      if (faltan.length) return res.status(400).json({ error: 'Faltan campos obligatorios', campos: faltan });
      body._id = body._id || (await nextId());
      await col().insertOne(body);
      res.status(201).json(body);
    } catch (e) { next(e); }
  });

  // UPDATE
  r.put('/:id', async (req, res, next) => {
    try {
      const body = normalize({ ...req.body });
      delete body._id;
      const faltan = missing(body);
      if (faltan.length) return res.status(400).json({ error: 'Faltan campos obligatorios', campos: faltan });
      const result = await col().updateOne({ _id: req.params.id }, { $set: body });
      if (!result.matchedCount) return res.status(404).json({ error: 'No encontrado' });
      res.json({ _id: req.params.id, ...body });
    } catch (e) { next(e); }
  });

  // DELETE
  r.delete('/:id', async (req, res, next) => {
    try {
      const result = await col().deleteOne({ _id: req.params.id });
      if (!result.deletedCount) return res.status(404).json({ error: 'No encontrado' });
      res.json({ eliminado: req.params.id });
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { crudRouter };
