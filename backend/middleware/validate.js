const { isValidObjectId } = require('mongoose');
const { httpError } = require('./error');

// required(['a','b']) -> 400 si falta algún campo en el body
exports.required = (fields) => (req, res, next) => {
  const missing = fields.filter((f) => req.body[f] === undefined || req.body[f] === '');
  next(missing.length ? httpError(400, `Campos requeridos: ${missing.join(', ')}`) : undefined);
};

exports.validEmailPassword = (req, res, next) => {
  const { email, password, nombre } = req.body;
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email)) return next(httpError(400, 'Email inválido'));
  if (typeof password !== 'string' || password.length < 6) return next(httpError(400, 'La contraseña debe tener al menos 6 caracteres'));
  if (nombre !== undefined && (typeof nombre !== 'string' || nombre.length > 60)) return next(httpError(400, 'Nombre inválido'));
  next();
};

// Valida tipos y rangos del producto (en PUT solo los campos enviados).
// Rechaza objetos/arrays para que nada como { "$gt": "" } llegue a la base de datos.
exports.validProduct = (req, res, next) => {
  const { nombre, descripcion, precio, stock } = req.body;
  const errs = [];
  if (nombre !== undefined && (typeof nombre !== 'string' || !nombre.trim() || nombre.length > 100)) errs.push('nombre debe ser texto (1-100)');
  if (descripcion !== undefined && (typeof descripcion !== 'string' || descripcion.length > 500)) errs.push('descripcion debe ser texto (máx. 500)');
  if (precio !== undefined && (typeof precio !== 'number' || !Number.isFinite(precio) || precio < 0)) errs.push('precio debe ser un número ≥ 0');
  if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) errs.push('stock debe ser un entero ≥ 0');
  next(errs.length ? httpError(400, errs.join(', ')) : undefined);
};

exports.validId = (req, res, next) => next(isValidObjectId(req.params.id) ? undefined : httpError(400, 'ID inválido'));
