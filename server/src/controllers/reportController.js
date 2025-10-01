const ErrorResponse = require('../utils/errorResponse');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const ExcelJS = require('exceljs');
const moment = require('moment');

// @desc    Get attendance report
// @route   GET /api/reports/attendance
// @access  Private/Admin
// @query   startDate, endDate, department, status
exports.getAttendanceReport = async (req, res, next) => {
  try {
    const { startDate, endDate, department, status } = req.query;
    
    // Build query
    const query = {};
    
    // Date range
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.date.$lte = end;
      }
    }
    
    // Status filter
    if (status) {
      query.status = status;
    }
    
    // Department filter
    let employeeFilter = {};
    if (department) {
      employeeFilter.department = department;
    }
    
    // Get employees based on department filter
    const employees = await User.find(employeeFilter).select('_id');
    const employeeIds = employees.map(emp => emp._id);
    
    // Add employee filter to query
    if (employeeIds.length > 0) {
      query.employee = { $in: employeeIds };
    }
    
    // Get attendance records with employee details
    const attendances = await Attendance.find(query)
      .populate({
        path: 'employee',
        select: 'name employeeId department position',
        match: employeeFilter
      })
      .sort('-date')
      .lean();
    
    // Filter out null employees (in case of department filter)
    const filteredAttendances = attendances.filter(a => a.employee);
    
    // Calculate summary
    const summary = {
      total: filteredAttendances.length,
      present: filteredAttendances.filter(a => a.status === 'present').length,
      absent: filteredAttendances.filter(a => a.status === 'absent').length,
      late: filteredAttendances.filter(a => a.status === 'late').length,
      halfDay: filteredAttendances.filter(a => a.status === 'half-day').length,
      onLeave: filteredAttendances.filter(a => a.status === 'on-leave').length,
      departments: {},
      employees: {}
    };
    
    // Calculate department-wise summary
    filteredAttendances.forEach(att => {
      const dept = att.employee.department || 'Unassigned';
      
      // Initialize department in summary if not exists
      if (!summary.departments[dept]) {
        summary.departments[dept] = {
          present: 0,
          absent: 0,
          late: 0,
          halfDay: 0,
          onLeave: 0,
          total: 0
        };
      }
      
      // Update department summary
      summary.departments[dept][att.status]++;
      summary.departments[dept].total++;
      
      // Initialize employee in summary if not exists
      const empId = att.employee._id.toString();
      if (!summary.employees[empId]) {
        summary.employees[empId] = {
          name: att.employee.name,
          employeeId: att.employee.employeeId,
          department: att.employee.department,
          position: att.employee.position,
          present: 0,
          absent: 0,
          late: 0,
          halfDay: 0,
          onLeave: 0,
          total: 0
        };
      }
      
      // Update employee summary
      summary.employees[empId][att.status]++;
      summary.employees[empId].total++;
    });
    
    // Convert employees object to array
    const employeeSummary = Object.values(summary.employees);
    
    res.status(200).json({
      success: true,
      count: filteredAttendances.length,
      summary: {
        ...summary,
        employees: employeeSummary
      },
      data: filteredAttendances
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get employee report
// @route   GET /api/reports/employee/:employeeId
// @access  Private/Admin
// @query   startDate, endDate
exports.getEmployeeReport = async (req, res, next) => {
  try {
    const { employeeId } = req.params;
    const { startDate, endDate } = req.query;
    
    // Check if employee exists
    const employee = await User.findById(employeeId).select('name employeeId department position');
    
    if (!employee) {
      return next(
        new ErrorResponse(`Employee not found with id of ${employeeId}`, 404)
      );
    }
    
    // Build query
    const query = { employee: employeeId };
    
    // Date range
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.date.$lte = end;
      }
    }
    
    // Get attendance records
    const attendances = await Attendance.find(query)
      .sort('-date')
      .lean();
    
    // Calculate summary
    const summary = {
      total: attendances.length,
      present: attendances.filter(a => a.status === 'present').length,
      absent: attendances.filter(a => a.status === 'absent').length,
      late: attendances.filter(a => a.status === 'late').length,
      halfDay: attendances.filter(a => a.status === 'half-day').length,
      onLeave: attendances.filter(a => a.status === 'on-leave').length,
      totalHoursWorked: attendances.reduce((total, a) => total + (a.hoursWorked || 0), 0) / 60, // Convert minutes to hours
      averageHoursPerDay: attendances.length > 0 
        ? (attendances.reduce((total, a) => total + (a.hoursWorked || 0), 0) / attendances.length) / 60
        : 0
    };
    
    // Group by month for trend analysis
    const monthlyTrend = {};
    attendances.forEach(att => {
      const monthYear = moment(att.date).format('YYYY-MM');
      
      if (!monthlyTrend[monthYear]) {
        monthlyTrend[monthYear] = {
          present: 0,
          absent: 0,
          late: 0,
          halfDay: 0,
          onLeave: 0,
          totalHours: 0,
          days: 0
        };
      }
      
      monthlyTrend[monthYear][att.status]++;
      monthlyTrend[monthYear].totalHours += (att.hoursWorked || 0) / 60; // Convert to hours
      monthlyTrend[monthYear].days++;
    });
    
    res.status(200).json({
      success: true,
      employee,
      summary,
      monthlyTrend,
      data: attendances
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get department report
// @route   GET /api/reports/department/:department
// @access  Private/Admin
// @query   startDate, endDate
exports.getDepartmentReport = async (req, res, next) => {
  try {
    const { department } = req.params;
    const { startDate, endDate } = req.query;
    
    // Get all employees in the department
    const employees = await User.find({ department }).select('_id name employeeId position');
    const employeeIds = employees.map(emp => emp._id);
    
    if (employeeIds.length === 0) {
      return res.status(200).json({
        success: true,
        department,
        summary: {
          totalEmployees: 0,
          present: 0,
          absent: 0,
          late: 0,
          halfDay: 0,
          onLeave: 0,
          averageAttendance: 0,
          employees: []
        },
        data: []
      });
    }
    
    // Build query
    const query = { employee: { $in: employeeIds } };
    
    // Date range
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.date.$lte = end;
      }
    }
    
    // Get attendance records
    const attendances = await Attendance.find(query)
      .populate({
        path: 'employee',
        select: 'name employeeId position'
      })
      .sort('-date')
      .lean();
    
    // Calculate summary
    const summary = {
      totalEmployees: employees.length,
      present: attendances.filter(a => a.status === 'present').length,
      absent: attendances.filter(a => a.status === 'absent').length,
      late: attendances.filter(a => a.status === 'late').length,
      halfDay: attendances.filter(a => a.status === 'half-day').length,
      onLeave: attendances.filter(a => a.status === 'on-leave').length,
      averageAttendance: 0,
      employees: []
    };
    
    // Calculate employee-wise summary
    const employeeSummary = {};
    
    // Initialize all employees
    employees.forEach(emp => {
      const empId = emp._id.toString();
      employeeSummary[empId] = {
        ...emp,
        present: 0,
        absent: 0,
        late: 0,
        halfDay: 0,
        onLeave: 0,
        total: 0,
        attendancePercentage: 0
      };
    });
    
    // Count attendance for each employee
    attendances.forEach(att => {
      const empId = att.employee._id.toString();
      if (employeeSummary[empId]) {
        employeeSummary[empId][att.status]++;
        employeeSummary[empId].total++;
      }
    });
    
    // Calculate attendance percentage for each employee
    Object.values(employeeSummary).forEach(emp => {
      const totalDays = emp.present + emp.absent + emp.late + emp.halfDay + emp.onLeave;
      emp.attendancePercentage = totalDays > 0 
        ? Math.round(((emp.present + emp.halfDay * 0.5) / totalDays) * 100) 
        : 0;
    });
    
    // Calculate department average attendance
    const totalPercentage = Object.values(employeeSummary).reduce(
      (sum, emp) => sum + emp.attendancePercentage, 0
    );
    
    summary.averageAttendance = employees.length > 0 
      ? Math.round(totalPercentage / employees.length) 
      : 0;
    
    // Convert employee summary to array
    summary.employees = Object.values(employeeSummary);
    
    res.status(200).json({
      success: true,
      department,
      summary,
      data: attendances
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Export attendance report to Excel
// @route   GET /api/reports/export/attendance
// @access  Private/Admin
// @query   startDate, endDate, department, status
exports.exportAttendanceReport = async (req, res, next) => {
  try {
    // Reuse the getAttendanceReport function to get the data
    req.query.export = true;
    await exports.getAttendanceReport(req, res, next);
    
    if (!res.headersSent) {
      const { summary, data } = res.reportData;
      
      // Create a new workbook and worksheet
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Attendance Report');
      
      // Add headers
      worksheet.columns = [
        { header: 'Date', key: 'date', width: 15 },
        { header: 'Employee ID', key: 'employeeId', width: 15 },
        { header: 'Name', key: 'name', width: 25 },
        { header: 'Department', key: 'department', width: 20 },
        { header: 'Position', key: 'position', width: 20 },
        { header: 'Status', key: 'status', width: 15 },
        { header: 'Check In', key: 'checkIn', width: 20 },
        { header: 'Check Out', key: 'checkOut', width: 20 },
        { header: 'Hours Worked', key: 'hoursWorked', width: 15 },
        { header: 'Notes', key: 'notes', width: 30 }
      ];
      
      // Format date and time
      const formatDate = (date) => date ? moment(date).format('YYYY-MM-DD') : '';
      const formatTime = (date) => date ? moment(date).format('HH:mm') : '';
      const formatHours = (minutes) => {
        if (!minutes) return '0h 0m';
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours}h ${mins}m`;
      };
      
      // Add data rows
      data.forEach(att => {
        worksheet.addRow({
          date: formatDate(att.date),
          employeeId: att.employee.employeeId,
          name: att.employee.name,
          department: att.employee.department,
          position: att.employee.position,
          status: att.status.charAt(0).toUpperCase() + att.status.slice(1).replace('-', ' '),
          checkIn: formatTime(att.checkIn),
          checkOut: formatTime(att.checkOut),
          hoursWorked: formatHours(att.hoursWorked),
          notes: att.notes || ''
        });
      });
      
      // Add summary sheet
      const summarySheet = workbook.addWorksheet('Summary');
      
      // Add summary data
      summarySheet.addRow(['Attendance Summary']);
      summarySheet.addRow(['Total Records', summary.total]);
      summarySheet.addRow(['Present', summary.present]);
      summarySheet.addRow(['Absent', summary.absent]);
      summarySheet.addRow(['Late', summary.late]);
      summarySheet.addRow(['Half Day', summary.halfDay]);
      summarySheet.addRow(['On Leave', summary.onLeave]);
      
      // Add department summary
      summarySheet.addRow([]);
      summarySheet.addRow(['Department Summary']);
      summarySheet.addRow(['Department', 'Present', 'Absent', 'Late', 'Half Day', 'On Leave', 'Total']);
      
      Object.entries(summary.departments).forEach(([dept, stats]) => {
        summarySheet.addRow([
          dept,
          stats.present,
          stats.absent,
          stats.late,
          stats.halfDay,
          stats.onLeave,
          stats.total
        ]);
      });
      
      // Set response headers for file download
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename=attendance_report.xlsx'
      );
      
      // Write the workbook to the response
      await workbook.xlsx.write(res);
      res.end();
    }
  } catch (err) {
    next(err);
  }
};

// @desc    Export employee report to Excel
// @route   GET /api/reports/export/employee/:employeeId
// @access  Private/Admin
// @query   startDate, endDate
exports.exportEmployeeReport = async (req, res, next) => {
  try {
    // Reuse the getEmployeeReport function to get the data
    req.query.export = true;
    await exports.getEmployeeReport(req, res, next);
    
    if (!res.headersSent) {
      const { employee, summary, monthlyTrend, data } = res.reportData;
      
      // Create a new workbook and worksheet
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Employee Report');
      
      // Add employee details
      worksheet.addRow(['Employee Details']);
      worksheet.addRow(['Name', employee.name]);
      worksheet.addRow(['Employee ID', employee.employeeId]);
      worksheet.addRow(['Department', employee.department]);
      worksheet.addRow(['Position', employee.position]);
      worksheet.addRow([]);
      
      // Add summary
      worksheet.addRow(['Attendance Summary']);
      worksheet.addRow(['Total Days', summary.total]);
      worksheet.addRow(['Present', summary.present]);
      worksheet.addRow(['Absent', summary.absent]);
      worksheet.addRow(['Late', summary.late]);
      worksheet.addRow(['Half Day', summary.halfDay]);
      worksheet.addRow(['On Leave', summary.onLeave]);
      worksheet.addRow(['Total Hours Worked', (summary.totalHoursWorked || 0).toFixed(2) + ' hours']);
      worksheet.addRow(['Average Hours per Day', (summary.averageHoursPerDay || 0).toFixed(2) + ' hours']);
      worksheet.addRow([]);
      
      // Add monthly trend
      worksheet.addRow(['Monthly Trend']);
      worksheet.addRow(['Month', 'Present', 'Absent', 'Late', 'Half Day', 'On Leave', 'Total Hours']);
      
      Object.entries(monthlyTrend).forEach(([month, stats]) => {
        worksheet.addRow([
          month,
          stats.present,
          stats.absent,
          stats.late,
          stats.halfDay,
          stats.onLeave,
          (stats.totalHours || 0).toFixed(2) + ' hours'
        ]);
      });
      
      // Add detailed attendance
      worksheet.addRow([]);
      worksheet.addRow(['Detailed Attendance']);
      worksheet.addRow([
        'Date', 'Status', 'Check In', 'Check Out', 'Hours Worked', 'Notes'
      ]);
      
      // Format date and time
      const formatDate = (date) => date ? moment(date).format('YYYY-MM-DD') : '';
      const formatTime = (date) => date ? moment(date).format('HH:mm') : '';
      const formatHours = (minutes) => {
        if (!minutes) return '0h 0m';
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours}h ${mins}m`;
      };
      
      // Add data rows
      data.forEach(att => {
        worksheet.addRow([
          formatDate(att.date),
          att.status.charAt(0).toUpperCase() + att.status.slice(1).replace('-', ' '),
          formatTime(att.checkIn),
          formatTime(att.checkOut),
          formatHours(att.hoursWorked),
          att.notes || ''
        ]);
      });
      
      // Set response headers for file download
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename=employee_report_${employee.employeeId}.xlsx`
      );
      
      // Write the workbook to the response
      await workbook.xlsx.write(res);
      res.end();
    }
  } catch (err) {
    next(err);
  }
};

// @desc    Export department report to Excel
// @route   GET /api/reports/export/department/:department
// @access  Private/Admin
// @query   startDate, endDate
exports.exportDepartmentReport = async (req, res, next) => {
  try {
    // Reuse the getDepartmentReport function to get the data
    req.query.export = true;
    await exports.getDepartmentReport(req, res, next);
    
    if (!res.headersSent) {
      const { department, summary, data } = res.reportData;
      
      // Create a new workbook and worksheet
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Department Report');
      
      // Add department details
      worksheet.addRow(['Department Report']);
      worksheet.addRow(['Department', department]);
      worksheet.addRow(['Report Date', moment().format('YYYY-MM-DD')]);
      worksheet.addRow([]);
      
      // Add summary
      worksheet.addRow(['Department Summary']);
      worksheet.addRow(['Total Employees', summary.totalEmployees]);
      worksheet.addRow(['Present', summary.present]);
      worksheet.addRow(['Absent', summary.absent]);
      worksheet.addRow(['Late', summary.late]);
      worksheet.addRow(['Half Day', summary.halfDay]);
      worksheet.addRow(['On Leave', summary.onLeave]);
      worksheet.addRow(['Average Attendance', summary.averageAttendance + '%']);
      worksheet.addRow([]);
      
      // Add employee summary
      worksheet.addRow(['Employee Summary']);
      worksheet.addRow([
        'Employee ID', 'Name', 'Position', 'Present', 'Absent', 'Late', 'Half Day', 'On Leave', 'Total', 'Attendance %'
      ]);
      
      summary.employees.forEach(emp => {
        worksheet.addRow([
          emp.employeeId,
          emp.name,
          emp.position,
          emp.present,
          emp.absent,
          emp.late,
          emp.halfDay,
          emp.onLeave,
          emp.total,
          emp.attendancePercentage + '%'
        ]);
      });
      
      // Add detailed attendance
      if (data.length > 0) {
        worksheet.addRow([]);
        worksheet.addRow(['Detailed Attendance']);
        worksheet.addRow([
          'Date', 'Employee ID', 'Name', 'Status', 'Check In', 'Check Out', 'Hours Worked', 'Notes'
        ]);
        
        // Format date and time
        const formatDate = (date) => date ? moment(date).format('YYYY-MM-DD') : '';
        const formatTime = (date) => date ? moment(date).format('HH:mm') : '';
        const formatHours = (minutes) => {
          if (!minutes) return '0h 0m';
          const hours = Math.floor(minutes / 60);
          const mins = minutes % 60;
          return `${hours}h ${mins}m`;
        };
        
        // Add data rows
        data.forEach(att => {
          worksheet.addRow([
            formatDate(att.date),
            att.employee.employeeId,
            att.employee.name,
            att.status.charAt(0).toUpperCase() + att.status.slice(1).replace('-', ' '),
            formatTime(att.checkIn),
            formatTime(att.checkOut),
            formatHours(att.hoursWorked),
            att.notes || ''
          ]);
        });
      }
      
      // Set response headers for file download
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename=department_report_${department.replace(/\s+/g, '_').toLowerCase()}.xlsx`
      );
      
      // Write the workbook to the response
      await workbook.xlsx.write(res);
      res.end();
    }
  } catch (err) {
    next(err);
  }
};

// Middleware to store report data for export
const storeReportData = (req, res, next) => {
  const originalJson = res.json;
  res.json = function (data) {
    if (req.query.export && data.success) {
      res.reportData = data.data || data;
    } else {
      originalJson.call(this, data);
    }
  };
  next();
};

// Apply middleware to report routes
const applyExportMiddleware = (req, res, next) => {
  if (req.query.export) {
    storeReportData(req, res, next);
  } else {
    next();
  }
};

// Apply middleware to report routes
exports.getAttendanceReport = [applyExportMiddleware, exports.getAttendanceReport];
exports.getEmployeeReport = [applyExportMiddleware, exports.getEmployeeReport];
exports.getDepartmentReport = [applyExportMiddleware, exports.getDepartmentReport];
