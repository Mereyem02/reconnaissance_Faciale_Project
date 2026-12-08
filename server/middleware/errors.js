const mongoose = require('mongoose');

// Wraps an async route handler so rejected promises reach the error handler.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function notFound(req, res) {
  res.status(404).json({ message: `Route introuvable : ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ message: 'Données invalides', details: Object.values(err.errors).map((e) => e.message) });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: 'Identifiant invalide' });
  }
  if (err && err.code === 11000) {
    return res.status(409).json({ message: 'Cette valeur existe déjà', fields: Object.keys(err.keyValue || {}) });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  return res.status(status).json({ message: status >= 500 ? 'Erreur serveur' : err.message });
}

module.exports = { asyncHandler, HttpError, notFound, errorHandler };
