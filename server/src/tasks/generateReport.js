const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const { format } = require('date-fns');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const logger = require('../utils/logger');

const writeFileAsync = promisify(fs.writeFile);

/**
 * Task handler for generating reports
 * @param {Object} data - Task data
 * @param {string} data.type - Report type (attendance, employee, department)
 * @param {string} data.format - Output format (pdf, excel, csv, json)
 * @param {Object} data.filters - Report filters
 * @param {string} [data.userId] - User ID for employee reports
 * @param {string} [data.department] - Department name for department reports
 * @param {Date} [data.startDate] - Start date for date range filter
 * @param {Date} [data.endDate] - End date for date range filter
 * @param {Object} options - Task options
 * @param {Function} options.log - Log function
 * @param {Function} options.updateProgress - Progress update function
 * @returns {Promise<Object>} Report generation result
 */
module.exports = async function generateReport(data, { log, updateProgress }) {
  const { type, format, filters = {} } = data;
  const { userId, department, startDate, endDate } = filters;
  
  if (!type || !format) {
    throw new Error('Report type and format are required');
  }
  
  // Validate format
  const validFormats = ['pdf', 'excel', 'csv', 'json'];
  if (!validFormats.includes(format)) {
    throw new Error(`Invalid format. Must be one of: ${validFormats.join(', ')}`);
  }
  
  try {
    log('info', `Generating ${type} report in ${format.toUpperCase()} format`);
    updateProgress(10);
    
    let reportData;
    let fileName;
    
    // Step 1: Fetch report data based on type
    switch (type) {
      case 'attendance':
        reportData = await generateAttendanceReport(filters, { log, updateProgress: (p) => updateProgress(10 + p * 0.7) });
        fileName = `attendance-report-${formatDate(new Date())}`;
        break;
        
      case 'employee':
        if (!userId) throw new Error('User ID is required for employee report');
        reportData = await generateEmployeeReport(userId, filters, { log, updateProgress: (p) => updateProgress(10 + p * 0.7) });
        fileName = `employee-${userId}-report-${formatDate(new Date())}`;
        break;
        
      case 'department':
        if (!department) throw new Error('Department is required for department report');
        reportData = await generateDepartmentReport(department, filters, { log, updateProgress: (p) => updateProgress(10 + p * 0.7) });
        fileName = `department-${department.toLowerCase().replace(/\s+/g, '-')}-report-${formatDate(new Date())}`;
        break;
        
      default:
        throw new Error(`Unsupported report type: ${type}`);
    }
    
    // Step 2: Generate report in the requested format
    log('info', `Generating ${format.toUpperCase()} report...`);
    updateProgress(80);
    
    let fileContent;
    let mimeType;
    
    switch (format) {
      case 'json':
        fileContent = JSON.stringify(reportData, null, 2);
        fileName += '.json';
        mimeType = 'application/json';
        break;
        
      case 'csv':
        fileContent = await generateCsv(reportData);
        fileName += '.csv';
        mimeType = 'text/csv';
        break;
        
      case 'excel':
        fileContent = await generateExcel(reportData, type);
        fileName += '.xlsx';
        mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        break;
        
      case 'pdf':
        fileContent = await generatePdf(reportData, type);
        fileName += '.pdf';
        mimeType = 'application/pdf';
        break;
    }
    
    // Save to file (in a real app, you might want to save to cloud storage)
    const reportsDir = path.join(process.cwd(), 'public', 'reports');
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }
    
    const filePath = path.join(reportsDir, fileName);
    await writeFileAsync(filePath, fileContent);
    
    updateProgress(100);
    log('info', `Report generated successfully: ${fileName}`);
    
    return {
      success: true,
      fileName,
      filePath: `/reports/${fileName}`,
      mimeType,
      type,
      format,
      generatedAt: new Date(),
      recordCount: reportData.data?.length || 0
    };
    
  } catch (error) {
    log('error', `Report generation failed: ${error.message}`);
    throw error;
  }
};

