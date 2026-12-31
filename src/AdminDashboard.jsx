import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import API_BASE_URL from './apiConfig';
import { LayoutDashboard, Users, BookOpen, LogOut, CheckCircle, Clock, XCircle, FileText, Bell, Settings, Activity, Menu, X } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';
import './AdminDashboard.css';
import logo from './assets/logo.png';
import UserManagement from './UserManagement';
import CourseManagement from './CourseManagement';
import NotificationBell from './NotificationBell';
import NotificationsPage from './NotificationsPage';

const AdminDashboard = ({ activeTabDefault }) => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState(activeTabDefault || 'Dashboard');
    const [stats, setStats] = useState({
        totalMembers: 0,
        published: 0,
        avgCompletion: 0
    });
    const [recentAssignments, setRecentAssignments] = useState([]);
    const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    const toggleSidebar = () => setIsSidebarOpen((prev) => !prev);
    const closeSidebar = () => setIsSidebarOpen(false);

    useEffect(() => {
        const mediaQuery = window.matchMedia('(min-width: 1025px)');
        const handleViewportChange = (e) => {
            if (e.matches) setIsSidebarOpen(false);
        };
        if (mediaQuery.matches) setIsSidebarOpen(false);
        mediaQuery.addEventListener('change', handleViewportChange);
        return () => mediaQuery.removeEventListener('change', handleViewportChange);
    }, []);

    const location = useLocation();

    const fetchUnreadNotificationsCount = async () => {
        try {
            const token = localStorage.getItem("token");
            const response = await axios.get(`${API_BASE_URL}/notifications/unread-count`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setUnreadNotificationsCount(response.data.count);
        } catch (error) {
            console.error("Error fetching unread notifications count:", error);
        }
    };

    useEffect(() => {
        setActiveTab(activeTabDefault || 'Dashboard');
    }, [activeTabDefault]);

    useEffect(() => {
        const token = localStorage.getItem("token");
        if (!token) {
            navigate('/');
            return;
        }

        // Handle tab navigation from other pages
        if (location.state?.activeTab) {
            setActiveTab(location.state.activeTab);
            // Clear state to prevent stuck tab on refresh
            window.history.replaceState({}, document.title);
        }

        fetchDashboardData();
        fetchUnreadNotificationsCount();
        const intervalId = setInterval(fetchUnreadNotificationsCount, 5000); // Poll every 5 seconds for real-time responsiveness
        return () => clearInterval(intervalId);
    }, [location.state]);

    const fetchDashboardData = async () => {
        try {
            const token = localStorage.getItem("token");
            const response = await axios.get(
                `${API_BASE_URL}/admin/dashboard/summary`,
                { headers: { Authorization: `Bearer ${token}` } }
            );


            setStats({
                totalMembers: response.data.totalMembersCount,
                published: response.data.publishedCount,
                avgCompletion: response.data.averageCompletionRate
            });
            setRecentAssignments(response.data.recentAssignments);
        } catch (error) {
            console.error("Error fetching dashboard data:", error);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('user');
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
        sessionStorage.clear();
        navigate('/', { replace: true });
    };

    const handleExamSSO = async () => {
        try {
            const token = localStorage.getItem('token');
            const proctoringApiUrl = import.meta.env.VITE_PROCTORING_API_URL || 'https://oryskillset.oryfolks.com';
            const res = await fetch(`${proctoringApiUrl}/api/auth/lms-sso`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token })
            });
            if (!res.ok) {
                const err = await res.json();
                alert(`Proctoring Site Warning: ${err.message || 'User not found'}`);
                return;
            }
            const data = await res.json();
            if (data.success && data.data.token) {
                const proctoringUrl = import.meta.env.VITE_PROCTORING_URL || 'https://oryskillset.oryfolks.com';
                window.location.href = `${proctoringUrl}/sso-entry?token=${data.data.token}&role=${data.data.role}&name=${encodeURIComponent(data.data.fullName)}`;
            }
        } catch (e) {
            alert("Proctoring Site Warning: Server offline or unreachable.");
        }
    };

    // Chart Data
    const data = [
        { name: 'Total Members', value: Number(stats.totalMembers || 0), color: '#6366F1' },  // Indigo
        { name: 'Total Courses', value: Number(stats.published || 0), color: '#10B981' }, // Green
        { name: 'Avg Completion', value: Number(stats.avgCompletion || 0), color: '#F59E0B' }     // Amber
    ];

    const onPieClick = (data, index) => {
        if (!data) return;
        const type = data.name || (data.payload && data.payload.name);
        if (type === "Total Members") {
            setActiveTab('User Management');
            navigate('/admin/users');
        }
        if (type === "Total Courses") {
            setActiveTab('Course Management');
            navigate('/admin/courses');
        }
    };

    const menuItems = [
        { name: 'Dashboard', icon: LayoutDashboard, path: '/admin' },
        { name: 'User Management', icon: Users, path: '/admin/users' },
        { name: 'Course Management', icon: BookOpen, path: '/admin/courses' },
        { name: 'Notifications', icon: Bell, path: '/admin/notifications' },
        { name: 'Settings', icon: Settings, path: '/admin/settings' }
    ];

    return (
        <div className="dashboard-container">
            {/* Sidebar */}
            <div className={`sidebar ${isSidebarOpen ? 'open' : ''}`}>
                <div 
                    className="sidebar-header" 
                    onClick={() => {
                        setActiveTab('Dashboard');
                        navigate('/admin');
                        closeSidebar();
                    }} 
                    style={{ cursor: 'pointer', position: 'relative' }}
                >
                    <img src={logo} alt="ORYFOLKS" style={{ height: '40px', width: 'auto' }} />
                    <button
                        type="button"
                        className="sidebar-close-btn"
                        onClick={(e) => {
                            e.stopPropagation();
                            closeSidebar();
                        }}
                        title="Close Menu"
                        style={{ position: 'absolute', right: '12px' }}
                    >
                        <X size={20} />
                    </button>
                </div>
                <nav className="sidebar-nav">
                    {menuItems.map((item) => (
                        <button
                            key={item.name}
                            className={`nav-item ${activeTab === item.name ? 'active' : ''}`}
                            onClick={() => {
                                setActiveTab(item.name);
                                navigate(item.path);
                                closeSidebar();
                            }}
                        >
                            <item.icon size={20} />
                            <span>{item.name}</span>
                            {item.name === 'Notifications' && unreadNotificationsCount > 0 && (
                                <span style={{
                                    backgroundColor: '#ef4444',
                                    color: 'white',
                                    borderRadius: '9999px',
                                    padding: '2px 8px',
                                    fontSize: '11px',
                                    fontWeight: '700',
                                    marginLeft: 'auto'
                                }}>
                                    {unreadNotificationsCount}
                                </span>
                            )}
                        </button>
                    ))}
                </nav>
            </div>

            {/* Sidebar Overlay */}
            {isSidebarOpen && <div className="sidebar-overlay" onClick={closeSidebar}></div>}

            {/* Main Content */}
            <div className="main-content">
                <header className="dashboard-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        <button type="button" className="sidebar-toggle-btn" onClick={toggleSidebar} title="Open Menu">
                            <Menu size={24} />
                        </button>
                        <h1>Welcome, Admin!</h1>
                    </div>
                    <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <button
                            className="employee-nav-button"
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                padding: '0.4rem 0.8rem',
                                backgroundColor: 'white',
                                color: '#1e293b',
                                border: '1px solid #e2e8f0',
                                borderRadius: '0.5rem',
                                fontSize: '14px',
                                fontWeight: '600',
                                cursor: 'pointer',
                            }}
                            onClick={handleExamSSO}
                        >
                            <FileText size={18} />
                            Exam
                        </button>
                        <NotificationBell dashboardType="admin" />
                        <button className="icon-button" onClick={handleLogout} title="Logout">
                            <LogOut size={20} />
                        </button>
                    </div>
                </header>

                <div className="content">
                    {activeTab === 'Dashboard' && (
                        <>
                            {/* Stats Overview */}
                            <div className="stats-grid">
                                <div className="stat-card assigned" onClick={() => {
                                    setActiveTab('User Management');
                                    navigate('/admin/users');
                                }}>
                                    <div className="stat-icon">
                                        <Users size={24} />
                                    </div>
                                    <div className="stat-info">
                                        <div className="stat-value">{stats.totalMembers}</div>
                                        <div className="stat-label">Total Members</div>
                                    </div>
                                </div>
                                <div className="stat-card published" onClick={() => {
                                    setActiveTab('Course Management');
                                    navigate('/admin/courses');
                                }}>
                                    <div className="stat-icon">
                                        <BookOpen size={24} />
                                    </div>
                                    <div className="stat-info">
                                        <div className="stat-value">{stats.published}</div>
                                        <div className="stat-label">Total Courses</div>
                                    </div>
                                </div>
                                <div className="stat-card unassigned">
                                    <div className="stat-icon">
                                        <Activity size={24} />
                                    </div>
                                    <div className="stat-info">
                                        <div className="stat-value">{stats.avgCompletion}%</div>
                                        <div className="stat-label">Average Completion</div>
                                    </div>
                                </div>
                            </div>

                            <div className="bottom-grid">
                                {/* Recently Assigned Courses */}
                                <div className="card">
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                                        <h2 style={{ fontSize: '18px', fontWeight: '600', margin: 0 }}>Recently Assigned Courses</h2>
                                        {recentAssignments.length >= 6 && (
                                            <button
                                                style={{ background: 'none', border: 'none', color: '#6366F1', cursor: 'pointer', fontWeight: '600', display: 'inline-flex', alignItems: 'center', fontSize: '14px' }}
                                                onClick={() => navigate('/admin/recent-assignments')}
                                            >
                                                View All
                                            </button>
                                        )}
                                    </div>
                                    <div className="admin-table-container">
                                        <table className="admin-table">
                                            <thead>
                                                <tr>
                                                    <th>S.No</th>
                                                    <th>Course Name</th>
                                                    <th>Employee Name</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {recentAssignments.length > 0 ? (
                                                    recentAssignments.slice(0, 6).map((assignment, index) => (
                                                        <tr key={`${assignment.courseId}-${index}`}>
                                                            <td>{index + 1}</td>
                                                            <td style={{ fontWeight: '500', color: '#6366F1' }}>{assignment.courseName}</td>
                                                            <td>{assignment.employeeName}</td>
                                                        </tr>
                                                    ))
                                                ) : (
                                                    <tr>
                                                        <td colSpan="3" style={{ padding: '20px', textAlign: 'center', color: '#9CA3AF' }}>No recent assignments</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Chart */}
                                <div className="card">
                                    <h2 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px' }}>Course Overview</h2>
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                        <div style={{ width: '100%', height: '250px' }}>
                                            <ResponsiveContainer width="100%" height="100%">
                                                <PieChart>
                                                    <Pie
                                                        data={data}
                                                        cx="50%"
                                                        cy="50%"
                                                        innerRadius={70}
                                                        outerRadius={100}
                                                        paddingAngle={5}
                                                        dataKey="value"
                                                        onClick={onPieClick}
                                                        cursor="pointer"
                                                        label={({ cx, cy, midAngle, innerRadius, outerRadius, percent, index }) => {
                                                            const RADIAN = Math.PI / 180;
                                                            const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
                                                            const x = cx + radius * Math.cos(-midAngle * RADIAN);
                                                            const y = cy + radius * Math.sin(-midAngle * RADIAN);

                                                            return data[index].value > 0 ? (
                                                                <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontWeight="bold">
                                                                    {data[index].value}
                                                                </text>
                                                            ) : null;
                                                        }}
                                                        labelLine={false}
                                                    >
                                                        {data.map((entry, index) => (
                                                            <Cell key={`cell-${index}`} fill={entry.color} />
                                                        ))}
                                                    </Pie>
                                                    <RechartsTooltip />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        </div>
                                        <div style={{ width: '100%', marginTop: '16px' }}>
                                            {data.map((item, index) => (
                                                <div key={index} style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    padding: '12px 0',
                                                    borderBottom: index !== data.length - 1 ? '1px solid #E5E7EB' : 'none'
                                                }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <div style={{
                                                            width: '12px',
                                                            height: '12px',
                                                            borderRadius: '2px',
                                                            backgroundColor: item.color
                                                        }} />
                                                        <span style={{ color: '#4B5563', fontSize: '14px' }}>{item.name}</span>
                                                    </div>
                                                    <span style={{ fontWeight: '600', color: '#111827' }}>{item.value}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {activeTab === 'User Management' && (
                        <UserManagement onBack={() => {
                            setActiveTab('Dashboard');
                            navigate('/admin');
                        }} />
                    )}
                    {activeTab === 'Course Management' && (
                        <CourseManagement onBack={() => {
                            setActiveTab('Dashboard');
                            navigate('/admin');
                        }} />
                    )}
                    {activeTab === 'Notifications' && <NotificationsPage dashboardType="admin" />}
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
