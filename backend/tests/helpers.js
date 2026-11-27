// MongoDB en memoria + helpers compartidos por las pruebas
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');
process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_EMAIL = 'admin@x.com';
const app = require('../server');

let mongo;
exports.start = async () => { mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri()); };
exports.stop = async () => { await mongoose.disconnect(); await mongo.stop(); };
exports.api = () => request(app);
exports.register = async (nombre, email) =>
  (await request(app).post('/api/auth/register').send({ nombre, email, password: '123456' })).body;
