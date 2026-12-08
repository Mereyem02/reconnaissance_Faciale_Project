const Admin = require('../models/Admins');
const { signToken } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../middleware/errors');

exports.login = asyncHandler(async (req, res) => {
  const { identifiant, motdepasse } = req.body || {};
  if (!identifiant || !motdepasse) throw new HttpError(400, 'Identifiant et mot de passe requis');

  const admin = await Admin.findOne({ identifiant: String(identifiant) }).select('+motdepasse');
  // Same message for unknown user and wrong password to avoid user enumeration.
  if (!admin || !(await admin.verifyPassword(String(motdepasse)))) {
    throw new HttpError(401, 'Identifiants incorrects');
  }

  res.json({ token: signToken(admin), admin: admin.toPublic() });
});

exports.me = asyncHandler(async (req, res) => {
  const admin = await Admin.findById(req.user.sub);
  if (!admin) throw new HttpError(404, 'Administrateur introuvable');
  res.json({ admin: admin.toPublic() });
});
