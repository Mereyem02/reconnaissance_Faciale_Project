const fs = require('fs/promises');
const path = require('path');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Movement = require('../models/Movement');
const Alert = require('../models/Alerts');
const { asyncHandler, HttpError } = require('../middleware/errors');
const { isValidDescriptor } = require('../utils/faceMatch');
const { emit } = require('../utils/realtime');

const IMAGES_DIR = path.join(__dirname, '..', 'public', 'images');
const EDITABLE = ['matricule', 'name', 'email', 'department', 'position', 'riskLevel', 'active'];

function pickEditable(body) {
  const out = {};
  for (const key of EDITABLE) if (body[key] !== undefined) out[key] = body[key];
  if (body.authorizedZones !== undefined) {
    const zones = Array.isArray(body.authorizedZones) ? body.authorizedZones : String(body.authorizedZones).split(',');
    out.authorizedZones = zones.map((z) => z.trim()).filter(Boolean);
  }
  return out;
}

async function removePhoto(fileName) {
  if (!fileName) return;
  await fs.unlink(path.join(IMAGES_DIR, path.basename(fileName))).catch(() => {});
}

exports.list = asyncHandler(async (req, res) => {
  const { q, department } = req.query;
  const filter = {};
  if (department) filter.department = department;
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { matricule: rx }, { email: rx }, { department: rx }, { position: rx }];
  }
  const employees = await Employee.find(filter).sort({ name: 1 });
  res.json(employees);
});

// Gallery used by the live camera to recognise faces.
exports.descriptors = asyncHandler(async (req, res) => {
  const employees = await Employee.find({ active: true, descriptorCount: { $gt: 0 } })
    .select('+faceDescriptors name matricule photo authorizedZones');
  res.json(
    employees.map((e) => ({
      id: e._id,
      name: e.name,
      matricule: e.matricule,
      photo: e.photo,
      authorizedZones: e.authorizedZones,
      descriptors: e.faceDescriptors,
    }))
  );
});

exports.get = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) throw new HttpError(404, 'Employé introuvable');
  const [attendance, movements, alerts] = await Promise.all([
    Attendance.find({ employee: employee._id }).sort({ day: -1 }).limit(30),
    Movement.find({ employee: employee._id }).sort({ at: -1 }).limit(50),
    Alert.find({ employee: employee._id }).sort({ createdAt: -1 }).limit(20),
  ]);
  res.json({ employee, attendance, movements, alerts });
});

exports.create = asyncHandler(async (req, res) => {
  const data = pickEditable(req.body || {});
  if (req.file) data.photo = req.file.filename;
  try {
    const employee = await Employee.create(data);
    emit(req, 'employee:updated', employee);
    res.status(201).json(employee);
  } catch (err) {
    if (req.file) await removePhoto(req.file.filename);
    throw err;
  }
});

exports.update = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) throw new HttpError(404, 'Employé introuvable');
  Object.assign(employee, pickEditable(req.body || {}));
  if (req.file) {
    await removePhoto(employee.photo);
    employee.photo = req.file.filename;
  }
  await employee.save();
  emit(req, 'employee:updated', employee);
  res.json(employee);
});

exports.remove = asyncHandler(async (req, res) => {
  const employee = await Employee.findByIdAndDelete(req.params.id);
  if (!employee) throw new HttpError(404, 'Employé introuvable');
  await removePhoto(employee.photo);
  emit(req, 'employee:deleted', { id: employee._id });
  res.json({ message: 'Employé supprimé' });
});

// Body: { descriptors: number[][], mode?: 'replace' | 'append' }
exports.enrollFace = asyncHandler(async (req, res) => {
  const { descriptors, mode = 'replace' } = req.body || {};
  if (!Array.isArray(descriptors) || descriptors.length === 0 || !descriptors.every(isValidDescriptor)) {
    throw new HttpError(400, 'descriptors doit être une liste de vecteurs de 128 nombres');
  }
  if (descriptors.length > 10) throw new HttpError(400, '10 descripteurs maximum');

  const employee = await Employee.findById(req.params.id).select('+faceDescriptors');
  if (!employee) throw new HttpError(404, 'Employé introuvable');

  employee.faceDescriptors = mode === 'append' ? [...employee.faceDescriptors, ...descriptors].slice(-10) : descriptors;
  employee.descriptorCount = employee.faceDescriptors.length;
  await employee.save();
  emit(req, 'employee:updated', employee);
  res.json({ message: 'Visage enregistré', descriptorCount: employee.descriptorCount });
});