// Helper function to format date
function formatDate(date) {
  return format(new Date(date), 'yyyy-MM-dd-HH-mm-ss');
}

// Generate attendance report data
async function generateAttendanceReport(filters, { log, updateProgress }) {
  const { startDate, endDate, department, status } = filters;
  
  log('info', 'Fetching attendance data...');
  
  // Build query
  const query = {};
  
  // Date range filter
  if (startDate || endDate) {
    query.date = {};
    if (startDate) query.date.$gte = new Date(startDate);
    if (endDate) query.date.$lte = new Date(endDate);
  }
  
  // Status filter
  if (status) {
    query.status = status;
  }
  
  // Department filter
  if (department) {
    const employees = await User.find({ department }, '_id');
    query.employee = { $in: employees.map(e => e._id) };
  }
  
  // Populate employee details
  const attendance = await Attendance.find(query)
    .populate('employee', 'name email employeeId department position')
    .sort({ date: -1, checkIn: -1 });
  
  updateProgress(50);
  
  // Format data
  const formattedData = attendance.map(record => ({
    date: record.date,
    employeeId: record.employee?.employeeId || 'N/A',
    employeeName: record.employee?.name || 'Unknown',
    department: record.employee?.department || 'N/A',
    position: record.employee?.position || 'N/A',
    checkIn: record.checkIn,
    checkOut: record.checkOut,
    hoursWorked: record.hoursWorked ? (record.hoursWorked / 60).toFixed(2) : 0,
    status: record.status,
    notes: record.notes || '',
  }));
  
  return {
    type: 'attendance',
    title: 'Attendance Report',
    filters: { startDate, endDate, department, status },
    generatedAt: new Date(),
    data: formattedData,
    summary: {
      totalRecords: formattedData.length,
      presentCount: formattedData.filter(r => r.status === 'present').length,
      absentCount: formattedData.filter(r => r.status === 'absent').length,
      lateCount: formattedData.filter(r => r.status === 'late').length,
      halfDayCount: formattedData.filter(r => r.status === 'half-day').length,
    }
  };
}

// Generate employee report data
async function generateEmployeeReport(userId, filters, { log, updateProgress }) {
  const { startDate, endDate } = filters;
  
  log('info', `Fetching data for employee ${userId}...`);
  
  // Get employee details
  const employee = await User.findById(userId);
  if (!employee) {
    throw new Error('Employee not found');
  }
  
  // Build query
  const query = { employee: userId };
  
  // Date range filter
  if (startDate || endDate) {
    query.date = {};
    if (startDate) query.date.$gte = new Date(startDate);
    if (endDate) query.date.$lte = new Date(endDate);
  }
  
  // Get attendance records
  const attendance = await Attendance.find(query)
    .sort({ date: -1, checkIn: -1 });
  
  updateProgress(60);
  
  // Format data
  const formattedData = attendance.map(record => ({
    date: record.date,
    checkIn: record.checkIn,
    checkOut: record.checkOut,
    hoursWorked: record.hoursWorked ? (record.hoursWorked / 60).toFixed(2) : 0,
    status: record.status,
    notes: record.notes || '',
    isApproved: record.isApproved || false,
  }));
  
  // Calculate summary
  const presentCount = formattedData.filter(r => r.status === 'present').length;
  const absentCount = formattedData.filter(r => r.status === 'absent').length;
  const lateCount = formattedData.filter(r => r.status === 'late').length;
  const halfDayCount = formattedData.filter(r => r.status === 'half-day').length;
  const totalHours = formattedData.reduce((sum, r) => sum + parseFloat(r.hoursWorked || 0), 0);
  const avgHours = formattedData.length > 0 ? (totalHours / formattedData.length).toFixed(2) : 0;
  
  return {
    type: 'employee',
    title: `Employee Report - ${employee.name}`,
    employee: {
      id: employee._id,
      name: employee.name,
      email: employee.email,
      employeeId: employee.employeeId,
      department: employee.department,
      position: employee.position,
    },
    filters: { startDate, endDate },
    generatedAt: new Date(),
    data: formattedData,
    summary: {
      totalRecords: formattedData.length,
      presentCount,
      absentCount,
      lateCount,
      halfDayCount,
      totalHours: totalHours.toFixed(2),
      averageHoursPerDay: avgHours,
    }
  };
}

