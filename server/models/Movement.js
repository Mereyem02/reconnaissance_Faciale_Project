const mongoose = require('mongoose');

// A zone transition of a tracked person, as seen by a camera.
const movementSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }, // null = unknown person
    label: { type: String, default: 'Inconnu' },
    trackId: { type: Number },
    camera: { type: String, required: true },
    fromZone: { type: String },
    toZone: { type: String, required: true },
    direction: { type: String, enum: ['entrée', 'sortie', 'déplacement'], default: 'déplacement' },
    authorized: { type: Boolean, default: true },
    at: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

movementSchema.index({ at: -1 });
movementSchema.index({ employee: 1, at: -1 });

module.exports = mongoose.models.Movement || mongoose.model('Movement', movementSchema);
