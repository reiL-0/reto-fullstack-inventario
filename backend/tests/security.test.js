// Pruebas de seguridad: inyección NoSQL, manipulación de JWT, escalada de privilegios, cabeceras
const jwt = require('jsonwebtoken');
const { start, stop, api, register } = require('./helpers');

let ana;
beforeAll(async () => { await start(); ana = await register('Ana', 'ana@x.com'); });
afterAll(stop);

describe('Inyección NoSQL', () => {
  test('login con operadores { $gt: "" } no autentica', async () => {
    const r = await api().post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(r.status).toBe(401);
  });
  test('registro con email objeto -> 400', async () => {
    expect((await api().post('/api/auth/register').send({ nombre: 'X', email: { $ne: null }, password: '123456' })).status).toBe(400);
  });
  test('query ?q[$ne]= y ?sort[$where] no rompen la API', async () => {
    const r = await api().get('/api/products?q[$ne]=x&sort[$where]=1&minPrecio[$gt]=0');
    expect(r.status).toBe(200);
  });
  test('regex maliciosa se escapa (sin error 500 ni ReDoS)', async () => {
    const r = await api().get('/api/products?q=' + encodeURIComponent('(a+)+$\\'));
    expect(r.status).toBe(200);
  });
  test('producto con precio objeto -> 400', async () => {
    const r = await api().post('/api/products').set('Authorization', `Bearer ${ana.token}`).send({ nombre: 'X', precio: { $gt: 0 } });
    expect(r.status).toBe(400);
  });
});

describe('Autenticación y autorización', () => {
  test('token firmado con otro secreto -> 401', async () => {
    const falso = jwt.sign({ id: ana.user.id, rol: 'admin' }, 'otro-secreto');
    expect((await api().get('/api/auth/users').set('Authorization', `Bearer ${falso}`)).status).toBe(401);
  });
  test('token con alg "none" -> 401', async () => {
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const none = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ id: ana.user.id, rol: 'admin' })}.`;
    expect((await api().get('/api/auth/users').set('Authorization', `Bearer ${none}`)).status).toBe(401);
  });
  test('token expirado -> 401', async () => {
    const viejo = jwt.sign({ id: ana.user.id, rol: 'usuario', exp: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SECRET);
    expect((await api().get('/api/auth/me').set('Authorization', `Bearer ${viejo}`)).status).toBe(401);
  });
  test('no se puede auto-asignar admin al registrarse', async () => {
    const r = await api().post('/api/auth/register').send({ nombre: 'Eva', email: 'eva@x.com', password: '123456', rol: 'admin' });
    expect(r.body.user.rol).toBe('usuario');
  });
  test('usuario normal no accede a la sección admin', async () => {
    expect((await api().get('/api/auth/users').set('Authorization', `Bearer ${ana.token}`)).status).toBe(403);
  });
  test('la respuesta nunca incluye el hash de la contraseña', async () => {
    const r = await api().post('/api/auth/login').send({ email: 'ana@x.com', password: '123456' });
    expect(JSON.stringify(r.body)).not.toMatch(/\$2[aby]\$/);
  });
});

describe('Robustez y cabeceras', () => {
  test('JSON mal formado -> 400', async () => {
    const r = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(r.status).toBe(400);
  });
  test('cuerpo > 10kb -> 413', async () => {
    const r = await api().post('/api/auth/login').send({ email: 'a'.repeat(20000), password: 'x' });
    expect(r.status).toBe(413);
  });
  test('helmet añade cabeceras de seguridad', async () => {
    const r = await api().get('/api/products');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['content-security-policy']).toBeDefined();
    expect(r.headers['x-powered-by']).toBeUndefined();
  });
});
