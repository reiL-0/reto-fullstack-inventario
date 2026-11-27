const Product = require('../models/Product');
const { httpError } = require('../middleware/error');

const fields = ({ nombre, descripcion, precio, stock }) => ({ nombre, descripcion, precio, stock });
const found = (p) => { if (!p) throw httpError(404, 'Producto no encontrado'); return p; };
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SORTS = ['nombre', '-nombre', 'precio', '-precio', 'stock', '-stock', 'createdAt', '-createdAt'];

// GET /api/products?page=1&limit=10&q=texto&minPrecio=0&maxPrecio=100&sort=-precio
// Paginación por offset (skip/limit). String(...) evita que ?q[$ne]= llegue como objeto (inyección NoSQL).
exports.list = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const filter = {};
    if (req.query.q) filter.nombre = { $regex: escapeRegex(String(req.query.q).slice(0, 100)), $options: 'i' };
    const min = parseFloat(req.query.minPrecio), max = parseFloat(req.query.maxPrecio);
    if (!isNaN(min) || !isNaN(max)) filter.precio = { ...(!isNaN(min) && { $gte: min }), ...(!isNaN(max) && { $lte: max }) };
    const sort = SORTS.includes(String(req.query.sort)) ? String(req.query.sort) : '-createdAt';

    const [data, total] = await Promise.all([
      Product.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate('creadoPor', 'nombre'),
      Product.countDocuments(filter)
    ]);
    res.json({ data, page, limit, total, pages: Math.ceil(total / limit) });
  } catch (e) { next(e); }
};

exports.get = async (req, res, next) => {
  try { res.json(found(await Product.findById(req.params.id).populate('creadoPor', 'nombre'))); } catch (e) { next(e); }
};

exports.create = async (req, res, next) => {
  try { res.status(201).json(await Product.create({ ...fields(req.body), creadoPor: req.user.id })); } catch (e) { next(e); }
};

// Un usuario solo modifica/elimina sus productos; el admin, cualquiera.
const owned = async (req) => {
  const p = found(await Product.findById(req.params.id));
  if (req.user.rol !== 'admin' && String(p.creadoPor) !== req.user.id) throw httpError(403, 'Solo el creador o un admin puede modificar este producto');
  return p;
};

exports.update = async (req, res, next) => {
  try {
    const p = await owned(req);
    for (const [k, v] of Object.entries(fields(req.body))) if (v !== undefined) p[k] = v;
    res.json(await p.save());
  } catch (e) { next(e); }
};

exports.remove = async (req, res, next) => {
  try { await (await owned(req)).deleteOne(); res.json({ mensaje: 'Producto eliminado' }); } catch (e) { next(e); }
};
