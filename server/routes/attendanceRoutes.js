const express = require('express');
const c = require('../controllers/attendanceController');

const router = express.Router();

router.get('/', c.list);
router.get('/today', c.today);
router.post('/check-in', c.checkIn);
router.post('/check-out', c.checkOut);

module.exports = router;
