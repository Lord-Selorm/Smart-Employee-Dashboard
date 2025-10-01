const User = require('./User');
const Attendance = require('./Attendance');

// Set up associations
const setupAssociations = () => {
  // User has many Attendance records
  User.hasMany(Attendance, {
    foreignKey: 'userId',
    as: 'attendanceRecords',
  });

  // Attendance belongs to User
  Attendance.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user',
  });
};

module.exports = {
  User,
  Attendance,
  setupAssociations,
};
