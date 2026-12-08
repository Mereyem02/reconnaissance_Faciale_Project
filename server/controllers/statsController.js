const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Alert = require('../models/Alerts');
const Movement = require('../models/Movement');
const { asyncHandler } = require('../middleware/errors');
const { dayKey } = require('../utils/time');

function lastNDays(n) {
  const days = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(dayKey(d));
  }
  return days;
}

// GET /api/stats/overview — numbers for the dashboard cards and charts.
exports.overview = asyncHandler(async (req, res) => {
  const today = dayKey();
  const days = lastNDays(7);
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);

  const [totalEmployees, enrolled, todayRecords, openAlerts, weekAttendance, alertsByType, movementsToday] =
    await Promise.all([
      Employee.countDocuments({ active: true }),
      Employee.countDocuments({ active: true, descriptorCount: { $gt: 0 } }),
      Attendance.find({ day: today }),
      Alert.countDocuments({ resolved: false }),
      Attendance.aggregate([
        { $match: { day: { $in: days } } },
        { $group: { _id: '$day', present: { $sum: 1 }, late: { $sum: { $cond: ['$late', 1, 0] } } } },
      ]),
      Alert.aggregate([{ $match: { createdAt: { $gte: weekAgo } } }, { $group: { _id: '$type', count: { $sum: 1 } } }]),
      Movement.countDocuments({ at: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } }),
    ]);

  const byDay = new Map(weekAttendance.map((d) => [d._id, d]));
  res.json({
    totalEmployees,
    enrolled,
    presentToday: todayRecords.length,
    absentToday: Math.max(0, totalEmployees - todayRecords.length),
    lateToday: todayRecords.filter((r) => r.late).length,
    openAlerts,
    movementsToday,
    attendanceTrend: days.map((day) => ({
      day,
      present: byDay.get(day)?.present || 0,
      late: byDay.get(day)?.late || 0,
      absent: Math.max(0, totalEmployees - (byDay.get(day)?.present || 0)),
    })),
    alertsByType: alertsByType.map((a) => ({ type: a._id, count: a.count })),
  });
});
