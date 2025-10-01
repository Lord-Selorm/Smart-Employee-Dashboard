import React, { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { FiMenu, FiX, FiLogOut, FiUser, FiHome, FiClock, FiUsers, FiBarChart2, FiSettings } from 'react-icons/fi';

const DashboardLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/auth/login');
  };

  const navigation = [
    { name: 'Dashboard', to: '/', icon: <FiHome className="w-5 h-5" /> },
    { name: 'Attendance', to: '/attendance', icon: <FiClock className="w-5 h-5" /> },
    { name: 'Employees', to: '/employees', icon: <FiUsers className="w-5 h-5" />, adminOnly: true },
    { name: 'Reports', to: '/reports', icon: <FiBarChart2 className="w-5 h-5" />, adminOnly: true },
    { name: 'Profile', to: '/profile', icon: <FiUser className="w-5 h-5" /> },
  ];

  const filteredNavigation = navigation.filter(
    (item) => !item.adminOnly || (user && user.role === 'admin')
  );

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Mobile sidebar */}
      <div
        className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } fixed inset-y-0 left-0 z-40 w-64 bg-white shadow-lg transform transition-transform duration-200 ease-in-out md:hidden`}
      >
        <div className="flex items-center justify-between h-16 px-4 bg-indigo-600 text-white">
          <span className="text-xl font-semibold">Employee Dashboard</span>
          <button
            onClick={() => setSidebarOpen(false)}
            className="text-white hover:text-gray-200 focus:outline-none"
          >
            <FiX className="w-6 h-6" />
          </button>
        </div>
        <nav className="mt-4">
          {filteredNavigation.map((item) => (
            <Link
              key={item.name}
              to={item.to}
              className="flex items-center px-4 py-3 text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 group"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="text-gray-500 group-hover:text-indigo-600">
                {item.icon}
              </span>
              <span className="ml-3">{item.name}</span>
            </Link>
          ))}
        </nav>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden md:flex md:flex-shrink-0">
        <div className="flex flex-col w-64 bg-white shadow-lg">
          <div className="flex items-center justify-center h-16 px-4 bg-indigo-600">
            <h1 className="text-xl font-semibold text-white">Employee Dashboard</h1>
          </div>
          <div className="flex flex-col flex-grow px-4 py-4 overflow-y-auto">
            <nav className="flex-1 space-y-1">
              {filteredNavigation.map((item) => (
                <Link
                  key={item.name}
                  to={item.to}
                  className="flex items-center px-4 py-3 text-sm font-medium text-gray-700 rounded-md hover:bg-indigo-50 hover:text-indigo-600 group"
                >
                  <span className="text-gray-500 group-hover:text-indigo-600">
                    {item.icon}
                  </span>
                  <span className="ml-3">{item.name}</span>
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </div>

      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Top navigation */}
        <header className="bg-white shadow-sm z-10">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center">
              <button
                className="p-2 text-gray-500 rounded-md md:hidden focus:outline-none"
                onClick={() => setSidebarOpen(true)}
              >
                <FiMenu className="w-6 h-6" />
              </button>
              <h1 className="ml-2 text-lg font-semibold text-gray-800 md:ml-4">
                {navigation.find((item) => item.to === window.location.pathname)?.name || 'Dashboard'}
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <div className="relative">
                <button className="flex items-center max-w-xs text-sm text-gray-700 rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                  <span className="sr-only">Open user menu</span>
                  <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center">
                    <FiUser className="text-indigo-600" />
                  </div>
                  <span className="hidden ml-2 text-sm font-medium text-gray-700 md:block">
                    {user?.name}
                  </span>
                </button>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center p-2 text-sm text-gray-700 rounded-md hover:bg-gray-100 focus:outline-none"
                title="Logout"
              >
                <FiLogOut className="w-5 h-5" />
                <span className="ml-2 md:hidden">Logout</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50">
          <div className="p-4 sm:p-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
