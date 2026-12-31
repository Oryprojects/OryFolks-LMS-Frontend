import React, { createContext, useState, useEffect, useContext, useMemo } from 'react';
import { Routes, Route, NavLink, useNavigate, useParams, Outlet } from 'react-router-dom';
import {
    LayoutDashboard, Users, BookOpen, Clock,
    ArrowLeft, Bell, Settings, LogOut, CheckCircle, Search, FileText,
    Mail, Activity, Trash2, User, Menu, X, XCircle, AlertCircle
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import axios from 'axios';
import API_BASE_URL, { getMediaUrl } from './apiConfig';
import './ManagerDashboard.css';
import './CourseManagement.css'; // Import shared styles for pill search
import logo from './assets/logo.png';
import ManagerProfile from './ManagerProfile';
import NotificationBell from './NotificationBell';
import NotificationsPage from './NotificationsPage';

// --- Data Context ---

const DataContext = createContext();

export const useData = () => useContext(DataContext);

const DataProvider = ({ children }) => {

    // Initial dummy data for team members
    const [teamMembers, setTeamMembers] = useState([]);
    const [unreadCounts, setUnreadCounts] = useState({ notifications: 0, enrollments: 0, team: 0 });

    const fetchUnreadCounts = async () => {
        try {
            const token = localStorage.getItem("token");
            const response = await axios.get(`${API_BASE_URL}/manager/unread-counts`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setUnreadCounts(response.data);
        } catch (err) {
            console.error("Error fetching unread counts", err);
        }
    };

    const fetchEmployees = async () => {
        try {
            const token = localStorage.getItem("token");
            const response = await axios.get(`${API_BASE_URL}/manager/my-team`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setTeamMembers(response.data);
        } catch (err) {
            console.error("Error fetching employees", err);
        }
    };

    const [managerProfile, setManagerProfile] = useState(null);

    const fetchProfile = async () => {
        try {
            const token = localStorage.getItem("token");
            const response = await axios.get(`${API_BASE_URL}/manager/profile`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setManagerProfile(response.data);
        } catch (err) {
            console.error("Error fetching manager profile", err);
        }
    };

    useEffect(() => {
        fetchEmployees();
        fetchProfile();
        fetchUnreadCounts();
        
        // Polling for unread counts every 5 seconds
        const interval = setInterval(fetchUnreadCounts, 5000);
        return () => clearInterval(interval);
    }, []);


    // Initial dummy data for available courses

    // Available courses from backend
    const [courses, setCourses] = useState([]);

    useEffect(() => {
        const fetchCourses = async () => {
            try {
                const token = localStorage.getItem("token");
                // console.log("Token:", token);
                const response = await fetch(`${API_BASE_URL}/manager/courses`, {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${token}`
                    }
                });

                if (!response.ok) {
                    throw new Error("Failed to fetch courses");
                }

                const data = await response.json();
                // console.log("Courses from backend:", data);
                setCourses(data);

            } catch (error) {
                console.error("Error fetching courses:", error);
            }
        };

        fetchCourses();
    }, []);


    /* -------- ASSIGN COURSE LOGIC (BACKEND SYNC) -------- */
    const assignCourseToMembers = async (courseId, selectedMemberIds, customDeadline) => {
        try {
            const token = localStorage.getItem("token");
            const requestBody = {
                courseId: parseInt(courseId),
                employeeIds: selectedMemberIds,
                deadline: customDeadline
            };

            const response = await axios.post(`${API_BASE_URL}/manager/assign-course`, requestBody, {
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                }
            });

            if (response.status === 200) {
                alert("Course assigned successfully!");
                fetchEmployees(); // Refresh team data to show new assignments
            }
        } catch (error) {
            console.error("Error assigning course:", error);
            alert("Failed to assign course. Please try again.");
        }
    };

    return (
        <DataContext.Provider value={{ 
            teamMembers, courses, assignCourseToMembers, fetchEmployees, 
            managerProfile, fetchProfile, unreadCounts, fetchUnreadCounts 
        }}>
            {children}
        </DataContext.Provider>
    );
};
// --- Components ---

const Sidebar = ({ isOpen, onClose }) => {
    const { unreadCounts } = useData();
    const navigate = useNavigate();

    // Note: Paths are relative to the parent route /manager
    const menuItems = [
        { icon: LayoutDashboard, label: 'Dashboard', path: '.', end: true },
        { icon: Users, label: 'My Team', path: 'my-team', count: unreadCounts.team },
        { icon: BookOpen, label: 'Assign Courses', path: 'course-management' },
        { icon: CheckCircle, label: 'Course Enrollment', path: 'enrollments', count: unreadCounts.enrollments },
        { icon: Bell, label: 'Notifications', path: 'notifications', count: unreadCounts.notifications },
        { icon: FileText, label: 'Reports', path: 'reports' },
    ];

    return (
        <div className={`sidebar ${isOpen ? 'open' : ''}`}>
            <div 
                className="sidebar-header" 
                onClick={() => {
                    navigate('/manager');
                    if (onClose) onClose();
                }} 
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', boxSizing: 'border-box', position: 'relative' }}
            >
                <img src={logo} alt="ORYFOLKS" style={{ height: '38px', width: 'auto' }} />
                <button 
                    className="sidebar-close-btn" 
                    onClick={(e) => { 
                        e.stopPropagation(); 
                        if (onClose) onClose(); 
                    }} 
                    title="Close Menu"
                    style={{ position: 'absolute', right: '12px' }}
                >
                    <X size={20} />
                </button>
            </div>

            <nav className="sidebar-nav">
                <ul>
                    {menuItems.map((item, index) => (
                        <li key={index}>
                            <NavLink
                                to={item.path}
                                end={item.end}
                                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                                onClick={onClose}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
                                    <item.icon size={19} style={{ flexShrink: 0 }} />
                                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>
                                </div>
                                {item.count > 0 && (
                                    <span className="sidebar-badge">{item.count}</span>
                                )}
                            </NavLink>
                        </li>
                    ))}
                </ul>
            </nav>
        </div>
    );
};

const Header = ({ toggleSidebar }) => {
    const navigate = useNavigate();
    const { managerProfile } = useData();

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('user');
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
        sessionStorage.clear();
        navigate('/', { replace: true });
    };

    const isValidImage = (photo) => {
        if (!photo) return false;
        const clean = photo.trim();
        return clean.startsWith('data:image/') || clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('/') || clean.startsWith('blob:');
    };

    const getInitials = () => {
        const first = managerProfile?.firstName || '';
        return first.charAt(0).toUpperCase() || 'M';
    };

    const firstName = managerProfile?.firstName || "Manager";

    return (
        <header className="app-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <button className="sidebar-toggle-btn" onClick={toggleSidebar} title="Open Menu">
                    <Menu size={24} />
                </button>
                <h1 className="header-title">Welcome, {firstName}!</h1>
            </div>
            <div className="header-actions">
                <NotificationBell dashboardType="manager" />
                <button 
                    onClick={() => navigate('/manager/profile')} 
                    title="Profile" 
                    style={{ 
                        padding: isValidImage(managerProfile?.profilePhoto) ? 0 : undefined, 
                        overflow: 'hidden', 
                        borderRadius: '50%',
                        width: '40px',
                        height: '40px',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: '#f97316',
                        color: 'white',
                        fontWeight: '700',
                        fontSize: '14px',
                        transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#ea580c';
                        e.currentTarget.style.transform = 'scale(1.05)';
                    }}
                    onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#f97316';
                        e.currentTarget.style.transform = 'scale(1)';
                    }}
                >
                    {isValidImage(managerProfile?.profilePhoto) ? (
                        <img src={managerProfile.profilePhoto} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    ) : (
                        getInitials()
                    )}
                </button>
                <button className="icon-btn" onClick={handleLogout} title="Logout">
                    <LogOut size={24} />
                </button>
            </div>
        </header>
    );
};

const StatsCard = ({ icon: Icon, label, value, type, onClick }) => {
    return (
        <div className={`stat-card ${type}`} onClick={onClick}>
            <div className="stat-icon">
                <Icon size={24} />
            </div>
            <div className="stat-info">
                <div className="stat-value">{value}</div>
                <div className="stat-label">{label}</div>
            </div>
        </div>
    );
};

const TeamChart = () => {
    const { teamMembers } = useData();
    const navigate = useNavigate();

    const { totalCourses, data } = useMemo(() => {
        let completed = 0;
        let inProgress = 0;
        let notStarted = 0;

        teamMembers.forEach(member => {
            member.assignedCourses?.forEach(course => {
                const status = String(course.status || '').toUpperCase();
                if (status === 'COMPLETED' || course.progress === 100) {
                    completed++;
                } else if (status === 'IN_PROGRESS' || (course.progress > 0 && course.progress < 100)) {
                    inProgress++;
                } else {
                    notStarted++;
                }
            });
        });

        const chartData = [
            { name: 'Completed', value: completed, color: '#10B981' },
            { name: 'In Progress', value: inProgress, color: '#6366F1' },
            { name: 'Not Started', value: notStarted, color: '#F59E0B' },
        ];

        return {
            totalCourses: completed + inProgress + notStarted,
            data: chartData
        };
    }, [teamMembers]);

    const onPieClick = () => {
        navigate('active-courses');
    };

    if (totalCourses === 0) {
        return (
            <div className="card">
                <h2 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px' }}>Course Overview</h2>
                <div style={{ padding: "2rem", textAlign: "center", color: "#6b7280" }}>
                    No course data available.
                </div>
            </div>
        );
    }

    return (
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
                                isAnimationActive={false}
                                onClick={onPieClick}
                                cursor="pointer"
                                label={({ cx, cy, midAngle, innerRadius, outerRadius, value }) => {
                                    const RADIAN = Math.PI / 180;
                                    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
                                    const x = cx + radius * Math.cos(-midAngle * RADIAN);
                                    const y = cy + radius * Math.sin(-midAngle * RADIAN);

                                    return value > 0 ? (
                                        <text
                                            x={x}
                                            y={y}
                                            fill="white"
                                            textAnchor="middle"
                                            dominantBaseline="central"
                                            fontWeight="bold"
                                            fontSize="13"
                                            style={{ pointerEvents: 'none', userSelect: 'none' }}
                                        >
                                            {value}
                                        </text>
                                    ) : null;
                                }}
                                labelLine={false}
                            >
                                {data.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                            </Pie>
                            <RechartsTooltip isAnimationActive={false} />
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
    );
};

const CourseTable = () => {
    const { teamMembers } = useData();
    const navigate = useNavigate();

    // Flatten assigned courses from all team members to create an assigned list
    const allAssigned = teamMembers.flatMap(member =>
        member.assignedCourses.map(course => ({
            id: course.courseId,
            courseName: course.courseName,
            employeeName: member.name,
            progress: course.progress,
            status: course.status
        }))
    );

    const recentCourses = allAssigned.slice(0, 6); // Adjusted to 6 for optimal space utilization

    const getStatusClass = (status) => {
        if (!status) return 'not-started';
        const s = status.toLowerCase().replace('_', '-');
        return s; // will return 'not-started', 'in-progress', 'completed'
    };

    const formatStatus = (status) => {
        if (!status) return 'Not_Started';
        if (status === 'IN_PROGRESS') return 'In Progress';
        if (status === 'COMPLETED') return 'Completed';
        if (status === 'NOT_STARTED') return 'Not_Started';
        return status.replace(/_/g, ' ');
    };

    return (
        <div className="card">
            <div className="card-header">
                <h3 className="card-title">Active courses</h3>
                {allAssigned.length > 6 && (
                    <button
                        className="btn-link"
                        onClick={() => navigate('assigned-courses')}
                        style={{ fontSize: '0.875rem', color: 'var(--primary-color)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                    >
                        View All
                    </button>
                )}
            </div>
            <div className="table-container">
                <table className="data-table">
                    <thead>
                        <tr>
                            <th>S. No</th>
                            <th>Course Name</th>
                            <th>Employee</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {recentCourses.length > 0 ? (
                            recentCourses.map((item, index) => (
                                <tr key={`${item.id}-${index}`}>
                                    <td>{index + 1}</td>
                                    <td style={{ fontWeight: 500 }}>{item.courseName}</td>
                                    <td>{item.employeeName}</td>
                                    <td>
                                        <span className={`status-badge ${getStatusClass(item.status)}`}>
                                            {formatStatus(item.status)}
                                        </span>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="4" style={{ textAlign: 'center', padding: '2rem', color: '#6b7280' }}>
                                    No courses approved yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const AllAssignedCourses = () => {
    const { teamMembers } = useData();
    const navigate = useNavigate();

    const allAssigned = teamMembers.flatMap(member =>
        member.assignedCourses.map(course => ({
            id: course.courseId,
            courseName: course.courseName,
            employeeName: member.name,
            progress: course.progress,
            status: course.status
        }))
    );

    const [searchTerm, setSearchTerm] = useState('');

    const getStatusClass = (status) => {
        if (!status) return 'not-started';
        const s = status.toLowerCase().replace('_', '-');
        return s;
    };

    const formatStatus = (status) => {
        if (!status) return 'Not_Started';
        if (status === 'IN_PROGRESS') return 'In Progress';
        if (status === 'COMPLETED') return 'Completed';
        if (status === 'NOT_STARTED') return 'Not_Started';
        return status.replace(/_/g, ' ');
    };

    const filteredAssigned = allAssigned.filter(item =>
        item.courseName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.employeeName.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="course-management-container">
            <div className="header-with-arrow">
                <ArrowLeft
                    className="back-arrow-icon"
                    onClick={() => navigate('/manager')}
                />
                <h3 className="card-title" style={{ marginBottom: 0 }}>All Active courses</h3>
            </div>

            <div className="team-filter-bar" style={{ justifyContent: 'center' }}>
                <div className="cm-search-container">
                    <input
                        type="text"
                        className="cm-search-input"
                        placeholder="Search by course or employee"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <Search className="cm-search-icon" size={20} />
                </div>
            </div>

            <div className="table-container">
                <table className="data-table">
                    <thead>
                        <tr>
                            <th>S. No</th>
                            <th>Course Name</th>
                            <th>Employee</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredAssigned.length > 0 ? (
                            filteredAssigned.map((item, index) => (
                                <tr key={`${item.id}-${index}`}>
                                    <td>{index + 1}</td>
                                    <td style={{ fontWeight: 500 }}>{item.courseName}</td>
                                    <td>{item.employeeName}</td>
                                    <td>
                                        <span className={`status-badge ${getStatusClass(item.status)}`}>
                                            {formatStatus(item.status)}
                                        </span>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="4" style={{ textAlign: 'center', padding: '2rem', color: '#6b7280' }}>
                                    No courses found matching "{searchTerm}"
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const ActiveCoursesPage = () => {
    const { teamMembers } = useData();
    const navigate = useNavigate();

    // Group courses from all team members to get unique ones
    const activeCoursesMap = new Map();

    teamMembers.forEach(member => {
        if (member.assignedCourses) {
            member.assignedCourses.forEach(course => {
                const courseId = course.courseId || course.id;
                if (!activeCoursesMap.has(courseId)) {
                    activeCoursesMap.set(courseId, {
                        id: courseId,
                        name: course.courseName || course.title,
                        category: course.category || "General",
                        users: new Set([member.id])
                    });
                } else {
                    const existing = activeCoursesMap.get(courseId);
                    existing.users.add(member.id);
                }
            });
        }
    });

    const activeCoursesList = Array.from(activeCoursesMap.values());

    return (
        <div className="course-management-container">
            <div className="header-with-arrow">
                <ArrowLeft
                    className="back-arrow-icon"
                    onClick={() => navigate('/manager')}
                />
                <h3 className="card-title" style={{ marginBottom: 0 }}>Active Courses</h3>
            </div>

            <div className="table-container" style={{ marginTop: '1.5rem' }}>
                <table className="data-table">
                    <thead>
                        <tr>
                            <th>S. No</th>
                            <th>Course ID</th>
                            <th>Course Name</th>
                            <th>Category</th>
                            <th style={{ textAlign: 'center' }}>Number of People</th>
                            <th style={{ textAlign: 'center' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {activeCoursesList.length > 0 ? (
                            activeCoursesList.map((course, index) => (
                                <tr key={course.id}>
                                    <td>{index + 1}</td>
                                    <td>#{course.id}</td>
                                    <td style={{ fontWeight: 500, color: '#1f2937' }}>{course.name}</td>
                                    <td>
                                        <span className="category-badge">
                                            {course.category}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'center', fontWeight: 600, color: '#4b5563' }}>{course.users.size}</td>
                                    <td style={{ textAlign: 'center' }}>
                                        <button
                                            className="btn-reminder"
                                            style={{
                                                backgroundColor: '#f97316',
                                                color: 'white',
                                                padding: '6px 16px',
                                                borderRadius: '4px',
                                                fontSize: '13px',
                                                fontWeight: 600,
                                                border: 'none',
                                                cursor: 'pointer',
                                                transition: 'background-color 0.2s'
                                            }}
                                            onClick={() => navigate(`/manager/course-management/${course.id}`)}
                                            onMouseEnter={(e) => e.target.style.backgroundColor = '#ea580c'}
                                            onMouseLeave={(e) => e.target.style.backgroundColor = '#f97316'}
                                        >
                                            Assign
                                        </button>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="6" style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
                                    No active courses found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const InactiveCoursesPage = () => {
    const { teamMembers, courses } = useData();
    const navigate = useNavigate();

    // Get set of assigned course IDs
    const assignedCourseIds = new Set();
    teamMembers.forEach(member => {
        if (member.assignedCourses) {
            member.assignedCourses.forEach(course => {
                assignedCourseIds.add(course.courseId || course.id);
            });
        }
    });

    // Filter courses that are NOT in the assigned set
    const inactiveCourses = courses.filter(course => !assignedCourseIds.has(course.id));

    return (
        <div className="course-management-container">
            <div className="header-with-arrow">
                <ArrowLeft
                    className="back-arrow-icon"
                    onClick={() => navigate('/manager')}
                />
                <h3 className="card-title" style={{ marginBottom: 0 }}>Inactive Courses</h3>
            </div>

            <div className="table-container" style={{ marginTop: '1.5rem' }}>
                <table className="data-table">
                    <thead>
                        <tr>
                            <th>S. No</th>
                            <th>Course ID</th>
                            <th>Course Name</th>
                            <th>Category</th>
                            <th style={{ textAlign: 'center' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {inactiveCourses.length > 0 ? (
                            inactiveCourses.map((course, index) => (
                                <tr key={course.id}>
                                    <td>{index + 1}</td>
                                    <td>#{course.id}</td>
                                    <td style={{ fontWeight: 500, color: '#1f2937' }}>{course.title}</td>
                                    <td>
                                        <span className="category-badge">
                                            {course.category || "General"}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'center' }}>
                                        <button
                                            className="btn-reminder"
                                            style={{
                                                backgroundColor: '#f97316',
                                                color: 'white',
                                                padding: '6px 16px',
                                                borderRadius: '4px',
                                                fontSize: '13px',
                                                fontWeight: 600,
                                                border: 'none',
                                                cursor: 'pointer',
                                                transition: 'background-color 0.2s'
                                            }}
                                            onClick={() => navigate(`/manager/course-management/${course.id}`)}
                                            onMouseEnter={(e) => e.target.style.backgroundColor = '#ea580c'}
                                            onMouseLeave={(e) => e.target.style.backgroundColor = '#f97316'}
                                        >
                                            Assign
                                        </button>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="5" style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
                                    No inactive courses found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const ManagerLayout = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);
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

    return (
        <div className="app-layout">
            <Sidebar isOpen={isSidebarOpen} onClose={closeSidebar} />

            {isSidebarOpen && <div className="sidebar-overlay" onClick={closeSidebar}></div>}

            <div className="main-content">
                <div className="main-container">
                    <Header toggleSidebar={toggleSidebar} />

                    <main className="content-scrollable">
                        <Outlet />
                    </main>
                </div>
            </div>
        </div>
    );
};

// --- Pages ---

const DashboardHome = () => {
    const navigate = useNavigate();
    const { teamMembers, courses } = useData();

    // ✅ Total Members
    const totalMembers = teamMembers.length;

    // ✅ Assigned Courses (Unique courses assigned to team members)
    const assignedCoursesCount = new Set(
        teamMembers.flatMap(member => (member.assignedCourses || []).map(c => c.courseId))
    ).size;

    // ✅ Un Assigned Courses (Courses available but not assigned to team)
    const unassignedCoursesCount = courses.length - assignedCoursesCount;

    return (
        <>
            {/* Stats Row */}
            <div className="stats-grid">
                <StatsCard
                    icon={Users}
                    label="Team Members"
                    value={totalMembers}
                    colorClass="bg-blue"
                    type="assigned"
                    onClick={() => navigate('my-team')}
                />

                <StatsCard
                    icon={CheckCircle}
                    label="Active courses"
                    value={assignedCoursesCount}
                    colorClass="bg-green"
                    type="published"
                    onClick={() => navigate('active-courses')}
                />

                <StatsCard
                    icon={Clock}
                    label="Inactive courses"
                    value={unassignedCoursesCount}
                    colorClass="bg-amber"
                    type="unassigned"
                    onClick={() => navigate('inactive-courses')}
                />
            </div>

            {/* Content Row */}
            <div className="dashboard-grid">
                <div className="grid-main">
                    <CourseTable />
                </div>

                <div className="grid-side">
                    <TeamChart />
                </div>
            </div>
        </>
    );
};


const MyTeam = () => {
    const navigate = useNavigate();
    const { teamMembers, fetchEmployees, fetchUnreadCounts } = useData();
    const [searchTerm, setSearchTerm] = useState('');

    const handleMemberClick = async (memberId) => {
        try {
            const token = localStorage.getItem("token");
            await axios.put(`${API_BASE_URL}/manager/team/${memberId}/mark-viewed`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchEmployees();
            fetchUnreadCounts();
            navigate(`/manager/my-team/${memberId}`);
        } catch (err) {
            console.error("Error marking member as viewed", err);
            navigate(`/manager/my-team/${memberId}`);
        }
    };

    // Filter members based on search term
    const filteredMembers = teamMembers.filter(member => {
        const fullSearch = searchTerm.toLowerCase();
        const name = (member.name || "").toLowerCase();
        const email = (member.email || "").toLowerCase();
        return name.includes(fullSearch) || email.includes(fullSearch);
    });

    // Helper to calculate average progress
    const calculateProgress = (courses) => {
        if (!courses || courses.length === 0) return 0;
        const totalProgress = courses.reduce((sum, course) => sum + course.progress, 0);
        return Math.round(totalProgress / courses.length);
    };

    // Using stroke colors for SVG circles
    const getStrokeColor = (progress) => {
        if (progress === 100) return '#22c55e';
        if (progress >= 40) return '#facc15';
        return '#f87171';
    }

    // Inline style helper for text colors if needed, or mapping to classes
    const getProgressTextColor = (progress) => {
        if (progress === 100) return 'var(--success-color)';
        if (progress >= 40) return 'var(--warning-color)';
        return 'var(--danger-color)';
    }

    return (
        <div className="user-management-container">
            <div className="team-header">
                <div>
                    <h1 className="team-title" style={{ fontSize: '1.25rem', marginBottom: '0.1rem' }}>My Team</h1>
                    <p className="team-subtitle" style={{ fontSize: '0.75rem', margin: 0 }}>
                        Manage and monitor your team member's progress, assignments, and performance.
                    </p>
                </div>

                <div className="cm-search-container" style={{ maxWidth: '300px', width: '100%', marginBottom: 0 }}>
                    <input
                        type="text"
                        className="cm-search-input"
                        placeholder="Search team members..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{ padding: '8px 40px 8px 16px', fontSize: '13px' }}
                    />
                    <Search className="cm-search-icon" size={17} style={{ right: '12px' }} />
                </div>
            </div>

            <div className="table-container">
                <table className="team-table">
                    <thead>
                        <tr>
                            <th>S. No</th>
                            <th>Name</th>
                            <th>Email</th>
                            <th style={{ textAlign: 'center' }}>Number of Courses</th>
                            <th style={{ textAlign: 'center' }}>Progress</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredMembers.map((member, index) => {
                            const progress = calculateProgress(member.assignedCourses);
                            const courseCount = member.assignedCourses.length;
                            const radius = 18;
                            const circumference = 2 * Math.PI * radius;
                            const strokeDashoffset = circumference - (progress / 100) * circumference;

                            return (
                                <tr
                                    key={member.id}
                                    onClick={() => handleMemberClick(member.id)}
                                    style={{ cursor: 'pointer', backgroundColor: !member.viewedByManager ? '#fef2f2' : 'transparent' }}
                                >
                                    <td>{index + 1}</td>
                                    <td>
                                        <div style={{ fontWeight: 500, color: '#1f2937' }}>
                                            {member.name}
                                        </div>
                                    </td>
                                    <td>{member.email}</td>
                                    <td style={{ textAlign: 'center', fontWeight: 500 }}>{courseCount}</td>
                                    <td style={{ display: 'flex', justifyContent: 'center' }}>
                                        <div className="progress-ring-container">
                                            {/* Background Circle */}
                                            <svg width="48" height="48" style={{ transform: 'rotate(-90deg)' }}>
                                                <circle
                                                    cx="24"
                                                    cy="24"
                                                    r={radius}
                                                    stroke="#e5e7eb"
                                                    strokeWidth="4"
                                                    fill="none"
                                                />
                                                {/* Progress Circle */}
                                                <circle
                                                    cx="24"
                                                    cy="24"
                                                    r={radius}
                                                    stroke={getStrokeColor(progress)}
                                                    strokeWidth="4"
                                                    fill="none"
                                                    strokeDasharray={circumference}
                                                    strokeDashoffset={strokeDashoffset}
                                                    strokeLinecap="round"
                                                    style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                                                />
                                            </svg>
                                            <span className="progress-text" style={{ color: getProgressTextColor(progress) }}>
                                                {progress}%
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                        {filteredMembers.length === 0 && (
                            <tr>
                                <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: '#6b7280' }}>
                                    No team members found matching your search.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const TeamMemberDetails = () => {
    const { memberId } = useParams();
    const navigate = useNavigate();
    const { teamMembers, fetchEmployees } = useData();
    const [searchTerm, setSearchTerm] = useState('');

    const memberDetails = teamMembers.find(m => m.id === parseInt(memberId));

    if (!memberDetails) {
        return <div>Member not found</div>;
    }

    const assignedCourses = memberDetails.assignedCourses || [];

    const filteredCourses = assignedCourses.filter(course =>
        (course.courseName || course.title || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (course.category || "").toLowerCase().includes(searchTerm.toLowerCase())
    );

    const getCourseStatus = (progress, deadline) => {
        if (progress === 100) return { label: 'Completed', className: 'completed' };

        const today = new Date();
        const deadlineDate = new Date(deadline);

        if (deadlineDate < today && progress < 100) return { label: 'Overdue', className: 'overdue' };

        const timeDiff = deadlineDate - today;
        const daysDiff = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));

        if (daysDiff <= 3 && progress < 100) return { label: 'Deadline Near', className: 'near' };

        return { label: 'In Progress', className: 'progress' };
    };

    const [confirmModal, setConfirmModal] = useState({ isOpen: false, courseId: null, courseTitle: '' });
    const [statusModal, setStatusModal] = useState({ isOpen: false, type: 'success', message: '' });

    const handleSendReminder = async (course) => {
        if (course.reminderSent) {
            setStatusModal({ isOpen: true, type: 'notice', message: 'Reminder email has already been sent for this course.' });
            return;
        }

        try {
            const token = localStorage.getItem("token");
            const cId = course.courseId || course.id;
            await axios.post(`${API_BASE_URL}/manager/send-reminder`, {
                courseId: parseInt(cId),
                employeeId: parseInt(memberDetails.id),
                employeeIds: [parseInt(memberDetails.id)]
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setStatusModal({ isOpen: true, type: 'success', message: 'Reminder email sent successfully!' });
            // Refresh team data to update the reminderSent flag locally
            if (fetchEmployees) fetchEmployees();
        } catch (error) {
            console.error("Failed to send reminder", error);
            setStatusModal({ isOpen: true, type: 'error', message: 'Failed to send reminder email. Please try again.' });
        }
    };

    const handleUnassignClick = (course) => {
        setConfirmModal({
            isOpen: true,
            courseId: course.courseId || course.id,
            courseTitle: course.courseName || course.title || "this course"
        });
    };

    const executeUnassign = async () => {
        const cId = confirmModal.courseId;
        setConfirmModal({ isOpen: false, courseId: null, courseTitle: '' });
        try {
            const token = localStorage.getItem("token");
            const courseIdVal = cId ? parseInt(cId) : null;
            const empIdVal = memberDetails?.id ? parseInt(memberDetails.id) : null;
            await axios.post(`${API_BASE_URL}/manager/unassign-course`, {
                courseId: courseIdVal,
                employeeId: empIdVal,
                employeeIds: empIdVal ? [empIdVal] : []
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setStatusModal({ isOpen: true, type: 'success', message: 'Course unassigned successfully!' });
            if (fetchEmployees) fetchEmployees();
        } catch (error) {
            console.error("Failed to unassign course", error);
            const errMsg = error.response?.data?.error || error.response?.data?.message || 'Failed to unassign course. Please try again.';
            setStatusModal({ isOpen: true, type: 'error', message: errMsg });
        }
    };

    return (
        <div className="user-management-container">
            <div className="header-with-arrow" style={{ padding: '1rem 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e5e7eb', marginBottom: '1rem' }}>
                <div className="team-title-section" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ArrowLeft
                        className="team-back-btn"
                        onClick={() => navigate('/manager/my-team')}
                    />
                    <div>
                        <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '0rem' }}>{memberDetails.name}</h2>
                        <p style={{ color: '#6b7280', margin: 0, fontSize: '0.8rem' }}>{memberDetails.email}</p>
                    </div>
                </div>

                <div className="cm-search-container" style={{ maxWidth: '280px', width: '100%', marginBottom: 0 }}>
                    <input
                        type="text"
                        className="cm-search-input"
                        placeholder="Search assigned courses..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{ padding: '8px 40px 8px 16px', fontSize: '13px' }}
                    />
                    <Search className="cm-search-icon" size={16} style={{ right: '12px' }} />
                </div>
            </div>

            <div className="employee-courses-container">
                {filteredCourses.length > 0 ? (
                    filteredCourses.map((course) => (
                        <div key={course.id || course.courseId} className="employee-course-card">
                            <div className="employee-course-image-container">
                                <img
                                    src={getMediaUrl(course.thumbnailUrl) || "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=60"}
                                    alt={course.courseName || course.title}
                                    className="employee-course-image"
                                />
                                <div className={`employee-progress-badge ${course.progress === 100 ? 'completed' : ''}`}>
                                    {course.progress === 100 ? 'Completed' : `${course.progress}%`}
                                </div>
                            </div>

                            <div className="employee-course-content">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                                    <h3 className="employee-course-title" style={{ margin: 0, fontSize: '14px', flex: 1 }}>
                                        {course.courseName || course.title}
                                    </h3>
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            marginTop: '6px',
                                            marginBottom: '8px',
                                            fontSize: '13px'
                                        }}
                                    >

                                        <span
                                            style={{
                                                color: '#f59e0b'
                                            }}
                                        >
                                            ⭐
                                        </span>

                                        <span
                                            style={{
                                                fontWeight: '600',
                                                color: '#334155'
                                            }}
                                        >
                                            {course.rating
                                                ? Number(course.rating).toFixed(1)
                                                : '0.0'}
                                        </span>

                                        <span
                                            style={{
                                                color: '#94a3b8'
                                            }}
                                        >
                                            ({course.ratingCount || 0} ratings)
                                        </span>

                                    </div>
                                    <div className="employee-course-meta-item" style={{ fontSize: '10px', color: '#94a3b8', whiteSpace: 'nowrap', marginLeft: '8px' }}>
                                        <Clock size={12} />
                                        <span>{course.duration || "N/A"}</span>
                                    </div>
                                </div>

                                <div className="employee-course-meta">
                                    <div style={{ fontSize: '11px', color: '#9CA3AF', marginBottom: '4px' }}>
                                        Category: {course.category || "General"}
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        {course.enrollmentType === 'SELF_ENROLLMENT' ? (
                                            <>
                                                <span style={{ color: '#22c55e', fontSize: '11px', fontWeight: 600 }}>
                                                    {course.progress === 100 ? 'Enrollment completed' : 'Enrolled'}
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                {course.progress === 100 ? (
                                                    <span style={{ color: '#22c55e', fontSize: '11px', fontWeight: 600 }}>Assignment completed</span>
                                                ) : (
                                                    <>
                                                        <span style={{ color: '#ef4444', fontSize: '11px', fontWeight: 600 }}>Assigned</span>
                                                        <span style={{ color: '#9CA3AF', fontSize: '11px' }}>• Due: {course.deadline}</span>
                                                    </>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="employee-course-footer">
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', gap: '8px' }}>
                                        <button
                                            onClick={() => handleSendReminder(course)}
                                            className="btn-reminder"
                                            title={course.reminderSent ? "Reminder already sent" : "Send Reminder"}
                                            style={{
                                                flex: 1,
                                                padding: '6px 0',
                                                backgroundColor: course.reminderSent ? '#94a3b8' : '#f97316',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '6px',
                                                fontSize: '11px',
                                                fontWeight: 600,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '6px',
                                                cursor: course.reminderSent ? 'default' : 'pointer',
                                                transition: 'all 0.2s'
                                            }}
                                        >
                                            <Mail size={13} />
                                            <span>{course.reminderSent ? 'Sent' : 'Email'}</span>
                                        </button>

                                        <button
                                            onClick={() => handleUnassignClick(course)}
                                            className="btn-unassign"
                                            title="Unassign this course"
                                            style={{
                                                flex: 1,
                                                padding: '6px 0',
                                                backgroundColor: '#fef2f2',
                                                color: '#ef4444',
                                                border: '1px solid #fecaca',
                                                borderRadius: '6px',
                                                fontSize: '11px',
                                                fontWeight: 600,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '6px',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s'
                                            }}
                                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#fee2e2'}
                                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#fef2f2'}
                                        >
                                            <Trash2 size={13} />
                                            <span>Unassign</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))
                ) : (
                    <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
                        No courses found matching "{searchTerm}"
                    </div>
                )}
            </div>

            {/* In-App Confirmation Modal for Unassigning */}
            {confirmModal.isOpen && (
                <div
                    className="modal-overlay"
                    onClick={() => setConfirmModal({ isOpen: false, courseId: null, courseTitle: '' })}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        backgroundColor: 'rgba(11, 31, 56, 0.6)',
                        backdropFilter: 'blur(3px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999
                    }}
                >
                    <div
                        className="modal-content"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            backgroundColor: 'white',
                            padding: '24px',
                            borderRadius: '16px',
                            width: '90%',
                            maxWidth: '420px',
                            textAlign: 'center',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
                            border: '1px solid #e2e8f0',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '16px'
                        }}
                    >
                        <div style={{
                            width: '48px',
                            height: '48px',
                            backgroundColor: '#fee2e2',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#ef4444'
                        }}>
                            <Trash2 size={24} />
                        </div>
                        <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#0f172a', margin: 0 }}>
                            Unassign Course
                        </h3>
                        <p style={{ fontSize: '14px', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                            Are you sure you want to unassign <strong>{confirmModal.courseTitle}</strong> from <strong>{memberDetails.name}</strong>?
                        </p>
                        <div style={{ display: 'flex', gap: '12px', width: '100%', marginTop: '8px' }}>
                            <button
                                onClick={() => setConfirmModal({ isOpen: false, courseId: null, courseTitle: '' })}
                                style={{
                                    flex: 1,
                                    padding: '10px 16px',
                                    borderRadius: '8px',
                                    border: '1px solid #cbd5e1',
                                    backgroundColor: 'white',
                                    color: '#475569',
                                    fontSize: '14px',
                                    fontWeight: '600',
                                    cursor: 'pointer'
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={executeUnassign}
                                style={{
                                    flex: 1,
                                    padding: '10px 16px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    backgroundColor: '#ef4444',
                                    color: 'white',
                                    fontSize: '14px',
                                    fontWeight: '600',
                                    cursor: 'pointer'
                                }}
                            >
                                Yes, Unassign
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* In-App Status / Notice Popup Modal */}
            {statusModal.isOpen && (
                <div
                    className="modal-overlay"
                    onClick={() => setStatusModal({ isOpen: false, type: 'success', message: '' })}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        backgroundColor: 'rgba(11, 31, 56, 0.6)',
                        backdropFilter: 'blur(3px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999
                    }}
                >
                    <div
                        className="modal-content"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            backgroundColor: 'white',
                            padding: '24px',
                            borderRadius: '16px',
                            width: '90%',
                            maxWidth: '380px',
                            textAlign: 'center',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
                            border: '1px solid #e2e8f0',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '16px'
                        }}
                    >
                        <div style={{
                            width: '48px',
                            height: '48px',
                            backgroundColor: statusModal.type === 'success' ? '#ecfdf5' : statusModal.type === 'notice' ? '#fffbeb' : '#fef2f2',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: statusModal.type === 'success' ? '#10b981' : statusModal.type === 'notice' ? '#f59e0b' : '#ef4444'
                        }}>
                            {statusModal.type === 'success' ? (
                                <CheckCircle size={28} />
                            ) : (
                                <AlertCircle size={28} />
                            )}
                        </div>
                        <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#0f172a', margin: 0 }}>
                            {statusModal.type === 'success' ? 'Success' : statusModal.type === 'notice' ? 'Notice' : 'Error'}
                        </h3>
                        <p style={{ fontSize: '14px', fontWeight: '500', color: '#334155', margin: 0, lineHeight: 1.5 }}>
                            {statusModal.message}
                        </p>
                        <button
                            onClick={() => setStatusModal({ isOpen: false, type: 'success', message: '' })}
                            style={{
                                backgroundColor: statusModal.type === 'success' ? '#10b981' : statusModal.type === 'notice' ? '#f59e0b' : '#ef4444',
                                color: 'white',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '10px 28px',
                                fontSize: '14px',
                                fontWeight: '600',
                                cursor: 'pointer',
                                minWidth: '100px'
                            }}
                        >
                            OK
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

const CourseManagement = () => {
    const { courses } = useData();
    const navigate = useNavigate();

    const [searchTerm, setSearchTerm] = useState('');

    const filteredCourses = courses.filter(course =>
        course.title.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="user-management-container">
            <div className="team-header">
                <div>
                    <h1 className="team-title" style={{ fontSize: '1.25rem', marginBottom: '0.1rem' }}>Assign Courses</h1>
                    <p className="team-subtitle" style={{ fontSize: '0.75rem', margin: 0 }}>
                        Browse and assign available courses to your team members.
                    </p>
                </div>

                <div className="cm-search-container" style={{ maxWidth: '300px', width: '100%', marginBottom: 0 }}>
                    <input
                        type="text"
                        className="cm-search-input"
                        placeholder="Search courses..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{ padding: '8px 40px 8px 16px', fontSize: '13px' }}
                    />
                    <Search className="cm-search-icon" size={17} style={{ right: '12px' }} />
                </div>
            </div>

            <div className="table-container">
                <table className="team-table">
                    <thead>
                        <tr>
                            <th>S.No</th>
                            <th>Course ID</th>
                            <th>Course Name</th>
                            <th>Category</th>
                            <th style={{ textAlign: 'center' }}>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredCourses.length > 0 ? (
                            filteredCourses.map((course, index) => (
                                <tr key={course.id}>
                                    <td>{index + 1}</td>
                                    <td>{course.id}</td>
                                    <td style={{ fontWeight: 500, color: '#1f2937' }}>{course.title}</td>
                                    <td>
                                        <span className="category-badge">
                                            {course.category || "General"}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'center' }}>
                                        <button
                                            onClick={() => navigate(`${course.id}`)}
                                            className="btn-reminder"
                                            style={{ backgroundColor: '#f97316', color: 'white', padding: '6px 16px', borderRadius: '4px', fontSize: '13px', fontWeight: 600, border: 'none', cursor: 'pointer' }}
                                        >
                                            Assign
                                        </button>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: '#6b7280' }}>
                                    No courses found matching "{searchTerm}"
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const CourseAssignment = () => {
    const { courseId } = useParams();
    const navigate = useNavigate();
    const { courses, teamMembers, fetchEmployees } = useData();
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [assignmentDeadline, setAssignmentDeadline] = useState('');
    const [isSuccess, setIsSuccess] = useState(false);
    const [memberSearchTerm, setMemberSearchTerm] = useState('');
    const [confirmModal, setConfirmModal] = useState({ isOpen: false, memberId: null, memberName: '' });
    const [statusModal, setStatusModal] = useState({ isOpen: false, type: 'success', message: '' });

    const course = courses.find(c => c.id === parseInt(courseId));

    if (!course) return <div style={{ padding: '2rem', textAlign: 'center' }}>Course not found</div>;

    const filteredMembers = teamMembers.filter(member =>
        member.name.toLowerCase().includes(memberSearchTerm.toLowerCase()) ||
        member.email.toLowerCase().includes(memberSearchTerm.toLowerCase())
    );

    const toggleMemberSelection = (memberId) => {
        setSelectedMembers(prev =>
            prev.includes(memberId) ? prev.filter(id => id !== memberId) : [...prev, memberId]
        );
    };

    const isMemberAssigned = (member) => {
        const targetId = parseInt(courseId);
        return member.assignedCourses?.some(c => (c.id === targetId) || (c.courseId === targetId));
    };

    const handleAssign = async () => {
        if (selectedMembers.length === 0) {
            setStatusModal({ isOpen: true, type: 'notice', message: 'Please select at least one team member.' });
            return;
        }

        let deadlineToSend = null;
        if (assignmentDeadline) {
            const selectedDate = new Date(assignmentDeadline);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            if (selectedDate <= today) {
                setStatusModal({ isOpen: true, type: 'notice', message: 'Please select a future date for the deadline.' });
                return;
            }
            deadlineToSend = assignmentDeadline;
        } else {
            // Default 1 month from today
            const defaultDate = new Date();
            defaultDate.setMonth(defaultDate.getMonth() + 1);
            deadlineToSend = defaultDate.toISOString().split('T')[0];
        }

        try {
            const token = localStorage.getItem("token");
            const response = await fetch(`${API_BASE_URL}/manager/assign-course`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    courseId: parseInt(courseId),
                    employeeIds: selectedMembers,
                    deadline: deadlineToSend
                })
            });
            if (!response.ok) throw new Error("Assignment failed");

            // Refresh data globally to reflect new assignments
            if (fetchEmployees) fetchEmployees();

            setIsSuccess(true);
            setTimeout(() => navigate("/manager/course-management"), 1500);
        } catch (err) {
            console.error(err);
            setStatusModal({ isOpen: true, type: 'error', message: 'Failed to assign course. Please try again.' });
        }
    };

    const handleUnassignClick = (member) => {
        setConfirmModal({ isOpen: true, memberId: member.id || member.employeeId, memberName: member.name });
    };

    const executeUnassign = async () => {
        const memberId = confirmModal.memberId;
        setConfirmModal({ isOpen: false, memberId: null, memberName: '' });
        try {
            const token = localStorage.getItem("token");
            const courseIdVal = courseId ? parseInt(courseId) : (course?.id ? parseInt(course.id) : null);
            const empIdVal = memberId ? parseInt(memberId) : null;
            const response = await fetch(`${API_BASE_URL}/manager/unassign-course`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    courseId: courseIdVal,
                    employeeId: empIdVal,
                    employeeIds: empIdVal ? [empIdVal] : []
                })
            });
            if (!response.ok) {
                let errMessage = "Unassign failed";
                try {
                    const errJson = await response.json();
                    errMessage = errJson.error || errJson.message || errMessage;
                } catch (_) {
                    const errText = await response.text();
                    if (errText) errMessage = errText;
                }
                throw new Error(errMessage);
            }

            setSelectedMembers(prev => prev.filter(id => id !== memberId));
            // Refresh data globally
            if (fetchEmployees) await fetchEmployees();
            setStatusModal({ isOpen: true, type: 'success', message: 'Course unassigned successfully!' });
        } catch (err) {
            console.error("Failed to unassign course:", err);
            setStatusModal({ isOpen: true, type: 'error', message: err.message || 'Failed to unassign course. Please try again.' });
        }
    };

    if (isSuccess) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', textAlign: 'center' }}>
                <div style={{ width: '4rem', height: '4rem', backgroundColor: '#dcfce7', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
                    <CheckCircle size={32} color="#166534" />
                </div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937', marginBottom: '0.5rem' }}>Assignment Successful!</h2>
                <p style={{ color: '#6b7280' }}>Course has been assigned to {selectedMembers.length} members.</p>
            </div>
        );
    }

    return (
        <div className="user-management-container" style={{ maxWidth: '1000px', margin: '0 auto' }}>
            <div className="team-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <ArrowLeft className="team-back-btn" onClick={() => navigate('/manager/course-management')} />
                    <div>
                        <h1 className="team-title" style={{ fontSize: '1.25rem', marginBottom: '0.1rem' }}>Assign: {course.title}</h1>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <span className="category-badge">{course.category || "General"}</span>
                            <span style={{ fontSize: '11px', color: '#6b7280' }}>• {course.duration || "N/A"}</span>
                        </div>
                    </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <label className="form-label" style={{ marginBottom: 0, whiteSpace: 'nowrap' }}>Due Date (Optional):</label>
                    <input
                        type="date"
                        value={assignmentDeadline}
                        onChange={(e) => setAssignmentDeadline(e.target.value)}
                        className="form-input"
                        style={{ padding: '6px 12px', fontSize: '13px', width: '160px' }}
                    />
                </div>
            </div>

            <div style={{ padding: '0 1.5rem 1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <div className="cm-search-container" style={{ maxWidth: '300px', margin: 0 }}>
                        <input
                            type="text"
                            className="cm-search-input"
                            placeholder="Search team members..."
                            value={memberSearchTerm}
                            onChange={(e) => setMemberSearchTerm(e.target.value)}
                            style={{ padding: '8px 40px 8px 16px', fontSize: '13px' }}
                        />
                        <Search className="cm-search-icon" size={16} style={{ right: '12px' }} />
                    </div>
                    <div style={{ fontSize: '13px', color: '#6b7280', fontWeight: 500 }}>
                        {selectedMembers.length} Members Selected
                    </div>
                </div>

                <div className="table-container" style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                    <table className="team-table">
                        <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                            <tr>
                                <th style={{ width: '50px' }}>S.No</th>
                                <th>Team Member</th>
                                <th>Status</th>
                                <th style={{ textAlign: 'center', width: '80px' }}>Select</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredMembers.length > 0 ? (
                                filteredMembers.map((member, index) => {
                                    const alreadyAssigned = isMemberAssigned(member);
                                    const isSelected = selectedMembers.includes(member.id);
                                    return (
                                        <tr
                                            key={member.id}
                                            onClick={() => !alreadyAssigned && toggleMemberSelection(member.id)}
                                            style={{
                                                cursor: alreadyAssigned ? 'not-allowed' : 'pointer',
                                                backgroundColor: isSelected ? '#f8fafc' : 'transparent',
                                                opacity: alreadyAssigned ? 0.6 : 1
                                            }}
                                        >
                                            <td>{index + 1}</td>
                                            <td>
                                                <div style={{ fontWeight: 500, color: '#1f2937' }}>{member.name}</div>
                                                <div style={{ fontSize: '12px', color: '#6b7280' }}>{member.email}</div>
                                            </td>
                                            <td>
                                                {alreadyAssigned ? (
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#9ca3af', fontSize: '12px' }}>
                                                        <Clock size={12} />
                                                        <span>Already Assigned</span>
                                                    </div>
                                                ) : (
                                                    <span style={{ color: '#22c55e', fontSize: '12px', fontWeight: 500 }}>Available</span>
                                                )}
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                {alreadyAssigned ? (
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleUnassignClick(member);
                                                        }}
                                                        style={{
                                                            background: 'none',
                                                            border: 'none',
                                                            cursor: 'pointer',
                                                            color: '#ef4444',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            padding: '4px',
                                                            borderRadius: '4px',
                                                            transition: 'background-color 0.2s'
                                                        }}
                                                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#fee2e2'}
                                                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                                        title="Unassign Course"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                ) : (
                                                    <div style={{
                                                        width: '18px',
                                                        height: '18px',
                                                        border: `2px solid ${isSelected ? '#f97316' : '#d1d5db'}`,
                                                        borderRadius: '4px',
                                                        margin: '0 auto',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        backgroundColor: isSelected ? '#f97316' : 'white',
                                                        transition: 'all 0.2s'
                                                    }}>
                                                        {isSelected && <CheckCircle size={12} color="white" />}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan="4" style={{ textAlign: 'center', padding: '2rem', color: '#6b7280' }}>No members found</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                        onClick={handleAssign}
                        disabled={selectedMembers.length === 0}
                        style={{
                            backgroundColor: selectedMembers.length === 0 ? '#fdba74' : '#f97316',
                            color: 'white',
                            padding: '10px 24px',
                            borderRadius: '6px',
                            fontSize: '14px',
                            fontWeight: 600,
                            border: 'none',
                            cursor: selectedMembers.length === 0 ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            transition: 'all 0.2s'
                        }}
                    >
                        <Users size={18} />
                        Confirm Assignment
                    </button>
                </div>
            </div>

            {/* In-App Confirmation Modal for Unassign */}
            {confirmModal.isOpen && (
                <div
                    className="modal-overlay"
                    onClick={() => setConfirmModal({ isOpen: false, memberId: null, memberName: '' })}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        backgroundColor: 'rgba(11, 31, 56, 0.6)',
                        backdropFilter: 'blur(3px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999
                    }}
                >
                    <div
                        className="modal-content"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            backgroundColor: 'white',
                            padding: '24px',
                            borderRadius: '16px',
                            width: '90%',
                            maxWidth: '420px',
                            textAlign: 'center',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
                            border: '1px solid #e2e8f0',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '16px'
                        }}
                    >
                        <div style={{
                            width: '48px',
                            height: '48px',
                            backgroundColor: '#fee2e2',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#ef4444'
                        }}>
                            <Trash2 size={24} />
                        </div>
                        <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#0f172a', margin: 0 }}>
                            Unassign Course
                        </h3>
                        <p style={{ fontSize: '14px', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                            Are you sure you want to unassign this course from <strong>{confirmModal.memberName}</strong>?
                        </p>
                        <div style={{ display: 'flex', gap: '12px', width: '100%', marginTop: '8px' }}>
                            <button
                                onClick={() => setConfirmModal({ isOpen: false, memberId: null, memberName: '' })}
                                style={{
                                    flex: 1,
                                    padding: '10px 16px',
                                    borderRadius: '8px',
                                    border: '1px solid #cbd5e1',
                                    backgroundColor: 'white',
                                    color: '#475569',
                                    fontSize: '14px',
                                    fontWeight: '600',
                                    cursor: 'pointer'
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={executeUnassign}
                                style={{
                                    flex: 1,
                                    padding: '10px 16px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    backgroundColor: '#ef4444',
                                    color: 'white',
                                    fontSize: '14px',
                                    fontWeight: '600',
                                    cursor: 'pointer'
                                }}
                            >
                                Yes, Unassign
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* In-App Status / Notice Modal */}
            {statusModal.isOpen && (
                <div
                    className="modal-overlay"
                    onClick={() => setStatusModal({ isOpen: false, type: 'success', message: '' })}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        backgroundColor: 'rgba(11, 31, 56, 0.6)',
                        backdropFilter: 'blur(3px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999
                    }}
                >
                    <div
                        className="modal-content"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            backgroundColor: 'white',
                            padding: '24px',
                            borderRadius: '16px',
                            width: '90%',
                            maxWidth: '380px',
                            textAlign: 'center',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
                            border: '1px solid #e2e8f0',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '16px'
                        }}
                    >
                        <div style={{
                            width: '48px',
                            height: '48px',
                            backgroundColor: statusModal.type === 'success' ? '#ecfdf5' : statusModal.type === 'notice' ? '#fffbeb' : '#fef2f2',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: statusModal.type === 'success' ? '#10b981' : statusModal.type === 'notice' ? '#f59e0b' : '#ef4444'
                        }}>
                            {statusModal.type === 'success' ? (
                                <CheckCircle size={28} />
                            ) : (
                                <AlertCircle size={28} />
                            )}
                        </div>
                        <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#0f172a', margin: 0 }}>
                            {statusModal.type === 'success' ? 'Success' : statusModal.type === 'notice' ? 'Notice' : 'Error'}
                        </h3>
                        <p style={{ fontSize: '14px', fontWeight: '500', color: '#334155', margin: 0, lineHeight: 1.5 }}>
                            {statusModal.message}
                        </p>
                        <button
                            onClick={() => setStatusModal({ isOpen: false, type: 'success', message: '' })}
                            style={{
                                backgroundColor: statusModal.type === 'success' ? '#10b981' : statusModal.type === 'notice' ? '#f59e0b' : '#ef4444',
                                color: 'white',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '10px 28px',
                                fontSize: '14px',
                                fontWeight: '600',
                                cursor: 'pointer',
                                minWidth: '100px'
                            }}
                        >
                            OK
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};


const CourseEnrollments = () => {
    const { fetchUnreadCounts } = useData();
    const [enrollments, setEnrollments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterStatus, setFilterStatus] = useState('PENDING');

    const formatDate = (dateValue) => {
        if (!dateValue) return '-';
        if (Array.isArray(dateValue)) {
            // Spring Boot LocalDateTime often comes as [yyyy, mm, dd, hh, mm]
            const [year, month, day] = dateValue;
            return new Date(year, month - 1, day).toLocaleDateString();
        }
        return new Date(dateValue).toLocaleDateString();
    };

    const [confirmModal, setConfirmModal] = useState({ isOpen: false, id: null, action: '' });
    const [statusModal, setStatusModal] = useState({ isOpen: false, type: 'success', message: '' });

    const fetchEnrollments = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get(`${API_BASE_URL}/manager/enrollments?status=${filterStatus}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setEnrollments(response.data);
        } catch (error) {
            console.error("Error fetching enrollments:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEnrollments();
    }, [filterStatus]);

    const promptAction = (id, action) => {
        setConfirmModal({ isOpen: true, id, action });
    };

    const executeAction = async () => {
        const { id, action } = confirmModal;
        setConfirmModal({ isOpen: false, id: null, action: '' });
        if (!id || !action) return;

        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/manager/enrollments/${id}/${action}`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}` }
            });
            if (response.ok) {
                setStatusModal({
                    isOpen: true,
                    type: 'success',
                    message: action === 'approve' ? 'Approved successfully' : 'Rejected successfully'
                });
                fetchEnrollments();
                if (typeof fetchUnreadCounts === 'function') {
                    fetchUnreadCounts();
                }
            } else {
                setStatusModal({
                    isOpen: true,
                    type: 'error',
                    message: `Failed to ${action} enrollment`
                });
            }
        } catch (error) {
            console.error(`Error ${action}ing enrollment:`, error);
            setStatusModal({
                isOpen: true,
                type: 'error',
                message: `Error processing ${action} request`
            });
        }
    };

    if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading...</div>;

    return (
        <div className="user-management-container" style={{ width: '100%', boxSizing: 'border-box' }}>
            <div className="team-header">
                <div>
                    <h1 className="team-title" style={{ fontSize: '1.25rem', marginBottom: '0.1rem' }}>Course Enrollment Requests</h1>
                    <p className="team-subtitle" style={{ fontSize: '0.75rem', margin: 0 }}>
                        Manage course enrollment requests from employees.
                    </p>
                </div>
                <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        border: '1px solid #d1d5db',
                        fontSize: '14px',
                        outline: 'none'
                    }}
                >
                    <option value="PENDING">Pending</option>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Rejected</option>
                    <option value="ALL">All</option>
                </select>
            </div>

            <div className="table-container" style={{ width: '100%', overflowX: 'auto', boxSizing: 'border-box' }}>
                <table className="team-table" style={{ width: '100%', minWidth: '880px', tableLayout: 'auto' }}>
                    <thead>
                        <tr>
                            <th style={{ width: '50px', textAlign: 'center' }}>S.No</th>
                            <th style={{ width: '80px', textAlign: 'center' }}>Course ID</th>
                            <th style={{ minWidth: '180px' }}>Course Name</th>
                            <th style={{ minWidth: '120px' }}>Category</th>
                            <th style={{ minWidth: '130px' }}>Employee Name</th>
                            <th style={{ minWidth: '100px', whiteSpace: 'nowrap' }}>Request Date</th>
                            <th style={{ minWidth: '100px', whiteSpace: 'nowrap' }}>Action Date</th>
                            <th style={{ width: '160px', minWidth: '160px', textAlign: 'center' }}>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {enrollments.length > 0 ? (
                            enrollments.map((enrollment, index) => (
                                <tr key={enrollment.id}>
                                    <td style={{ textAlign: 'center' }}>{index + 1}</td>
                                    <td style={{ textAlign: 'center' }}>{enrollment.courseId}</td>
                                    <td style={{ fontWeight: 600, color: '#1f2937' }}>{enrollment.courseName}</td>
                                    <td><span className="category-badge">{enrollment.category}</span></td>
                                    <td style={{ color: '#4b5563', whiteSpace: 'nowrap' }}>{enrollment.employeeName}</td>
                                    <td style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>{formatDate(enrollment.requestDate)}</td>
                                    <td style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                                        {formatDate(enrollment.responseDate)}
                                    </td>
                                    <td style={{ textAlign: 'center', whiteSpace: 'nowrap', width: '160px' }}>
                                        {enrollment.status === 'PENDING' ? (
                                            <div style={{ display: 'inline-flex', gap: '8px', justifyContent: 'center', alignItems: 'center' }}>
                                                <button
                                                    onClick={() => promptAction(enrollment.id, 'approve')}
                                                    style={{
                                                        backgroundColor: '#22c55e',
                                                        color: 'white',
                                                        border: 'none',
                                                        padding: '6px 14px',
                                                        borderRadius: '6px',
                                                        cursor: 'pointer',
                                                        fontSize: '12px',
                                                        fontWeight: 600,
                                                        whiteSpace: 'nowrap'
                                                    }}
                                                >
                                                    Approve
                                                </button>
                                                <button
                                                    onClick={() => promptAction(enrollment.id, 'reject')}
                                                    style={{
                                                        backgroundColor: '#ef4444',
                                                        color: 'white',
                                                        border: 'none',
                                                        padding: '6px 14px',
                                                        borderRadius: '6px',
                                                        cursor: 'pointer',
                                                        fontSize: '12px',
                                                        fontWeight: 600,
                                                        whiteSpace: 'nowrap'
                                                    }}
                                                >
                                                    Reject
                                                </button>
                                            </div>
                                        ) : (
                                            <span style={{
                                                padding: '4px 10px',
                                                borderRadius: '20px',
                                                fontSize: '12px',
                                                fontWeight: '700',
                                                backgroundColor: enrollment.status === 'APPROVED' ? '#dcfce7' : '#fee2e2',
                                                color: enrollment.status === 'APPROVED' ? '#166534' : '#991b1b',
                                                display: 'inline-block'
                                            }}>
                                                {enrollment.status}
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: '#6b7280' }}>
                                    No pending enrollment requests.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* In-App Confirmation Modal */}
            {confirmModal.isOpen && (
                <div
                    className="success-modal-overlay"
                    onClick={() => setConfirmModal({ isOpen: false, id: null, action: '' })}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        backgroundColor: 'rgba(11, 31, 56, 0.6)',
                        backdropFilter: 'blur(3px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999
                    }}
                >
                    <div
                        className="success-modal-content"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            backgroundColor: 'white',
                            padding: '2rem',
                            borderRadius: '16px',
                            width: '90%',
                            maxWidth: '420px',
                            textAlign: 'center',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
                            border: '1px solid #e2e8f0',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '16px'
                        }}
                    >
                        <div style={{
                            width: '56px',
                            height: '56px',
                            backgroundColor: confirmModal.action === 'approve' ? '#ecfdf5' : '#fef2f2',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: confirmModal.action === 'approve' ? '#10b981' : '#ef4444'
                        }}>
                            {confirmModal.action === 'approve' ? (
                                <CheckCircle size={32} />
                            ) : (
                                <XCircle size={32} />
                            )}
                        </div>

                        <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#0f172a', margin: 0 }}>
                            {confirmModal.action === 'approve' ? 'Approve Enrollment' : 'Reject Enrollment'}
                        </h3>

                        <p style={{ fontSize: '14px', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                            Are you sure you want to {confirmModal.action} this course enrollment request?
                        </p>

                        <div style={{ display: 'flex', gap: '12px', width: '100%', marginTop: '8px' }}>
                            <button
                                onClick={() => setConfirmModal({ isOpen: false, id: null, action: '' })}
                                style={{
                                    flex: 1,
                                    padding: '10px 16px',
                                    borderRadius: '8px',
                                    border: '1px solid #d1d5db',
                                    backgroundColor: '#f8fafc',
                                    color: '#475569',
                                    fontSize: '14px',
                                    fontWeight: '600',
                                    cursor: 'pointer'
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={executeAction}
                                style={{
                                    flex: 1,
                                    padding: '10px 16px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    backgroundColor: confirmModal.action === 'approve' ? '#22c55e' : '#ef4444',
                                    color: 'white',
                                    fontSize: '14px',
                                    fontWeight: '600',
                                    cursor: 'pointer'
                                }}
                            >
                                {confirmModal.action === 'approve' ? 'Yes, Approve' : 'Yes, Reject'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* In-App Status / Success / Notice Popup Modal */}
            {statusModal.isOpen && (
                <div
                    className="success-modal-overlay"
                    onClick={() => setStatusModal({ isOpen: false, type: 'success', message: '' })}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        backgroundColor: 'rgba(11, 31, 56, 0.6)',
                        backdropFilter: 'blur(3px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999
                    }}
                >
                    <div
                        className="success-modal-content"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            backgroundColor: 'white',
                            padding: '2rem',
                            borderRadius: '16px',
                            width: '90%',
                            maxWidth: '380px',
                            textAlign: 'center',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
                            border: '1px solid #e2e8f0',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '16px'
                        }}
                    >
                        <div style={{
                            width: '56px',
                            height: '56px',
                            backgroundColor: statusModal.type === 'success' ? '#ecfdf5' : '#fef2f2',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: statusModal.type === 'success' ? '#10b981' : '#ef4444'
                        }}>
                            {statusModal.type === 'success' ? (
                                <CheckCircle size={32} />
                            ) : (
                                <AlertCircle size={32} />
                            )}
                        </div>

                        <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#0f172a', margin: 0 }}>
                            {statusModal.type === 'success' ? 'Success' : 'Notice'}
                        </h3>

                        <p style={{ fontSize: '15px', fontWeight: '500', color: '#334155', margin: 0, lineHeight: 1.5 }}>
                            {statusModal.message}
                        </p>

                        <button
                            onClick={() => setStatusModal({ isOpen: false, type: 'success', message: '' })}
                            style={{
                                backgroundColor: statusModal.type === 'success' ? '#10b981' : '#ef4444',
                                color: 'white',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '10px 28px',
                                fontSize: '14px',
                                fontWeight: '600',
                                cursor: 'pointer',
                                minWidth: '100px'
                            }}
                        >
                            OK
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};


// --- Main App Component ---

function ManagerDashboard() {
    return (
        <DataProvider>
            <Routes>
                <Route path="/" element={<ManagerLayout />}>
                    <Route index element={<DashboardHome />} />
                    <Route path="my-team" element={<MyTeam />} />
                    <Route path="my-team/:memberId" element={<TeamMemberDetails />} />
                    <Route path="active-courses" element={<ActiveCoursesPage />} />
                    <Route path="inactive-courses" element={<InactiveCoursesPage />} />
                    <Route path="assigned-courses" element={<AllAssignedCourses />} />
                    <Route path="course-management" element={<CourseManagement />} />
                    <Route path="course-management/:courseId" element={<CourseAssignment />} />
                    <Route path="enrollments" element={<CourseEnrollments />} />
                    <Route path="notifications" element={<NotificationsPage dashboardType="manager" />} />
                    <Route path="reports" element={<PlaceholderPage title="Reports" />} />
                    <Route path="settings" element={<PlaceholderPage title="Settings" />} />
                </Route>
                <Route path="profile" element={<ManagerProfile />} />
            </Routes>
        </DataProvider>
    );
}

const PlaceholderPage = ({ title }) => (
    <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'white', borderRadius: '12px', border: '1px solid #f3f4f6', marginTop: '2rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937', marginBottom: '1rem' }}>{title}</h1>
        <p style={{ fontSize: '1.1rem', color: '#6b7280' }}>Welcome manager</p>
    </div>
);

export default ManagerDashboard;
