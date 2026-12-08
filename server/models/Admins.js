const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const adminSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    identifiant: { type: String, required: true, unique: true, trim: true },
    motdepasse: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'security'], default: 'admin' },
    photo: { type: String },
  },
  { timestamps: true }
);

adminSchema.pre('save', async function hashPassword() {
  if (!this.isModified('motdepasse')) return;
  this.motdepasse = await bcrypt.hash(this.motdepasse, 10);
});

adminSchema.methods.verifyPassword = function verifyPassword(plain) {
  return bcrypt.compare(plain, this.motdepasse);
};

adminSchema.methods.toPublic = function toPublic() {
  return { id: this._id, nom: this.nom, identifiant: this.identifiant, role: this.role, photo: this.photo };
};

module.exports = mongoose.models.Admin || mongoose.model('Admin', adminSchema);
