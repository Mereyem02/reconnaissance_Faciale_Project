const Alert = require('../models/Alerts');
const { asyncHandler, HttpError } = require('../middleware/errors');
const { emit } = require('../utils/realtime');

const SEVERITY_BY_TYPE = {
  SPOOF_ATTEMPT: 'critical',
  UNAUTHORIZED_ZONE: 'critical',
  UNKNOWN_FACE: 'warning',
  MULTIPLE_FACES: 'warning',
  DROWSINESS: 'info',
  MANUAL: 'warning',
};

// GET /api/alerts?resolved=false&type=SPOOF_ATTEMPT&limit=100
exports.list = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.resolved !== undefined) filter.resolved = req.query.resolved === 'true';
  if (req.query.type) filter.type = req.query.type;
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const alerts = await Alert.find(filter).sort({ createdAt: -1 }).limit(limit).populate('employee', 'name matricule photo');
  res.json(alerts);
});

exports.create = asyncHandler(async (req, res) => {
  const { type, message, employeeId, camera, zone, snapshot } = req.body || {};
  if (!Alert.TYPES.includes(type)) throw new HttpError(400, "Type d'alerte invalide");
  if (!message) throw new HttpError(400, 'message requis');
  if (snapshot && (typeof snapshot !== 'string' || snapshot.length > 200_000)) {
    throw new HttpError(400, 'Capture trop volumineuse');
  }
  const alert = await Alert.create({
    type,
    severity: SEVERITY_BY_TYPE[type],
    message: String(message).slice(0, 500),
    employee: employeeId || undefined,
    camera,
    zone,
    snapshot,
  });
  const populated = await alert.populate('employee', 'name matricule photo');
  emit(req, 'alert:new', populated);
  res.status(201).json(populated);
});

exports.resolve = asyncHandler(async (req, res) => {
  const alert = await Alert.findByIdAndUpdate(
    req.params.id,
    { resolved: true, resolvedAt: new Date(), resolvedBy: req.user && req.user.sub },
    { new: true }
  ).populate('employee', 'name matricule photo');
  if (!alert) throw new HttpError(404, 'Alerte introuvable');
  emit(req, 'alert:resolved', alert);
  res.json(alert);
});
