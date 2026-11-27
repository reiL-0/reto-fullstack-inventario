const router = require('express').Router();
const c = require('../controllers/productController');
const { auth } = require('../middleware/auth');
const { required, validProduct, validId } = require('../middleware/validate');

// Lectura abierta (con filtros y paginación)
router.get('/', c.list);
router.get('/:id', validId, c.get);

// Escritura: JWT + validación. Modificar/eliminar: creador o admin (ver controlador)
router.post('/', auth, required(['nombre', 'precio']), validProduct, c.create);
router.put('/:id', auth, validId, validProduct, c.update);
router.delete('/:id', auth, validId, c.remove);

module.exports = router;