// Generate department report data
async function generateDepartmentReport(department, filters, { log, updateProgress }) {
  const { startDate, endDate } = filters;
  
  log('info', `Generating report for department: ${department}`);
  
  // Get employees in department
  const employees = await User.find({ department, isActive: true });
  const employeeIds = employees.map(e => e._id);
  
  if (employeeIds.length === 0) {
    throw new Error(`No active employees found in department: ${department}`);
  }
  
  // Build query
  const query = { employee: { $in: employeeIds } };
  
  // Date range filter
  if (startDate || endDate) {
    query.date = {};
    if (startDate) query.date.$gte = new Date(startDate);
    if (endDate) query.date.$lte = new Date(endDate);
  }
  
  // Get attendance records with employee details
  const attendance = await Attendance.find(query)
    .populate('employee', 'name email employeeId position')
    .sort({ date: -1, 'employee.name': 1 });
  
  updateProgress(50);
  
  // Format data
  const formattedData = attendance.map(record => ({
    date: record.date,
    employeeId: record.employee?.employeeId || 'N/A',
    employeeName: record.employee?.name || 'Unknown',
    position: record.employee?.position || 'N/A',
    checkIn: record.checkIn,
    checkOut: record.checkOut,
    hoursWorked: record.hoursWorked ? (record.hoursWorked / 60).toFixed(2) : 0,
    status: record.status,
    notes: record.notes || '',
  }));
  
  // Calculate summary
  const presentCount = formattedData.filter(r => r.status === 'present').length;
  const absentCount = formattedData.filter(r => r.status === 'absent').length;
  const lateCount = formattedData.filter(r => r.status === 'late').length;
  const halfDayCount = formattedData.filter(r => r.status === 'half-day').length;
  const totalHours = formattedData.reduce((sum, r) => sum + parseFloat(r.hoursWorked || 0), 0);
  const avgHours = formattedData.length > 0 ? (totalHours / formattedData.length).toFixed(2) : 0;
  
  // Employee statistics
  const employeeStats = employees.map(emp => {
    const empRecords = attendance.filter(a => a.employee?._id.toString() === emp._id.toString());
    const empPresent = empRecords.filter(r => r.status === 'present').length;
    const empTotal = empRecords.length;
    
    return {
      employeeId: emp.employeeId,
      name: emp.name,
      email: emp.email,
      position: emp.position,
      presentDays: empPresent,
      totalDays: empTotal,
      attendanceRate: empTotal > 0 ? Math.round((empPresent / empTotal) * 100) : 0,
    };
  });
  
  return {
    type: 'department',
    title: `Department Report - ${department}`,
    department,
    filters: { startDate, endDate },
    generatedAt: new Date(),
    data: formattedData,
    summary: {
      totalEmployees: employees.length,
      totalRecords: formattedData.length,
      presentCount,
      absentCount,
      lateCount,
      halfDayCount,
      totalHours: totalHours.toFixed(2),
      averageHoursPerDay: avgHours,
      employeeStats,
    }
  };
}

