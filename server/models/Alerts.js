const mongoose = require('mongoose');

const ALERT_TYPES = [
  'SPOOF_ATTEMPT', // photo/screen presented: liveness gestures failed
  'UNKNOWN_FACE', // unrecognised person on camera
  'UNAUTHORIZED_ZONE', // known employee in a zone they are not allowed in
  'MULTIPLE_FACES', // several faces during a single check-in (tailgating)
  'DROWSINESS', // eyes closed for a long time
  'MANUAL', // raised by an operator
];

const alertSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ALERT_TYPES, required: true },
    severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'warning' },
    message: { type: String, required: true },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    camera: { type: String },
    zone: { type: String },
    snapshot: { type: String }, // optional small JPEG data URL captured at alert time
    resolved: { type: Boolean, default: false },
    resolvedAt: { type: Date },
    resolvedBy: { type: String },
  },
  { timestamps: true }
);

alertSchema.index({ createdAt: -1 });
alertSchema.statics.TYPES = ALERT_TYPES;

module.exports = mongoose.models.Alert || mongoose.model('Alert', alertSchema);
