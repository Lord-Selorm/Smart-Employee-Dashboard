import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { FiClock, FiCheckCircle, FiXCircle, FiClock as FiClockIcon } from 'react-icons/fi';
import { format, parseISO, isToday, isSameDay } from 'date-fns';

const Attendance = () => {
  const { user } = useAuth();
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    const fetchAttendanceData = async () => {
      try {
        setLoading(true);
        const today = new Date().toISOString().split('T')[0];
        
        const [todayRes, historyRes] = await Promise.all([
          axios.get(`/api/attendance?date=${today}`),
          axios.get('/api/attendance?limit=30&sort=date:desc'),
        ]);

        // Find today's attendance record
        const todayRecord = todayRes.data?.data?.find(record => 
          isToday(parseISO(record.date))
        ) || null;

        setTodayAttendance(todayRecord);
        setAttendanceHistory(historyRes.data?.data || []);
      } catch (error) {
        console.error('Error fetching attendance data:', error);
        toast.error('Failed to load attendance data');
      } finally {
        setLoading(false);
      }
    };

    fetchAttendanceData();
  }, []);

  const handleCheckInOut = async () => {
    try {
      setActionLoading(true);
      const { data } = await axios.post('/api/attendance/check');
      
      // Update today's attendance
      setTodayAttendance(data);
      
      // Update history if it's a check-in (first time today)
      if (!todayAttendance) {
        setAttendanceHistory([data, ...attendanceHistory]);
      }
      
      toast.success(`Successfully ${data.action}`);
    } catch (error) {
      console.error('Error performing check in/out:', error);
      toast.error(error.response?.data?.message || 'Failed to perform action');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const statusClasses = {
      present: 'bg-green-100 text-green-800',
      absent: 'bg-red-100 text-red-800',
      late: 'bg-yellow-100 text-yellow-800',
      'on-leave': 'bg-blue-100 text-blue-800',
      'half-day': 'bg-purple-100 text-purple-800',
    };

    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
          statusClasses[status] || 'bg-gray-100 text-gray-800'
        }`}
      >
        {status.charAt(0).toUpperCase() + status.slice(1).replace('-', ' ')}
      </span>
    );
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
        <h1 className="text-2xl font-bold text-gray-900">Attendance</h1>
        <p className="mt-1 text-sm text-gray-500">
          Track your daily attendance and view history
        </p>
      </div>

      {/* Today's Attendance Card */}
      <div className="bg-white shadow overflow-hidden sm:rounded-lg">
        <div className="px-4 py-5 sm:px-6 bg-indigo-50">
          <h3 className="text-lg font-medium text-indigo-800">Today's Attendance</h3>
          <p className="mt-1 max-w-2xl text-sm text-indigo-600">
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
        </div>
        <div className="px-4 py-5 sm:p-6">
          <div className="flex flex-col items-center justify-center py-8 space-y-4">
            {todayAttendance ? (
              <div className="text-center">
                <div className="flex items-center justify-center text-green-500 mb-4">
                  <FiCheckCircle className="w-12 h-12" />
                </div>
                <h4 className="text-lg font-medium text-gray-900">
                  {todayAttendance.checkOut ? 'Checked Out' : 'Checked In'}
                </h4>
                <p className="mt-1 text-sm text-gray-500">
                  {todayAttendance.checkIn && `In: ${format(parseISO(todayAttendance.checkIn), 'h:mm a')}`}
                  {todayAttendance.checkOut && ` • Out: ${format(parseISO(todayAttendance.checkOut), 'h:mm a')}`}
                </p>
                <p className="mt-2">
                  {getStatusBadge(todayAttendance.status || 'present')}
                </p>
              </div>
            ) : (
              <div className="text-center">
                <div className="flex items-center justify-center text-gray-400 mb-4">
                  <FiClockIcon className="w-12 h-12" />
                </div>
                <h4 className="text-lg font-medium text-gray-900">Not Checked In</h4>
                <p className="mt-1 text-sm text-gray-500">
                  You haven't checked in yet today
                </p>
              </div>
            )}
            
            <button
              onClick={handleCheckInOut}
              disabled={actionLoading || (todayAttendance?.checkIn && todayAttendance?.checkOut)}
              className={`mt-4 inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white ${
                todayAttendance?.checkIn && !todayAttendance?.checkOut
                  ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500'
                  : 'bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500'
              } focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {actionLoading ? (
                'Processing...'
              ) : todayAttendance?.checkIn && !todayAttendance?.checkOut ? (
                'Check Out'
              ) : todayAttendance?.checkIn && todayAttendance?.checkOut ? (
                'Completed for Today'
              ) : (
                'Check In'
              )}
            </button>
            
            {todayAttendance?.notes && (
              <div className="mt-4 p-3 bg-yellow-50 rounded-md text-sm text-yellow-700">
                <p className="font-medium">Note:</p>
                <p>{todayAttendance.notes}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Attendance History */}
      <div className="bg-white shadow overflow-hidden sm:rounded-lg">
        <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Attendance History</h3>
          <p className="mt-1 text-sm text-gray-500">
            Your attendance records for the past 30 days
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  Date
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  Status
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  Check In
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  Check Out
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  Hours
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {attendanceHistory.length > 0 ? (
                attendanceHistory.map((record) => {
                  const recordDate = parseISO(record.date);
                  const checkIn = record.checkIn ? parseISO(record.checkIn) : null;
                  const checkOut = record.checkOut ? parseISO(record.checkOut) : null;
                  
                  let hoursWorked = '-';
                  if (checkIn && checkOut) {
                    const diffMs = checkOut - checkIn;
                    const diffHrs = Math.floor((diffMs % 86400000) / 3600000);
                    const diffMins = Math.round(((diffMs % 86400000) % 3600000) / 60000);
                    hoursWorked = `${diffHrs}h ${diffMins}m`;
                  }
                  
                  return (
                    <tr
                      key={record.id}
                      className={isToday(recordDate) ? 'bg-indigo-50' : ''}
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        <div className="font-medium">
                          {format(recordDate, 'EEEE, MMM d')}
                        </div>
                        <div className="text-gray-500">
                          {format(recordDate, 'yyyy')}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(record.status || 'absent')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {checkIn ? format(checkIn, 'h:mm a') : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {checkOut ? format(checkOut, 'h:mm a') : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {hoursWorked}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="5" className="px-6 py-4 text-center text-sm text-gray-500">
                    No attendance records found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Attendance;
