const jwt = require('jsonwebtoken');
const { httpError } = require('./error');

// Exige cabecera "Authorization: Bearer <token>". Deja en req.user = { id, nombre, rol }
const auth = (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token) return next(httpError(401, 'Token requerido'));
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    next();
  } catch {
    next(httpError(401, 'Token inválido o expirado'));
  }
};

// Autorización por rol: router.get('/', auth, permit('admin'), ...)
const permit = (...roles) => (req, res, next) =>
  next(roles.includes(req.user.rol) ? undefined : httpError(403, 'No tienes permiso para esta acción'));

module.exports = { auth, permit };
