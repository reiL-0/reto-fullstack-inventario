const router = require('express').Router();
const c = require('../controllers/currencyController');

router.get('/convert', c.convert);
router.get('/codes', c.codes);

module.exports = router;
