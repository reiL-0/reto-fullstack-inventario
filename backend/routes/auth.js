const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/authController');
const { auth, permit } = require('../middleware/auth');
const { required, validEmailPassword, validId } = require('../middleware/validate');

// Frena fuerza bruta: 20 intentos por IP cada 15 min
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: process.env.NODE_ENV === 'test' ? 1000 : 20, message: { error: 'Demasiados intentos, espera unos minutos' } });

router.post('/register', limiter, required(['nombre', 'email', 'password']), validEmailPassword, c.register);
router.post('/login', limiter, required(['email', 'password']), c.login);
router.get('/me', auth, c.me);

// Sección de administración
router.get('/users', auth, permit('admin'), c.listUsers);
router.patch('/users/:id/rol', auth, permit('admin'), validId, required(['rol']), c.setRole);

module.exports = router;
