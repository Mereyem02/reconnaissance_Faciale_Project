// Seeds an administrator account and a few demo employees.
// Usage: npm run seed  (from server/, or from the repo root) — reads MONGO_URI, ADMIN_ID, ADMIN_PASSWORD.
const mongoose = require('mongoose');
const env = require('../config/env');
const Admin = require('../models/Admins');
const Employee = require('../models/Employee');

const ADMIN_ID = process.env.ADMIN_ID || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'ChangeMe!2025';

const employees = [
  { matricule: 'LH-001', name: 'Mereyem Elhaouzi', email: 'm.elhaouzi@example.com', department: 'Informatique', position: 'Ingénieure logiciel (stagiaire)', authorizedZones: [] },
  { matricule: 'LH-002', name: 'Youssef Amrani', email: 'y.amrani@example.com', department: 'Production', position: 'Chef de quart', authorizedZones: ['Entrée', 'Atelier', 'Sortie'] },
  { matricule: 'LH-003', name: 'Salma Benali', email: 's.benali@example.com', department: 'Qualité', position: 'Technicienne laboratoire', authorizedZones: ['Entrée', 'Laboratoire', 'Sortie'] },
  { matricule: 'LH-004', name: 'Karim Ouazzani', email: 'k.ouazzani@example.com', department: 'Maintenance', position: 'Électromécanicien', authorizedZones: ['Entrée', 'Atelier', 'Sortie'] },
];

async function seed() {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  console.log('✅ MongoDB connecté');

  const existing = await Admin.findOne({ identifiant: ADMIN_ID });
  if (existing) {
    console.log(`ℹ️  Administrateur « ${ADMIN_ID} » déjà présent`);
  } else {
    await Admin.create({ nom: 'Administrateur', identifiant: ADMIN_ID, motdepasse: ADMIN_PASSWORD });
    console.log(`✅ Administrateur créé : ${ADMIN_ID} / ${ADMIN_PASSWORD}`);
  }

  for (const e of employees) {
    await Employee.updateOne({ matricule: e.matricule }, { $setOnInsert: e }, { upsert: true });
  }
  console.log(`✅ ${employees.length} employés de démonstration (enregistrez leur visage depuis l'interface)`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('❌ Seed échoué :', err.message);
  process.exit(1);
});
