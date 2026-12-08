const mongoose = require('mongoose');
const { isValidDescriptor } = require('../utils/faceMatch');

const employeeSchema = new mongoose.Schema(
  {
    matricule: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    department: { type: String, trim: true, default: '' },
    position: { type: String, trim: true, default: '' },
    photo: { type: String, default: '' }, // file name in server/public/images
    // One or more 128-d face-api.js descriptors captured at enrollment.
    faceDescriptors: {
      type: [[Number]],
      default: [],
      select: false,
      validate: {
        validator: (arr) => arr.every(isValidDescriptor),
        message: 'Chaque descripteur facial doit contenir 128 valeurs numériques',
      },
    },
    descriptorCount: { type: Number, default: 0 },
    // Zones the employee is allowed to enter (empty = all zones).
    authorizedZones: { type: [String], default: [] },
    status: { type: String, enum: ['Présent', 'Absent', 'Sorti'], default: 'Absent' },
    riskLevel: { type: String, enum: ['Faible', 'Moyen', 'Élevé'], default: 'Faible' },
    lastSeenAt: { type: Date },
    lastZone: { type: String },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

employeeSchema.virtual('enrolled').get(function enrolled() {
  return this.descriptorCount > 0;
});

module.exports = mongoose.models.Employee || mongoose.model('Employee', employeeSchema);
