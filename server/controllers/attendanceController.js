const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');
const Alert = require('../models/Alerts');
const env = require('../config/env');
const { asyncHandler, HttpError } = require('../middleware/errors');
const { dayKey, isLate } = require('../utils/time');
const { emit } = require('../utils/realtime');

/**
 * POST /api/attendance/check-in
 * Body: { employeeId, livenessVerified, challenge: string[], distance, camera }
 * A check-in is only accepted after the gesture-based liveness challenge succeeded;
 * otherwise it is rejected and a spoofing alert is raised.
 */
exports.checkIn = asyncHandler(async (req, res) => {
  const { employeeId, livenessVerified, challenge = [], distance, camera = 'Entrée principale' } = req.body || {};
  if (!employeeId) throw new HttpError(400, 'employeeId requis');

  const employee = await Employee.findById(employeeId);
  if (!employee || !employee.active) throw new HttpError(404, 'Employé introuvable');

  if (livenessVerified !== true) {
    const alert = await Alert.create({
      type: 'SPOOF_ATTEMPT',
      severity: 'critical',
      message: `Pointage refusé pour ${employee.name} : vérification gestuelle (liveness) échouée`,
      employee: employee._id,
      camera,
    });
    emit(req, 'alert:new', await alert.populate('employee', 'name matricule photo'));
    throw new HttpError(403, 'Vérification de présence réelle requise');
  }

  if (typeof distance === 'number' && distance > env.FACE_MATCH_THRESHOLD) {
    throw new HttpError(422, 'Correspondance faciale insuffisante');
  }

  const now = new Date();
  const day = dayKey(now);
  let record = await Attendance.findOne({ employee: employee._id, day });
  let created = false;
  if (!record) {
    record = await Attendance.create({
      employee: employee._id,
      day,
      checkIn: now,
      late: isLate(now, env.WORKDAY_START),
      livenessVerified: true,
      livenessChallenge: Array.isArray(challenge) ? challenge.slice(0, 5).map(String) : [],
      matchDistance: typeof distance === 'number' ? distance : undefined,
      camera,
    });
    created = true;
  }

  employee.status = 'Présent';
  employee.lastSeenAt = now;
  employee.lastZone = camera;
  await employee.save();

  const populated = await record.populate('employee', 'name matricule department photo');
  if (created) emit(req, 'attendance:new', populated);
  emit(req, 'employee:updated', employee);
  res.status(created ? 201 : 200).json({ created, attendance: populated });
});

exports.checkOut = asyncHandler(async (req, res) => {
  const { employeeId } = req.body || {};
  if (!employeeId) throw new HttpError(400, 'employeeId requis');
  const record = await Attendance.findOne({ employee: employeeId, day: dayKey() });
  if (!record) throw new HttpError(404, "Aucun pointage d'entrée aujourd'hui");
  record.checkOut = new Date();
  await record.save();
  const employee = await Employee.findByIdAndUpdate(employeeId, { status: 'Sorti', lastSeenAt: new Date() }, { new: true });
  emit(req, 'employee:updated', employee);
  emit(req, 'attendance:updated', await record.populate('employee', 'name matricule department photo'));
  res.json(record);
});

// GET /api/attendance?from=YYYY-MM-DD&to=YYYY-MM-DD&employee=<id>
exports.list = asyncHandler(async (req, res) => {
  const { from, to, employee } = req.query;
  const filter = {};
  if (from || to) {
    filter.day = {};
    if (from) filter.day.$gte = String(from);
    if (to) filter.day.$lte = String(to);
  }
  if (employee) filter.employee = employee;
  const records = await Attendance.find(filter)
    .sort({ day: -1, checkIn: -1 })
    .limit(1000)
    .populate('employee', 'name matricule department photo');
  res.json(records);
});

exports.today = asyncHandler(async (req, res) => {
  const day = dayKey();
  const [employees, records] = await Promise.all([
    Employee.find({ active: true }).sort({ name: 1 }),
    Attendance.find({ day }),
  ]);
  const byEmployee = new Map(records.map((r) => [String(r.employee), r]));
  const rows = employees.map((e) => ({ employee: e, attendance: byEmployee.get(String(e._id)) || null }));
  res.json({
    day,
    present: rows.filter((r) => r.attendance).length,
    absent: rows.filter((r) => !r.attendance).length,
    late: records.filter((r) => r.late).length,
    rows,
  });
});
