const jwt = require('jsonwebtoken');
const env = require('../config/env');

function signToken(admin) {
  return jwt.sign({ sub: String(admin._id), role: admin.role || 'admin' }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

// Requires a valid "Authorization: Bearer <token>" header.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Authentification requise' });
  }
  try {
    req.user = jwt.verify(token, env.JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ message: 'Session expirée ou jeton invalide' });
  }
}

module.exports = { signToken, requireAuth };
