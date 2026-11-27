// Pruebas unitarias: middlewares de validación/roles/errores y la integración con la API externa (fetch simulado)
const { validProduct, required, validId } = require('../middleware/validate');
const { permit } = require('../middleware/auth');
const { errorHandler, httpError } = require('../middleware/error');
const currency = require('../controllers/currencyController');

const run = (mw, req) => new Promise((ok) => mw(req, {}, ok)); // resuelve con lo que se pasa a next()

describe('middleware de validación', () => {
  test('validProduct acepta producto válido y PUT parcial', async () => {
    expect(await run(validProduct, { body: { nombre: 'A', precio: 1, stock: 2 } })).toBeUndefined();
    expect(await run(validProduct, { body: { stock: 0 } })).toBeUndefined();
  });
  test('validProduct rechaza tipos y rangos incorrectos', async () => {
    for (const body of [{ precio: -1 }, { precio: '5' }, { stock: 1.5 }, { nombre: '' }, { nombre: 'x'.repeat(101) }, { precio: NaN }]) {
      expect((await run(validProduct, { body })).status).toBe(400);
    }
  });
  test('required lista los campos faltantes', async () => {
    expect((await run(required(['a', 'b']), { body: { a: 1 } })).message).toBe('Campos requeridos: b');
  });
  test('validId', async () => {
    expect(await run(validId, { params: { id: '507f1f77bcf86cd799439011' } })).toBeUndefined();
    expect((await run(validId, { params: { id: 'x' } })).status).toBe(400);
  });
  test('permit', async () => {
    expect(await run(permit('admin'), { user: { rol: 'admin' } })).toBeUndefined();
    expect((await run(permit('admin'), { user: { rol: 'usuario' } })).status).toBe(403);
  });
});

describe('manejador de errores', () => {
  const res = () => { const r = { status: jest.fn(() => r), json: jest.fn() }; return r; };
  test('httpError conserva su código', () => {
    const r = res(); errorHandler(httpError(404, 'No'), {}, r);
    expect(r.status).toHaveBeenCalledWith(404); expect(r.json).toHaveBeenCalledWith({ error: 'No' });
  });
  test('error desconocido -> 500 sin filtrar detalles', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const r = res(); errorHandler(new Error('secreto interno'), {}, r);
    expect(r.status).toHaveBeenCalledWith(500); expect(r.json).toHaveBeenCalledWith({ error: 'Error interno del servidor' });
  });
});

describe('API externa de tasas de cambio', () => {
  const call = (query) => new Promise((ok) => {
    const res = { status: () => res, json: (body) => ok({ body }) };
    currency.convert({ query }, res, (err) => ok({ err }));
  });
  const reply = (status, body) => ({ status, ok: status < 400, json: async () => body });
  beforeEach(() => currency._cache.clear());
  afterEach(() => jest.restoreAllMocks());

  test('convierte usando la tasa de la API y cachea la respuesta', async () => {
    const f = jest.spyOn(global, 'fetch').mockResolvedValue(reply(200, { result: 'success', rates: { COP: 4000, EUR: 0.9 }, time_last_update_utc: 'hoy' }));
    expect((await call({ amount: '2.5', from: 'usd', to: 'cop' })).body).toEqual({ amount: 2.5, from: 'USD', to: 'COP', rate: 4000, result: 10000, actualizado: 'hoy' });
    await call({ amount: '1', from: 'USD', to: 'EUR' });
    expect(f).toHaveBeenCalledTimes(1); // la segunda conversión sale de la caché
  });
  test('valida parámetros antes de llamar a la API', async () => {
    const f = jest.spyOn(global, 'fetch');
    expect((await call({ amount: 'abc' })).err.status).toBe(400);
    expect((await call({ amount: '1', to: 'XX' })).err.status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  test('moneda no soportada -> 400', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(reply(200, { result: 'success', rates: { COP: 1 } }));
    expect((await call({ amount: '1', to: 'ZZZ' })).err.status).toBe(400);
  });
  test('API caída o respuesta inválida -> 502', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('timeout'));
    expect((await call({ amount: '1' })).err.status).toBe(502);
    jest.spyOn(global, 'fetch').mockResolvedValue(reply(500, { result: 'error' }));
    expect((await call({ amount: '1' })).err.status).toBe(502);
  });
});
