require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();
app.set('trust proxy', 1); // Render/Heroku están detrás de un proxy (IP real para el rate limit)
app.use(helmet());          // cabeceras de seguridad (CSP, no-sniff, etc.)
app.use(cors());
app.use(express.json({ limit: '10kb' }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/currency', require('./routes/currency'));
app.use('/api', notFound);

// Frontend React compilado (npm run build). Cualquier otra ruta devuelve index.html (React Router decide).
const dist = path.join(__dirname, '../frontend/dist');
app.use(express.static(dist));
app.get('*', (req, res, next) => res.sendFile(path.join(dist, 'index.html'), (e) => e && next()));

app.use(errorHandler);

module.exports = app;

if (require.main === module) {
  for (const k of ['MONGO_URI', 'JWT_SECRET']) {
    if (!process.env[k]) { console.error(`Falta la variable de entorno ${k} (ver .env.example)`); process.exit(1); }
  }
  mongoose.connect(process.env.MONGO_URI)
    .then(() => {
      const port = process.env.PORT || 3000;
      app.listen(port, () => console.log(`Servidor en http://localhost:${port}`));
    })
    .catch((e) => { console.error('Error conectando a MongoDB:', e.message); process.exit(1); });
}