// Generate CSV content
async function generateCsv(reportData) {
  const { data, type } = reportData;
  
  if (!data || data.length === 0) {
    return '';
  }
  
  // Get headers from first object
  const headers = Object.keys(data[0]);
  
  // Create CSV content
  let csvContent = headers.join(',') + '\n';
  
  // Add rows
  data.forEach(item => {
    const row = headers.map(header => {
      // Handle nested objects and arrays
      let value = item[header];
      if (value === null || value === undefined) {
        return '';
      }
      if (typeof value === 'object') {
        value = JSON.stringify(value);
      }
      // Escape quotes and wrap in quotes if contains comma or newline
      const escaped = String(value).replace(/"/g, '""');
      return `"${escaped}"`;
    });
    
    csvContent += row.join(',') + '\n';
  });
  
  return csvContent;
}

// Generate Excel content
async function generateExcel(reportData, type) {
  const { data, title } = reportData;
  
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Report');
  
  // Add title
  worksheet.addRow([title]);
  worksheet.mergeCells('A1:Z1');
  worksheet.getCell('A1').font = { bold: true, size: 16 };
  worksheet.addRow(['Generated: ' + new Date().toISOString()]);
  worksheet.addRow([]);
  
  if (!data || data.length === 0) {
    worksheet.addRow(['No data available']);
    return workbook.xlsx.writeBuffer();
  }
  
  // Add headers
  const headers = Object.keys(data[0]);
  worksheet.addRow(headers);
  
  // Style header row
  const headerRow = worksheet.getRow(5);
  headerRow.font = { bold: true };
  headerRow.eachCell(cell => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD3D3D3' }
    };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };
  });
  
  // Add data rows
  data.forEach(item => {
    const row = [];
    headers.forEach(header => {
      let value = item[header];
      
      // Format dates
      if (value instanceof Date) {
        value = formatDate(value);
      } else if (value === null || value === undefined) {
        value = '';
      } else if (typeof value === 'object') {
        value = JSON.stringify(value);
      }
      
      row.push(value);
    });
    
    worksheet.addRow(row);
  });
  
  // Auto-fit columns
  worksheet.columns.forEach(column => {
    let maxLength = 0;
    column.eachCell({ includeEmpty: true }, cell => {
      let columnLength = 0;
      if (cell.value) {
        columnLength = cell.value.toString().length;
      }
      if (columnLength > maxLength) {
        maxLength = columnLength;
      }
    });
    column.width = Math.min(Math.max(maxLength + 2, 10), 50);
  });
  
  // Add summary sheet if available
  if (reportData.summary) {
    await addSummarySheet(workbook, reportData);
  }
  
  return workbook.xlsx.writeBuffer();
}

// Add summary sheet to Excel workbook
async function addSummarySheet(workbook, reportData) {
  const { summary, title, type } = reportData;
  
  if (!summary) return;
  
  const worksheet = workbook.addWorksheet('Summary');
  
  // Add title
  worksheet.addRow([`${title} - Summary`]);
  worksheet.mergeCells('A1:Z1');
  worksheet.getCell('A1').font = { bold: true, size: 16 };
  worksheet.addRow(['Generated: ' + new Date().toISOString()]);
  worksheet.addRow([]);
  
  // Add summary metrics
  worksheet.addRow(['Metric', 'Value']);
  
  // Add basic summary
  if (summary.totalRecords !== undefined) worksheet.addRow(['Total Records', summary.totalRecords]);
  if (summary.presentCount !== undefined) worksheet.addRow(['Present', summary.presentCount]);
  if (summary.absentCount !== undefined) worksheet.addRow(['Absent', summary.absentCount]);
  if (summary.lateCount !== undefined) worksheet.addRow(['Late', summary.lateCount]);
  if (summary.halfDayCount !== undefined) worksheet.addRow(['Half Day', summary.halfDayCount]);
  if (summary.totalHours !== undefined) worksheet.addRow(['Total Hours', summary.totalHours]);
  if (summary.averageHoursPerDay !== undefined) worksheet.addRow(['Avg Hours/Day', summary.averageHoursPerDay]);
  
  // Add department-specific summary
  if (type === 'department' && summary.employeeStats) {
    worksheet.addRow([]);
    worksheet.addRow(['Employee Statistics']);
    worksheet.addRow(['Employee ID', 'Name', 'Position', 'Present Days', 'Total Days', 'Attendance %']);
    
    summary.employeeStats.forEach(emp => {
      worksheet.addRow([
        emp.employeeId,
        emp.name,
        emp.position,
        emp.presentDays,
        emp.totalDays,
        { formula: `D${worksheet.rowCount}/E${worksheet.rowCount}`, format: '0.00%' }
      ]);
    });
  }
  
  // Style summary sheet
  worksheet.columns.forEach(column => {
    let maxLength = 0;
    column.eachCell({ includeEmpty: true }, cell => {
      let columnLength = 0;
      if (cell.value) {
        columnLength = cell.value.toString().length;
      }
      if (columnLength > maxLength) {
        maxLength = columnLength;
      }
    });
    column.width = Math.min(Math.max(maxLength + 2, 10), 30);
  });
}

