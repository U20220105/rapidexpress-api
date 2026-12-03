const { MongoClient } = require('mongodb');

let db;

async function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta la variable de entorno MONGODB_URI (revisa tu archivo .env)');
  const client = new MongoClient(uri);
  await client.connect();
  db = client.db(process.env.DB_NAME || 'sistema_envios');
  console.log('Conectado a MongoDB Atlas, base:', db.databaseName);
  return db;
}

function getDb() {
  if (!db) throw new Error('Base de datos no inicializada');
  return db;
}

module.exports = { connect, getDb };
