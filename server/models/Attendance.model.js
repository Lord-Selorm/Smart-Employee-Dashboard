const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Attendance = sequelize.define('Attendance', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Date is required',
        },
        isDate: {
          msg: 'Please provide a valid date',
        },
      },
    },
    checkIn: {
      type: DataTypes.TIME,
      allowNull: true,
    },
    checkOut: {
      type: DataTypes.TIME,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('present', 'absent', 'half-day', 'leave'),
      defaultValue: 'absent',
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    totalHours: {
      type: DataTypes.FLOAT,
      allowNull: true,
    },
  }, {
    timestamps: true,
    underscored: true,
    tableName: 'attendances',
  });

  // Set up associations
  Attendance.associate = (models) => {
    Attendance.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user',
    });
  };

  // Calculate total hours worked
  Attendance.beforeSave(async (attendance) => {
    if (attendance.checkIn && attendance.checkOut) {
      const checkIn = new Date(`1970-01-01T${attendance.checkIn}Z`);
      const checkOut = new Date(`1970-01-01T${attendance.checkOut}Z`);
      const diffMs = checkOut - checkIn;
      attendance.totalHours = diffMs / (1000 * 60 * 60); // Convert to hours
    } else {
      attendance.totalHours = null;
    }
  });

  return Attendance;
};
