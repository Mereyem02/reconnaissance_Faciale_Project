const express = require('express');
const c = require('../controllers/employeeController');
const upload = require('../middleware/upload');

const router = express.Router();

router.get('/', c.list);
router.get('/descriptors', c.descriptors);
router.get('/:id', c.get);
router.post('/', upload.single('photo'), c.create);
router.put('/:id', upload.single('photo'), c.update);
router.delete('/:id', c.remove);
router.put('/:id/face', c.enrollFace);

module.exports = router;
