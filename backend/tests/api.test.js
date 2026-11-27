// Pruebas funcionales de la API (registro, login, roles, CRUD, filtros y paginación)
const { start, stop, api, register } = require('./helpers');

let admin, ana, beto, id;
beforeAll(async () => {
  await start();
  admin = await register('Admin', 'admin@x.com');
  ana = await register('Ana', 'ana@x.com');
  beto = await register('Beto', 'beto@x.com');
});
afterAll(stop);
const as = (u) => ({ Authorization: `Bearer ${u.token}` });

describe('Autenticación', () => {
  test('ADMIN_EMAIL obtiene rol admin, el resto usuario', () => {
    expect(admin.user.rol).toBe('admin');
    expect(ana.user.rol).toBe('usuario');
  });
  test('cuenta previa con ADMIN_EMAIL se vuelve admin al iniciar sesión', async () => {
    await require('../models/User').updateOne({ email: 'admin@x.com' }, { rol: 'usuario' });
    const r = await api().post('/api/auth/login').send({ email: 'admin@x.com', password: '123456' });
    expect(r.body.user.rol).toBe('admin');
  });
  test('email repetido -> 409', async () => {
    expect((await api().post('/api/auth/register').send({ nombre: 'A', email: 'ana@x.com', password: '123456' })).status).toBe(409);
  });
  test('datos inválidos -> 400', async () => {
    expect((await api().post('/api/auth/register').send({ nombre: 'B', email: 'mal', password: '123456' })).status).toBe(400);
    expect((await api().post('/api/auth/register').send({ nombre: 'B', email: 'b@x.com', password: '123' })).status).toBe(400);
  });
  test('login correcto e incorrecto', async () => {
    expect((await api().post('/api/auth/login').send({ email: 'ana@x.com', password: 'mala' })).status).toBe(401);
    const r = await api().post('/api/auth/login').send({ email: 'ANA@x.com', password: '123456' });
    expect(r.status).toBe(200);
    expect(r.body.token).toBeDefined();
  });
  test('GET /me devuelve el usuario sin contraseña', async () => {
    const r = await api().get('/api/auth/me').set(as(ana));
    expect(r.body).toMatchObject({ nombre: 'Ana', rol: 'usuario' });
    expect(r.body.password).toBeUndefined();
  });
});

describe('CRUD de productos', () => {
  test('crear exige token y campos válidos', async () => {
    expect((await api().post('/api/products').send({ nombre: 'Lápiz', precio: 2 })).status).toBe(401);
    expect((await api().post('/api/products').set(as(ana)).send({ nombre: 'Lápiz' })).status).toBe(400);
    expect((await api().post('/api/products').set(as(ana)).send({ nombre: 'Lápiz', precio: '2' })).status).toBe(400);
    expect((await api().post('/api/products').set(as(ana)).send({ nombre: 'Lápiz', precio: 2, stock: 1.5 })).status).toBe(400);
    const r = await api().post('/api/products').set(as(ana)).send({ nombre: 'Lápiz', precio: 2, stock: 10 });
    expect(r.status).toBe(201);
    id = r.body._id;
  });
  test('leer es público', async () => {
    const r = await api().get(`/api/products/${id}`);
    expect(r.body.nombre).toBe('Lápiz');
    expect(r.body.creadoPor.nombre).toBe('Ana');
    expect((await api().get('/api/products/abc')).status).toBe(400);
    expect((await api().get('/api/products/507f1f77bcf86cd799439011')).status).toBe(404);
  });
  test('solo el creador o admin modifica', async () => {
    expect((await api().put(`/api/products/${id}`).set(as(beto)).send({ precio: 1 })).status).toBe(403);
    expect((await api().put(`/api/products/${id}`).set(as(ana)).send({ precio: 3 })).body.precio).toBe(3);
    expect((await api().put(`/api/products/${id}`).set(as(ana)).send({ precio: -1 })).status).toBe(400);
    expect((await api().put(`/api/products/${id}`).set(as(admin)).send({ stock: 5 })).body.stock).toBe(5);
  });
  test('solo el creador o admin elimina', async () => {
    expect((await api().delete(`/api/products/${id}`).set(as(beto))).status).toBe(403);
    expect((await api().delete(`/api/products/${id}`).set(as(admin))).status).toBe(200);
    expect((await api().get(`/api/products/${id}`)).status).toBe(404);
  });
});

describe('Filtros y paginación', () => {
  beforeAll(async () => {
    for (let i = 1; i <= 25; i++) {
      await api().post('/api/products').set(as(ana)).send({ nombre: i % 2 ? `Cuaderno ${i}` : `Borrador ${i}`, precio: i, stock: i });
    }
  });
  test('paginación por defecto: 10 por página', async () => {
    const r = await api().get('/api/products');
    expect(r.body).toMatchObject({ page: 1, limit: 10, total: 25, pages: 3 });
    expect(r.body.data).toHaveLength(10);
  });
  test('última página trae el resto', async () => {
    const r = await api().get('/api/products?page=3&limit=10');
    expect(r.body.data).toHaveLength(5);
  });
  test('limit se acota a 50 y page inválido vuelve a 1', async () => {
    const r = await api().get('/api/products?limit=999&page=-4');
    expect(r.body).toMatchObject({ page: 1, limit: 50 });
  });
  test('búsqueda por nombre (sin distinguir mayúsculas)', async () => {
    const r = await api().get('/api/products?q=cuaderno&limit=50');
    expect(r.body.total).toBe(13);
    expect(r.body.data.every((p) => p.nombre.startsWith('Cuaderno'))).toBe(true);
  });
  test('rango de precio y orden', async () => {
    const r = await api().get('/api/products?minPrecio=5&maxPrecio=9&sort=-precio');
    expect(r.body.data.map((p) => p.precio)).toEqual([9, 8, 7, 6, 5]);
  });
});

describe('Sección admin', () => {
  test('usuario normal -> 403, admin -> lista', async () => {
    expect((await api().get('/api/auth/users').set(as(ana))).status).toBe(403);
    const r = await api().get('/api/auth/users').set(as(admin));
    expect(r.body).toHaveLength(3);
  });
  test('admin cambia rol de otro usuario, no el suyo', async () => {
    const r = await api().patch(`/api/auth/users/${beto.user.id}/rol`).set(as(admin)).send({ rol: 'admin' });
    expect(r.body.rol).toBe('admin');
    expect((await api().patch(`/api/auth/users/${admin.user.id}/rol`).set(as(admin)).send({ rol: 'usuario' })).status).toBe(400);
    expect((await api().patch(`/api/auth/users/${beto.user.id}/rol`).set(as(admin)).send({ rol: 'superadmin' })).status).toBe(400);
  });
});

test('ruta inexistente -> 404 JSON', async () => {
  const r = await api().get('/api/nada');
  expect(r.status).toBe(404);
  expect(r.body.error).toMatch(/Ruta no encontrada/);
});
