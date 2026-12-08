const express = require('express');
const c = require('../controllers/alertController');

const router = express.Router();

router.get('/', c.list);
router.post('/', c.create);
router.patch('/:id/resolve', c.resolve);

module.exports = router;
