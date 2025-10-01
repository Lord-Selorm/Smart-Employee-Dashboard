import React, { useState, useEffect } from 'react';
import { Bar, Line, Pie } from 'react-chartjs-2';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { FiDownload, FiFilter, FiCalendar, FiUsers, FiClock, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import { format, subDays, startOfMonth, endOfMonth, eachDayOfInterval, isWithinInterval } from 'date-fns';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

// Register ChartJS components
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const Reports = () => {
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    startDate: startOfMonth(new Date()),
    endDate: endOfMonth(new Date()),
  });
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [departments, setDepartments] = useState([]);
  const [reportData, setReportData] = useState({
    summary: {},
    attendanceTrend: {},
    departmentStats: {},
    employeeAttendance: [],
  });

  useEffect(() => {
    fetchDepartments();
  }, []);

  useEffect(() => {
    if (departments.length > 0) {
      fetchReportData();
    }
  }, [dateRange, departmentFilter, departments]);

  const fetchDepartments = async () => {
    try {
      const { data } = await axios.get('/api/employees/departments');
      setDepartments(data);
    } catch (error) {
      console.error('Error fetching departments:', error);
      toast.error('Failed to load departments');
    }
  };

  const fetchReportData = async () => {
    try {
      setLoading(true);
      
      const params = {
        startDate: dateRange.startDate.toISOString().split('T')[0],
        endDate: dateRange.endDate.toISOString().split('T')[0],
        department: departmentFilter === 'all' ? undefined : departmentFilter,
      };
      
      const { data } = await axios.get('/api/reports', { params });
      setReportData(data);
    } catch (error) {
      console.error('Error fetching report data:', error);
      toast.error('Failed to load report data');
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (dates) => {
    const [start, end] = dates;
    setDateRange({ startDate: start, endDate: end || start });
  };

  const generateAttendanceTrendData = () => {
    const { attendanceTrend } = reportData;
    
    if (!attendanceTrend || Object.keys(attendanceTrend).length === 0) {
      return {
        labels: [],
        datasets: [
          {
            label: 'Present',
            data: [],
            borderColor: 'rgb(79, 70, 229)',
            backgroundColor: 'rgba(79, 70, 229, 0.5)',
          },
          {
            label: 'Absent',
            data: [],
            borderColor: 'rgb(239, 68, 68)',
            backgroundColor: 'rgba(239, 68, 68, 0.5)',
          },
          {
            label: 'Late',
            data: [],
            borderColor: 'rgb(245, 158, 11)',
            backgroundColor: 'rgba(245, 158, 11, 0.5)',
          },
        ],
      };
    }

    const dates = eachDayOfInterval({
      start: new Date(attendanceTrend.startDate),
      end: new Date(attendanceTrend.endDate),
    });

    const labels = dates.map((date) => format(date, 'MMM d'));
    
    return {
      labels,
      datasets: [
        {
          label: 'Present',
          data: dates.map((date) => {
            const dateStr = format(date, 'yyyy-MM-dd');
            return attendanceTrend.dates[dateStr]?.present || 0;
          }),
          borderColor: 'rgb(79, 70, 229)',
          backgroundColor: 'rgba(79, 70, 229, 0.5)',
        },
        {
          label: 'Absent',
          data: dates.map((date) => {
            const dateStr = format(date, 'yyyy-MM-dd');
            return attendanceTrend.dates[dateStr]?.absent || 0;
          }),
          borderColor: 'rgb(239, 68, 68)',
          backgroundColor: 'rgba(239, 68, 68, 0.5)',
        },
        {
          label: 'Late',
          data: dates.map((date) => {
            const dateStr = format(date, 'yyyy-MM-dd');
            return attendanceTrend.dates[dateStr]?.late || 0;
          }),
          borderColor: 'rgb(245, 158, 11)',
          backgroundColor: 'rgba(245, 158, 11, 0.5)',
        },
      ],
    };
  };

  const generateDepartmentStatsData = () => {
    const { departmentStats } = reportData;
    
    if (!departmentStats || Object.keys(departmentStats).length === 0) {
      return {
        labels: [],
        datasets: [
          {
            label: 'Employees by Department',
            data: [],
            backgroundColor: [
              'rgba(79, 70, 229, 0.8)',
              'rgba(99, 102, 241, 0.8)',
              'rgba(129, 140, 248, 0.8)',
              'rgba(165, 180, 252, 0.8)',
              'rgba(199, 210, 254, 0.8)',
            ],
            borderColor: [
              'rgba(79, 70, 229, 1)',
              'rgba(99, 102, 241, 1)',
              'rgba(129, 140, 248, 1)',
              'rgba(165, 180, 252, 1)',
              'rgba(199, 210, 254, 1)',
            ],
            borderWidth: 1,
          },
        ],
      };
    }

    const labels = Object.keys(departmentStats);
    
    return {
      labels,
      datasets: [
        {
          label: 'Employees by Department',
          data: labels.map((dept) => departmentStats[dept].count || 0),
          backgroundColor: [
            'rgba(79, 70, 229, 0.8)',
            'rgba(99, 102, 241, 0.8)',
            'rgba(129, 140, 248, 0.8)',
            'rgba(165, 180, 252, 0.8)',
            'rgba(199, 210, 254, 0.8)',
          ],
          borderColor: [
            'rgba(79, 70, 229, 1)',
            'rgba(99, 102, 241, 1)',
            'rgba(129, 140, 248, 1)',
            'rgba(165, 180, 252, 1)',
            'rgba(199, 210, 254, 1)',
          ],
          borderWidth: 1,
        },
      ],
    };
  };

  const generateEmployeeAttendanceData = () => {
    const { employeeAttendance } = reportData;
    
    return {
      labels: employeeAttendance.map((emp) => emp.name),
      datasets: [
        {
          label: 'Present Days',
          data: employeeAttendance.map((emp) => emp.presentDays || 0),
          backgroundColor: 'rgba(79, 70, 229, 0.8)',
        },
        {
          label: 'Absent Days',
          data: employeeAttendance.map((emp) => emp.absentDays || 0),
          backgroundColor: 'rgba(239, 68, 68, 0.8)',
        },
        {
          label: 'Late Days',
          data: employeeAttendance.map((emp) => emp.lateDays || 0),
          backgroundColor: 'rgba(245, 158, 11, 0.8)',
        },
      ],
    };
  };

  const exportToCSV = () => {
    // In a real app, this would generate and download a CSV file
    toast.success('Exporting report data...');
    // Add actual CSV generation and download logic here
  };

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
    },
  };

  const barChartOptions = {
    ...chartOptions,
    scales: {
      x: {
        stacked: true,
      },
      y: {
        stacked: true,
        beginAtZero: true,
      },
    },
  };

  return (
    <div className="space-y-6">
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
          <p className="mt-1 text-sm text-gray-500">
            Analyze attendance data and generate reports
          </p>
        </div>
        <div className="mt-4 sm:mt-0">
          <button
            onClick={exportToCSV}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <FiDownload className="w-4 h-4 mr-2" />
            Export to CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white shadow sm:rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg font-medium leading-6 text-gray-900">Report Filters</h3>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div>
              <label htmlFor="date-range" className="block text-sm font-medium text-gray-700">
                Date Range
              </label>
              <div className="mt-1 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <FiCalendar className="h-5 w-5 text-gray-400" />
                </div>
                <DatePicker
                  selected={dateRange.startDate}
                  onChange={handleDateChange}
                  startDate={dateRange.startDate}
                  endDate={dateRange.endDate}
                  selectsRange
                  className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  id="date-range"
                />
              </div>
            </div>
            
            <div>
              <label htmlFor="department" className="block text-sm font-medium text-gray-700">
                Department
              </label>
              <select
                id="department"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
              >
                <option value="all">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
            
            <div className="flex items-end">
              <button
                type="button"
                onClick={fetchReportData}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                <FiFilter className="w-4 h-4 mr-2" />
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-indigo-500 rounded-md p-3">
                <FiUsers className="h-6 w-6 text-white" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Total Employees</dt>
                  <dd className="flex items-baseline">
                    <div className="text-2xl font-semibold text-gray-900">
                      {reportData.summary.totalEmployees || 0}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-green-500 rounded-md p-3">
                <FiCheckCircle className="h-6 w-6 text-white" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Average Attendance</dt>
                  <dd className="flex items-baseline">
                    <div className="text-2xl font-semibold text-gray-900">
                      {reportData.summary.avgAttendance ? `${Math.round(reportData.summary.avgAttendance)}%` : 'N/A'}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-yellow-500 rounded-md p-3">
                <FiClock className="h-6 w-6 text-white" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Average Hours Worked</dt>
                  <dd className="flex items-baseline">
                    <div className="text-2xl font-semibold text-gray-900">
                      {reportData.summary.avgHoursWorked ? `${reportData.summary.avgHoursWorked.toFixed(1)}h` : 'N/A'}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-red-500 rounded-md p-3">
                <FiAlertCircle className="h-6 w-6 text-white" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Absence Rate</dt>
                  <dd className="flex items-baseline">
                    <div className="text-2xl font-semibold text-gray-900">
                      {reportData.summary.absenceRate ? `${Math.round(reportData.summary.absenceRate)}%` : 'N/A'}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Attendance Trend</h3>
          <div className="h-80">
            <Line data={generateAttendanceTrendData()} options={chartOptions} />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Department Distribution</h3>
          <div className="h-80">
            <Pie data={generateDepartmentStatsData()} options={chartOptions} />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow lg:col-span-2">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Employee Attendance Summary</h3>
          <div className="h-96">
            <Bar data={generateEmployeeAttendanceData()} options={barChartOptions} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Reports;