// Generate PDF content
async function generatePdf(reportData, type) {
  const { data, title, summary } = reportData;
  
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const buffers = [];
      
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        const pdfData = Buffer.concat(buffers);
        resolve(pdfData);
      });
      
      // Add title
      doc.fontSize(20).text(title, { align: 'center' });
      doc.moveDown();
      doc.fontSize(10).text(`Generated: ${new Date().toISOString()}`, { align: 'right' });
      doc.moveDown(2);
      
      if (!data || data.length === 0) {
        doc.text('No data available');
        doc.end();
        return;
      }
      
      // Add summary if available
      if (summary) {
        doc.fontSize(14).text('Summary', { underline: true });
        doc.moveDown(0.5);
        
        if (summary.totalRecords !== undefined) doc.text(`Total Records: ${summary.totalRecords}`);
        if (summary.presentCount !== undefined) doc.text(`Present: ${summary.presentCount}`);
        if (summary.absentCount !== undefined) doc.text(`Absent: ${summary.absentCount}`);
        if (summary.lateCount !== undefined) doc.text(`Late: ${summary.lateCount}`);
        if (summary.halfDayCount !== undefined) doc.text(`Half Day: ${summary.halfDayCount}`);
        if (summary.totalHours !== undefined) doc.text(`Total Hours: ${summary.totalHours}`);
        if (summary.averageHoursPerDay !== undefined) doc.text(`Avg Hours/Day: ${summary.averageHoursPerDay}`);
        
        doc.moveDown(2);
      }
      
      // Add table header
      const headers = Object.keys(data[0]);
      const columnWidth = 550 / headers.length;
      let y = doc.y;
      
      // Draw table header
      doc.rect(50, y, 500, 20).fillAndStroke('#f0f0f0', '#333');
      
      headers.forEach((header, i) => {
        doc.fontSize(10)
           .font('Helvetica-Bold')
           .text(
             header.charAt(0).toUpperCase() + header.slice(1),
             55 + (i * columnWidth),
             y + 5,
             { width: columnWidth - 10, align: 'left' }
           );
      });
      
      y += 20;
      
      // Add table rows
      data.forEach((row, rowIndex) => {
        if (y > 750) { // New page if near bottom
          doc.addPage();
          y = 50;
          
          // Redraw header on new page
          doc.rect(50, y, 500, 20).fillAndStroke('#f0f0f0', '#333');
          
          headers.forEach((header, i) => {
            doc.fontSize(10)
               .font('Helvetica-Bold')
               .text(
                 header.charAt(0).toUpperCase() + header.slice(1),
                 55 + (i * columnWidth),
                 y + 5,
                 { width: columnWidth - 10, align: 'left' }
               );
          });
          
          y += 20;
        }
        
        // Alternate row colors
        if (rowIndex % 2 === 0) {
          doc.rect(50, y, 500, 20).fill('#f9f9f9');
        }
        
        // Draw cell borders
        doc.rect(50, y, 500, 20).stroke('#ddd');
        
        // Add cell content
        headers.forEach((header, i) => {
          let value = row[header];
          
          // Format values
          if (value instanceof Date) {
            value = formatDate(value);
          } else if (value === null || value === undefined) {
            value = '';
          } else if (typeof value === 'object') {
            value = JSON.stringify(value);
          }
          
          doc.fontSize(8)
             .font('Helvetica')
             .text(
               String(value),
               55 + (i * columnWidth),
               y + 5,
               { width: columnWidth - 10, align: 'left' }
             );
        });
        
        y += 20;
      });
      
      doc.end();
      
    } catch (error) {
      reject(error);
    }
  });
}
