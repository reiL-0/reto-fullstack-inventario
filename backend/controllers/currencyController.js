// Integración con API externa REST: ExchangeRate-API (https://open.er-api.com, gratuita, sin API key)
const { httpError } = require('../middleware/error');

const API = process.env.FX_API_URL || 'https://open.er-api.com/v6/latest';
const TTL = 60 * 60 * 1000; // la API actualiza 1 vez al día; cacheamos 1 h para no abusar
const cache = new Map();    // base -> { at, data }  (ponytail: caché en memoria por proceso; Redis si hay varias instancias)

async function getRates(base) {
  const hit = cache.get(base);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  let res;
  try {
    res = await fetch(`${API}/${base}`, { signal: AbortSignal.timeout(5000) });
  } catch {
    throw httpError(502, 'El servicio de tasas de cambio no responde');
  }
  const body = await res.json().catch(() => null);
  if (res.status === 404 || body?.['error-type'] === 'unsupported-code') throw httpError(400, `Moneda no soportada: ${base}`);
  if (!res.ok || body?.result !== 'success' || typeof body.rates !== 'object') throw httpError(502, 'Respuesta inválida del servicio de tasas de cambio');
  const data = { base, rates: body.rates, actualizado: body.time_last_update_utc };
  cache.set(base, { at: Date.now(), data });
  return data;
}

const code = (v, def) => {
  const c = String(v ?? def).toUpperCase();
  if (!/^[A-Z]{3}$/.test(c)) throw httpError(400, 'Código de moneda inválido (ej. USD, COP, EUR)');
  return c;
};

// GET /api/currency/convert?amount=10&from=USD&to=COP
exports.convert = async (req, res, next) => {
  try {
    const amount = Number(req.query.amount);
    if (!Number.isFinite(amount) || amount < 0) throw httpError(400, 'amount debe ser un número ≥ 0');
    const from = code(req.query.from, 'USD'), to = code(req.query.to, 'COP');
    const { rates, actualizado } = await getRates(from);
    if (!(to in rates)) throw httpError(400, `Moneda no soportada: ${to}`);
    res.json({ amount, from, to, rate: rates[to], result: Math.round(amount * rates[to] * 100) / 100, actualizado });
  } catch (e) { next(e); }
};

// GET /api/currency/codes -> lista de monedas disponibles
exports.codes = async (req, res, next) => {
  try { res.json(Object.keys((await getRates('USD')).rates)); } catch (e) { next(e); }
};

exports._cache = cache; // para pruebas
