import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { FiUsers, FiClock, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

// Register ChartJS components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalEmployees: 0,
    presentToday: 0,
    absentToday: 0,
    lateToday: 0,
  });
  const [attendanceData, setAttendanceData] = useState({
    labels: [],
    datasets: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const [statsRes, attendanceRes] = await Promise.all([
          axios.get('/api/attendance/stats'),
          axios.get('/api/attendance?limit=7&sort=date:desc'),
        ]);

        setStats({
          totalEmployees: statsRes.data.totalEmployees || 0,
          presentToday: statsRes.data.presentToday || 0,
          absentToday: statsRes.data.absentToday || 0,
          lateToday: statsRes.data.lateToday || 0,
        });

        // Process attendance data for chart
        const attendance = attendanceRes.data.data || [];
        const labels = attendance.map((item) => {
          const date = new Date(item.date);
          return date.toLocaleDateString('en-US', { weekday: 'short' });
        }).reverse();

        const presentData = attendance.map((item) => 
          item.status === 'present' || item.status === 'late' ? 1 : 0
        ).reverse();

        setAttendanceData({
          labels,
          datasets: [
            {
              label: 'Present',
              data: presentData,
              backgroundColor: 'rgba(79, 70, 229, 0.7)',
              borderColor: 'rgba(79, 70, 229, 1)',
              borderWidth: 1,
            },
          ],
        });
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        toast.error('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
      title: {
        display: true,
        text: 'Weekly Attendance Overview',
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 1,
        ticks: {
          stepSize: 1,
          callback: (value) => (value === 1 ? 'Present' : value === 0 ? 'Absent' : ''),
        },
      },
    },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Welcome back, {user?.name}!</h1>
        <p className="mt-1 text-sm text-gray-500">
          Here's what's happening with your team today.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-5 mt-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="overflow-hidden bg-white rounded-lg shadow">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 p-3 bg-indigo-100 rounded-md">
                <FiUsers className="w-6 h-6 text-indigo-600" />
              </div>
              <div className="flex-1 ml-5 w-0">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Total Employees</dt>
                  <dd className="flex items-baseline">
                    <div className="text-2xl font-semibold text-gray-900">
                      {stats.totalEmployees}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-hidden bg-white rounded-lg shadow">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 p-3 bg-green-100 rounded-md">
                <FiCheckCircle className="w-6 h-6 text-green-600" />
              </div>
              <div className="flex-1 ml-5 w-0">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Present Today</dt>
                  <dd className="flex items-baseline">
                    <div className="text-2xl font-semibold text-gray-900">
                      {stats.presentToday}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-hidden bg-white rounded-lg shadow">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 p-3 bg-yellow-100 rounded-md">
                <FiClock className="w-6 h-6 text-yellow-600" />
              </div>
              <div className="flex-1 ml-5 w-0">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Late Today</dt>
                  <dd className="flex items-baseline">
                    <div className="text-2xl font-semibold text-gray-900">
                      {stats.lateToday}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-hidden bg-white rounded-lg shadow">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 p-3 bg-red-100 rounded-md">
                <FiAlertCircle className="w-6 h-6 text-red-600" />
              </div>
              <div className="flex-1 ml-5 w-0">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Absent Today</dt>
                  <dd className="flex items-baseline">
                    <div className="text-2xl font-semibold text-gray-900">
                      {stats.absentToday}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 mt-6 lg:grid-cols-2">
        <div className="p-6 bg-white rounded-lg shadow">
          <h3 className="text-lg font-medium text-gray-900">Attendance Overview</h3>
          <div className="mt-4 h-64">
            <Bar data={attendanceData} options={chartOptions} />
          </div>
        </div>

        <div className="p-6 bg-white rounded-lg shadow">
          <h3 className="text-lg font-medium text-gray-900">Quick Actions</h3>
          <div className="grid grid-cols-1 gap-4 mt-4 sm:grid-cols-2">
            <button className="flex flex-col items-center justify-center p-4 transition-colors duration-200 bg-indigo-50 rounded-lg hover:bg-indigo-100">
              <FiClock className="w-8 h-8 text-indigo-600" />
              <span className="mt-2 text-sm font-medium text-gray-700">Check In/Out</span>
            </button>
            <button className="flex flex-col items-center justify-center p-4 transition-colors duration-200 bg-green-50 rounded-lg hover:bg-green-100">
              <FiUsers className="w-8 h-8 text-green-600" />
              <span className="mt-2 text-sm font-medium text-gray-700">View Team</span>
            </button>
            <button className="flex flex-col items-center justify-center p-4 transition-colors duration-200 bg-yellow-50 rounded-lg hover:bg-yellow-100">
              <FiAlertCircle className="w-8 h-8 text-yellow-600" />
              <span className="mt-2 text-sm font-medium text-gray-700">Request Leave</span>
            </button>
            <button className="flex flex-col items-center justify-center p-4 transition-colors duration-200 bg-purple-50 rounded-lg hover:bg-purple-100">
              <FiCheckCircle className="w-8 h-8 text-purple-600" />
              <span className="mt-2 text-sm font-medium text-gray-700">Approve Requests</span>
            </button>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="mt-6 bg-white rounded-lg shadow">
        <div className="px-6 py-5 border-b border-gray-200">
          <h3 className="text-lg font-medium leading-6 text-gray-900">Recent Activity</h3>
        </div>
        <div className="px-6 py-4">
          <div className="text-sm text-gray-500">
            No recent activity to display
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
