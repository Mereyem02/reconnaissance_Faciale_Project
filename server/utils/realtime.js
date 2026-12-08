// Emits a Socket.IO event to every connected dashboard, if Socket.IO is attached.
function emit(req, event, payload) {
  const io = req.app.get('io');
  if (io) io.emit(event, payload);
}

module.exports = { emit };
