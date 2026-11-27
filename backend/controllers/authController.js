const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { httpError } = require('../middleware/error');

const sign = (u) => jwt.sign({ id: u._id, nombre: u.nombre, rol: u.rol }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '2h' });
const publico = (u) => ({ id: u._id, nombre: u.nombre, email: u.email, rol: u.rol });

exports.register = async (req, res, next) => {
  try {
    const { nombre, email, password } = req.body; // "rol" del body se ignora: nadie se auto-asigna admin
    // El correo definido en ADMIN_EMAIL obtiene rol admin al registrarse (primer administrador)
    const rol = process.env.ADMIN_EMAIL && email.toLowerCase() === process.env.ADMIN_EMAIL.toLowerCase() ? 'admin' : 'usuario';
    const user = await User.create({ nombre, email, rol, password: await bcrypt.hash(password, 10) });
    res.status(201).json({ token: sign(user), user: publico(user) });
  } catch (e) { next(e); }
};

exports.login = async (req, res, next) => {
  try {
    const user = await User.findOne({ email: String(req.body.email).toLowerCase() });
    // mismo mensaje para email o clave erróneos (no revelar cuál falló)
    if (!user || !(await bcrypt.compare(String(req.body.password), user.password))) throw httpError(401, 'Credenciales incorrectas');
    res.json({ token: sign(user), user: publico(user) });
  } catch (e) { next(e); }
};

exports.me = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) throw httpError(401, 'Usuario no existe');
    res.json(publico(user));
  } catch (e) { next(e); }
};

// ---- Solo admin ----
exports.listUsers = async (req, res, next) => {
  try { res.json((await User.find().sort('createdAt')).map(publico)); } catch (e) { next(e); }
};

exports.setRole = async (req, res, next) => {
  try {
    if (!['usuario', 'admin'].includes(req.body.rol)) throw httpError(400, 'rol debe ser "usuario" o "admin"');
    if (req.params.id === req.user.id) throw httpError(400, 'No puedes cambiar tu propio rol');
    const user = await User.findByIdAndUpdate(req.params.id, { rol: req.body.rol }, { new: true });
    if (!user) throw httpError(404, 'Usuario no encontrado');
    res.json(publico(user));
  } catch (e) { next(e); }
};
