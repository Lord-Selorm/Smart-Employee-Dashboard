module.exports = (sequelize, DataTypes) => {
  const { Op } = require('sequelize');
  
  const Attendance = sequelize.define('Attendance', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id',
      },
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      validate: {
        notNull: { msg: 'Please add a date' },
        notEmpty: { msg: 'Please add a date' },
      },
    },
    checkIn: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    checkOut: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('present', 'absent', 'late', 'half-day', 'on-leave'),
      defaultValue: 'absent',
    },
    ipAddress: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    location: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    hoursWorked: {
      type: DataTypes.INTEGER, // in minutes
      allowNull: true,
    },
    isApproved: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    approvedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'Users',
        key: 'id',
      },
    },
    approvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    deviceInfo: {
      type: DataTypes.JSON,
      allowNull: true,
    },
  }, {
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['userId', 'date'],
      },
    ],
    hooks: {
      beforeSave: async (attendance) => {
        // Calculate hours worked if both check-in and check-out are present
        if (attendance.checkIn && attendance.checkOut) {
          const diffMs = new Date(attendance.checkOut) - new Date(attendance.checkIn);
          attendance.hoursWorked = Math.round(diffMs / (1000 * 60)); // Convert to minutes
          
          // Auto-approve if check-in and check-out are present
          if (attendance.isNewRecord || attendance.changed('checkOut')) {
            attendance.isApproved = true;
            attendance.approvedAt = new Date();
          }
        }
      },
    },
  });

  // Instance method to get formatted check-in time
  Attendance.prototype.getCheckInTime = function() {
    return this.checkIn ? this.checkIn.toLocaleTimeString() : 'N/A';
  };

  // Instance method to get formatted check-out time
  Attendance.prototype.getCheckOutTime = function() {
    return this.checkOut ? this.checkOut.toLocaleTimeString() : 'N/A';
  };

  // Instance method to get formatted date
  Attendance.prototype.getFormattedDate = function() {
    return this.date.toLocaleDateString();
  };

  // Instance method to get formatted hours worked
  Attendance.prototype.getFormattedHoursWorked = function() {
    if (!this.hoursWorked) return 'N/A';
    const hours = Math.floor(this.hoursWorked / 60);
    const minutes = this.hoursWorked % 60;
    return `${hours}h ${minutes}m`;
  };

  // Class method to get monthly attendance summary
  Attendance.getMonthlySummary = async function(userId, year, month) {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);

    const attendance = await this.findAll({
      where: {
        userId,
        date: {
          [Op.gte]: startDate,
          [Op.lte]: endDate,
        },
      },
      order: [['date', 'ASC']],
    });

    // Calculate total hours for the month
    const totalMinutes = attendance.reduce((sum, record) => {
      return sum + (record.hoursWorked || 0);
    }, 0);

    const totalHours = Math.round((totalMinutes / 60) * 10) / 10; // 1 decimal place

    return {
      records: attendance,
      totalHours,
      daysPresent: attendance.filter(a => a.status === 'present').length,
      daysAbsent: attendance.filter(a => a.status === 'absent').length,
      daysLate: attendance.filter(a => a.status === 'late').length,
    };
  };

  // Define associations
  Attendance.associate = function(models) {
    Attendance.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user',
    });
    
    Attendance.belongsTo(models.User, {
      foreignKey: 'approvedBy',
      as: 'approvedByUser',
    });
  };

  return Attendance;
};
