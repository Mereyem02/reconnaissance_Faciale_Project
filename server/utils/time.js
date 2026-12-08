// Date helpers for attendance: a "work day" is identified by its local YYYY-MM-DD key.

function dayKey(date = new Date()) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function isLate(checkIn, workdayStart = '08:30') {
  const [h, m] = workdayStart.split(':').map(Number);
  const d = new Date(checkIn);
  return d.getHours() * 60 + d.getMinutes() > h * 60 + m;
}

function minutesBetween(start, end) {
  if (!start || !end) return 0;
  return Math.max(0, Math.round((new Date(end) - new Date(start)) / 60000));
}

module.exports = { dayKey, isLate, minutesBetween };
