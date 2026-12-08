const Movement = require('../models/Movement');
const Employee = require('../models/Employee');
const Alert = require('../models/Alerts');
const { asyncHandler, HttpError } = require('../middleware/errors');
const { emit } = require('../utils/realtime');

const EXIT_ZONES = ['Sortie', 'Exit'];

function directionFor(fromZone, toZone) {
  if (EXIT_ZONES.includes(toZone)) return 'sortie';
  if (!fromZone || EXIT_ZONES.includes(fromZone)) return 'entrée';
  return 'déplacement';
}

/**
 * POST /api/movements
 * Body: { employeeId?, label?, trackId?, camera, fromZone?, toZone }
 * Logs a zone transition for a tracked face and raises an alert when an employee
 * enters a zone that is not in their authorizedZones list.
 */
exports.create = asyncHandler(async (req, res) => {
  const { employeeId, label, trackId, camera, fromZone, toZone } = req.body || {};
  if (!camera || !toZone) throw new HttpError(400, 'camera et toZone requis');

  let employee = null;
  if (employeeId) {
    employee = await Employee.findById(employeeId);
    if (!employee) throw new HttpError(404, 'Employé introuvable');
  }

  const authorized = !employee || employee.authorizedZones.length === 0 || employee.authorizedZones.includes(toZone);
  const movement = await Movement.create({
    employee: employee ? employee._id : undefined,
    label: employee ? employee.name : label || 'Inconnu',
    trackId,
    camera,
    fromZone,
    toZone,
    direction: directionFor(fromZone, toZone),
    authorized,
  });

  if (employee) {
    employee.lastSeenAt = movement.at;
    employee.lastZone = toZone;
    if (movement.direction === 'sortie') employee.status = 'Sorti';
    await employee.save();
    emit(req, 'employee:updated', employee);
  }

  if (!authorized) {
    const alert = await Alert.create({
      type: 'UNAUTHORIZED_ZONE',
      severity: 'critical',
      message: `${employee.name} est entré(e) dans la zone non autorisée « ${toZone} »`,
      employee: employee._id,
      camera,
      zone: toZone,
    });
    emit(req, 'alert:new', await alert.populate('employee', 'name matricule photo'));
  }

  const populated = await movement.populate('employee', 'name matricule photo');
  emit(req, 'movement:new', populated);
  res.status(201).json(populated);
});

// GET /api/movements?employee=<id>&camera=<name>&limit=100
exports.list = asyncHandler(async (req, res) => {
  const { employee, camera } = req.query;
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const filter = {};
  if (employee) filter.employee = employee;
  if (camera) filter.camera = camera;
  const items = await Movement.find(filter).sort({ at: -1 }).limit(limit).populate('employee', 'name matricule photo');
  res.json(items);
});

exports.directionFor = directionFor;
