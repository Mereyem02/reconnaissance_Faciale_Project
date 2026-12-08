const mongoose = require('mongoose');

// One document per employee per work day.
const attendanceSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    day: { type: String, required: true }, // YYYY-MM-DD
    checkIn: { type: Date, required: true },
    checkOut: { type: Date },
    late: { type: Boolean, default: false },
    // Whether the check-in passed the gesture-based liveness challenge.
    livenessVerified: { type: Boolean, default: false },
    livenessChallenge: { type: [String], default: [] },
    matchDistance: { type: Number },
    camera: { type: String, default: 'Entrée principale' },
  },
  { timestamps: true }
);

attendanceSchema.index({ employee: 1, day: 1 }, { unique: true });
attendanceSchema.index({ day: 1 });

module.exports = mongoose.models.Attendance || mongoose.model('Attendance', attendanceSchema);
