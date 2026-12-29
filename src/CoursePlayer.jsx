import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import Confetti from 'react-confetti';
import axios from 'axios'; // Import axios
import { jwtDecode } from 'jwt-decode';
import API_BASE_URL, { getMediaUrl } from './apiConfig';
import './CoursePlayer.css';
import logo from './assets/logo.png';

const CoursePlayer = () => {
    const navigate = useNavigate();
    const { courseId } = useParams();
    const [activeTab, setActiveTab] = useState('overview');
    const [expandedSections, setExpandedSections] = useState({ 1: true });
    // const [progress, setProgress] = useState(65); // derived from course if needed
    const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
    const [showProgressPopup, setShowProgressPopup] = useState(false);
    const [showRatingPopup, setShowRatingPopup] = useState(false);

    const [rating, setRating] = useState(0);

    const [review, setReview] = useState('');

    const [feedbackError, setFeedbackError] = useState('');

    // Celebration animation state
    const [showCelebration, setShowCelebration] = useState(false);
    // Success message card state
    const [showSuccessCard, setShowSuccessCard] = useState(false);
    // Smooth fade-out animation
    const [fadeOut, setFadeOut] = useState(false);

    // Store course reviews
    const [reviews, setReviews] = useState([]);

    const markingCompletedRef = useRef(new Set());
    const completionTriggeredRef = useRef(false);
    const [course, setCourse] = useState(null);
    const [loading, setLoading] = useState(true);
    const videoRef = useRef(null);
    const [resumeTimeSet, setResumeTimeSet] = useState(false);

    // Strict Tracking Refs & Skip Detection
    const furthestWatchedTime = useRef(0);
    const lastTimeRef = useRef(0);
    const [skipWarning, setSkipWarning] = useState({ show: false, message: '' });
    const warningTimeoutRef = useRef(null);

    const showWarningToast = (message) => {
        if (warningTimeoutRef.current) {
            clearTimeout(warningTimeoutRef.current);
        }
        setSkipWarning({ show: true, message });
        warningTimeoutRef.current = setTimeout(() => {
            setSkipWarning({ show: false, message: '' });
        }, 3200);
    };

    useEffect(() => {
        return () => {
            if (warningTimeoutRef.current) {
                clearTimeout(warningTimeoutRef.current);
            }
        };
    }, []);

    const token = localStorage.getItem('token');

    useEffect(() => {
        const fetchCourse = async () => {
            try {
                const response = await axios.get(`${API_BASE_URL}/employee/courses/${courseId}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setCourse(response.data);
            } catch (error) {
                console.error("Error fetching course:", error);
            } finally {
                setLoading(false);
            }
        };

        if (token && courseId) {
            fetchCourse();
        }
    }, [courseId, token]);

    // Fetch reviews after course loads
    useEffect(() => {

        // Only fetch if course exists
        if (course?.id) {

            fetchReviews();
        }

    }, [course]);

    // Resume video logic
    useEffect(() => {
        if (course && videoRef.current && !resumeTimeSet) {
            const rawInitialTime = course.lastWatchedTimestamp || 0;
            const isCompletedCourse = course.progress === 100;

            if (isCompletedCourse) {
                furthestWatchedTime.current = videoRef.current.duration || 999999;
                videoRef.current.currentTime = rawInitialTime;
                lastTimeRef.current = rawInitialTime;
                setResumeTimeSet(true);
                return;
            }

            // For in-progress courses, validate and clamp initialTime against module boundaries
            let safeResumeTime = rawInitialTime;
            let maxLegitimateTime = 0;

            if (course.contents && course.contents.length > 0) {
                const firstUncompletedIndex = course.contents.findIndex(c => !c.completed);

                if (firstUncompletedIndex === -1) {
                    maxLegitimateTime = videoRef.current.duration || 999999;
                } else if (firstUncompletedIndex === 0) {
                    const nextModule = course.contents[1];
                    const moduleEnd = nextModule ? nextModule.timestamp : (videoRef.current.duration || 999999);
                    maxLegitimateTime = Math.min(rawInitialTime, moduleEnd);
                    safeResumeTime = Math.min(rawInitialTime, moduleEnd);
                } else {
                    const currentModuleStart = course.contents[firstUncompletedIndex].timestamp || 0;
                    const nextModule = course.contents[firstUncompletedIndex + 1];
                    const currentModuleEnd = nextModule ? nextModule.timestamp : (videoRef.current.duration || 999999);

                    maxLegitimateTime = Math.max(currentModuleStart, Math.min(rawInitialTime, currentModuleEnd));
                    safeResumeTime = Math.min(Math.max(rawInitialTime, currentModuleStart), currentModuleEnd);
                }
            } else {
                maxLegitimateTime = safeResumeTime;
            }

            furthestWatchedTime.current = Math.max(0, maxLegitimateTime);
            lastTimeRef.current = safeResumeTime;
            videoRef.current.currentTime = safeResumeTime;
            setResumeTimeSet(true);
        }
    }, [course, resumeTimeSet]);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('user');
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
        sessionStorage.clear();
        navigate('/', { replace: true });
    };

    const toggleProfileMenu = (e) => {
        e.stopPropagation();
        setIsProfileMenuOpen(!isProfileMenuOpen);
    };

    // Close profile menu when clicking outside
    React.useEffect(() => {
        const handleClickOutside = () => {
            if (isProfileMenuOpen) {
                setIsProfileMenuOpen(false);
            }
        };

        document.addEventListener('click', handleClickOutside);
        return () => {
            document.removeEventListener('click', handleClickOutside);
        };
    }, [isProfileMenuOpen]);

    const toggleSection = (id) => {
        setExpandedSections(prev => ({
            ...prev,
            [id]: !prev[id]
        }));
    };

    const updateProgress = async (newProgress, currentTime) => {
        // LOCK PROGRESS: If course is already 100% completed, DO NOT update or downgrade it.
        if (course?.progress === 100) {
            return;
        }

        if (newProgress === 100) {
            if (completionTriggeredRef.current) return;
            completionTriggeredRef.current = true;
            setCourse(prev => ({
                ...prev,
                progress: 100,
                lastWatchedTimestamp: currentTime
            }));
        }

        try {
            await axios.post(`${API_BASE_URL}/employee/courses/${courseId}/progress`, null, {
                params: {
                    progress: newProgress,
                    lastWatchedTimestamp: currentTime
                },
                headers: { Authorization: `Bearer ${token}` }
            });
            // Update local state immediately for instant feedback
            if (newProgress !== 100) {
                setCourse(prev => ({
                    ...prev,
                    progress: newProgress,
                    lastWatchedTimestamp: currentTime
                }));
            }
        } catch (error) {
            console.error("Error updating progress:", error);
            if (newProgress === 100) {
                completionTriggeredRef.current = false;
            }
        }
    };

    const seekContent = (content) => {
        if (!videoRef.current) return;
        const targetTime = content.timestamp || 0;
        videoRef.current.currentTime = targetTime;
        lastTimeRef.current = targetTime;
        videoRef.current.play();
        // Progress is CONSERVED: jumping to a module does not mark it or prior modules completed.
    };

    const markContentCompleted = async (contentId) => {
        if (!contentId || markingCompletedRef.current.has(contentId)) {
            return;
        }

        markingCompletedRef.current.add(contentId);

        try {
            await axios.post(`${API_BASE_URL}/employee/courses/content/${contentId}/complete`, null, {
                headers: { Authorization: `Bearer ${token}` }
            });
            // Update local state
            setCourse(prev => ({
                ...prev,
                contents: prev.contents.map(c =>
                    c.id === contentId ? { ...c, completed: true } : c
                )
            }));
        } catch (error) {
            console.error("Error marking content as completed:", error);
            markingCompletedRef.current.delete(contentId);
        }
    };

    const handleSeeking = () => {
        // Candidate can freely seek/scrub to any point of the video
    };

    const handleSeeked = (e) => {
        const video = e.target;
        if (!video) return;
        // Update lastTimeRef to the new seeked position so playback delta is tracked accurately
        lastTimeRef.current = video.currentTime;
        // Progress is CONSERVED: seeking does not advance furthestWatchedTime or progress.
    };

    const handleLoadedMetadata = () => {
        if (course && course.progress === 100 && videoRef.current) {
            furthestWatchedTime.current = videoRef.current.duration || 999999;
        }
    };

    const handleTimeUpdate = (e) => {
        const video = e.target;
        if (!video || !video.duration) return;

        const currentTime = video.currentTime;
        const lastTime = lastTimeRef.current;
        const delta = currentTime - lastTime;
        const isCompletedCourse = course?.progress === 100;

        if (!isCompletedCourse) {
            // Normal contiguous playback detection (supports up to 2x speed)
            const maxNormalDelta = Math.max(2.5, (video.playbackRate || 1) * 2.0);

            // Genuine playback: advance furthestWatchedTime ONLY when playback is contiguous
            // from the candidate's legitimately earned watch boundary.
            // If the candidate skips ahead (e.g. to 50%, 70%), they can watch freely,
            // but furthestWatchedTime does NOT jump. Progress remains CONSERVED.
            if (delta > 0 && delta <= maxNormalDelta) {
                if (currentTime <= furthestWatchedTime.current + 1.5) {
                    furthestWatchedTime.current = Math.max(furthestWatchedTime.current, currentTime);
                }
            }
        }

        lastTimeRef.current = currentTime;

        // Progress must be earned strictly by genuine playback duration (furthestWatchedTime)
        const genuineTime = isCompletedCourse
            ? video.duration
            : Math.min(furthestWatchedTime.current, video.duration);

        let currentProgress = Math.min(100, Math.floor((genuineTime / video.duration) * 100));

        // Module completion rule:
        // A module can only be completed after ALL previous modules are completed
        if (course.contents && course.contents.length > 0) {
            course.contents.forEach((item, index) => {
                if (item.completed) return;

                const nextItem = course.contents[index + 1];
                const endTime = nextItem ? nextItem.timestamp : video.duration;

                // 1. All preceding modules must already be completed
                const precedingCompleted = index === 0 || course.contents.slice(0, index).every(c => c.completed);

                // 2. Genuine playback time has naturally reached the end of this module
                const hasWatchedToEnd = furthestWatchedTime.current >= (endTime - 0.5);

                if (precedingCompleted && hasWatchedToEnd) {
                    markContentCompleted(item.id);
                }
            });
        }

        // Strict 100% Capping: 100% can ONLY be reached if all modules are completed and user reached video end
        const allModulesDone = !course.contents || course.contents.length === 0 || course.contents.every(c => c.completed);
        const reachedVideoEnd = furthestWatchedTime.current >= (video.duration - 2.0);

        if (currentProgress >= 100 && (!allModulesDone || !reachedVideoEnd)) {
            currentProgress = 99;
        }

        // Periodic progress update to backend
        const now = Date.now();
        if (!video.lastUpdate || now - video.lastUpdate > 5000 || (currentProgress === 100 && course.progress !== 100)) {
            video.lastUpdate = now;
            if (currentProgress > (course.progress || 0)) {
                updateProgress(currentProgress, genuineTime);
            }
        }
    };

    const handleSubmitFeedback = async () => {
        setFeedbackError('');

        // Rating mandatory and range validation
        if (rating === undefined || rating === null || rating === '' || Number(rating) === 0) {
            setFeedbackError("Please select rating");
            alert("Please select rating");
            return;
        }

        const numRating = parseFloat(rating);
        if (isNaN(numRating) || numRating < 1.0 || numRating > 5.0) {
            setFeedbackError("Rating must be between 1 and 5");
            alert("Rating must be between 1 and 5");
            return;
        }

        try {

            let decodedToken;
            try {
                decodedToken = jwtDecode(token);
            } catch (e) {
                const base64Url = token.split('.')[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                decodedToken = JSON.parse(window.atob(base64));
            }

            console.log(decodedToken);

            // Get user id from token
            const userId =
                decodedToken.userId ||
                decodedToken.id ||
                decodedToken.employeeId;

            const response = await axios.post(

                `${API_BASE_URL}/employee/course-feedback/submit/${userId}`,

                {
                    courseId: course.id,
                    rating: parseFloat(rating),
                    review: review
                },

                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (response.data === "You have already rated this course") {
                setFeedbackError("You have already rated this course");
                alert("You have already rated this course");
                return;
            }

            // Refresh latest reviews instantly
            await fetchReviews();

            // Close feedback popup immediately and reset form state
            setShowRatingPopup(false);
            setRating(0);
            setReview('');
            setFeedbackError('');

            // Start celebration effect
            setShowCelebration(true);

            // Show premium success card
            setShowSuccessCard(true);

            // Hide celebration after 4 sec
            setTimeout(() => {

                // Start fade-out animation
                setFadeOut(true);

            }, 2500);


            // Remove completely after fade animation
            setTimeout(() => {

                setShowCelebration(false);

                setShowSuccessCard(false);

                setFadeOut(false);

            }, 4000);

        } catch (error) {

            console.error(error);

            let errMsg = "Failed to submit feedback";
            if (error.response?.data) {
                const data = error.response.data;
                if (typeof data === 'object') {
                    const fieldErrors = data.errors && typeof data.errors === 'object'
                        ? Object.values(data.errors).filter(Boolean).join(', ')
                        : '';
                    errMsg = data.error || fieldErrors || data.message || "Something went wrong";
                } else if (typeof data === 'string') {
                    errMsg = data;
                }
            }

            setFeedbackError(errMsg);
            alert(errMsg);
        }
    };

    // Fetch all reviews of course
    const fetchReviews = async () => {

        // Stop execution if course is null
        // or course id is not available yet
        if (!course?.id) {

            return;
        }

        try {

            const response = await axios.get(

                `${API_BASE_URL}/employee/course-feedback/reviews/${course.id}`,

                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            // Store reviews in state
            setReviews(response.data);

        } catch (error) {

            console.error(
                "Failed to fetch reviews",
                error
            );
        }
    };

    const handleVideoEnded = async () => {
        const video = videoRef.current;
        if (!video) return;

        // If course is already 100% completed, nothing to do
        if (course?.progress === 100) return;

        // Strict Skip-Detection Validation:
        // Did the candidate legitimately watch through to the end?
        const hasGenuinelyWatchedToEnd = video.duration && (furthestWatchedTime.current >= video.duration - 2.0);
        
        // Did the candidate complete all preceding modules?
        const contents = course.contents || [];
        const precedingModulesDone = contents.length <= 1 || contents.slice(0, contents.length - 1).every(c => c.completed);

        if (!hasGenuinelyWatchedToEnd || !precedingModulesDone) {
            // Skipping directly to the end does NOT complete the course.
            // Progress remains CONSERVED at genuine watched progress.
            // Do NOT mark final module completed.
            // Do NOT set progress to 100%.
            // Do NOT show rating popup.
            showWarningToast("Course completion requires watching all modules. Progress is conserved.");
            return;
        }

        // Complete final content automatically
        if (contents.length > 0) {
            const lastItem = contents[contents.length - 1];
            if (!lastItem.completed) {
                await markContentCompleted(lastItem.id);
            }
        }

        // Update overall course progress to 100%
        await updateProgress(100, video.duration);

        try {
            // Decode JWT token safely
            let decodedToken;
            try {
                decodedToken = jwtDecode(token);
            } catch (e) {
                const base64Url = token.split('.')[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                decodedToken = JSON.parse(window.atob(base64));
            }

            // Extract logged-in employee id
            const userId = decodedToken.userId || decodedToken.id || decodedToken.employeeId;

            // API call: check whether employee already submitted rating
            const response = await axios.get(
                `${API_BASE_URL}/employee/course-feedback/has-rated/${course.id}/${userId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const alreadyRated = response.data;

            // Open popup only if employee did not rate earlier
            if (!alreadyRated) {
                setShowRatingPopup(true);
            }

        } catch (error) {
            console.error("Failed to check rating status", error);
        }
    };

    const location = useLocation();
    const backPath = location.state?.from || '/employee';

    if (loading) return <div style={{ color: 'white', padding: '20px' }}>Loading course...</div>;
    if (!course) return <div style={{ color: 'white', padding: '20px' }}>Course not found.</div>;

    return (
        <div className="course-player-container" onClick={() => setShowProgressPopup(false)}>
            {/* Header */}
            <header className="cp-header">
                <div className="cp-header-left" style={{ display: 'flex', alignItems: 'center', margin: 0, gap: '12px' }}>
                    <div
                        onClick={() => navigate(backPath)}
                        style={{
                            position: 'static',
                            transform: 'none',
                            flexShrink: 0,
                            color: '#1F2937',
                            cursor: 'pointer',
                            padding: '8px',
                            borderRadius: '50%',
                            transition: 'background 0.2s',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.05)'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        title="Go Back"
                    >
                        <svg fill="currentColor" viewBox="0 0 24 24" width="24" height="24">
                            <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
                        </svg>
                    </div>
                    <h1 className="cp-course-title" style={{ margin: '0 0 0 12px', fontSize: '20px', lineHeight: '24px' }}>{course.title}</h1>
                </div>
                <div className="cp-header-right">
                    <div style={{ position: 'relative' }}>
                        <button
                            className={`cp-progress-btn ${course.progress === 100 ? 'completed' : ''}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowProgressPopup(!showProgressPopup);
                            }}
                        >
                            <span>{course.progress === 100 ? 'Completed' : 'Progress'}</span>
                        </button>

                        {/* Progress Popup */}
                        {showProgressPopup && (
                            <div className="cp-progress-popup" onClick={(e) => e.stopPropagation()}>
                                <div className="cp-popup-arrow"></div>
                                <div className="cp-popup-content">
                                    <span className="cp-popup-percent">{course.progress || 0}%</span>
                                    <span className="cp-popup-label">Course Completed</span>
                                    <div className="cp-popup-bar-container">
                                        <div
                                            className="cp-popup-bar-fill"
                                            style={{ width: `${course.progress || 0}%` }}
                                        ></div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="cp-profile-container">
                        <div
                            className="cp-profile-circle"
                            onClick={toggleProfileMenu}
                        >
                            P
                        </div>
                        {isProfileMenuOpen && (
                            <div className="cp-profile-dropdown" onClick={(e) => e.stopPropagation()}>
                                <div
                                    className="cp-dropdown-item"
                                    onClick={() => {
                                        navigate('/employee/profile');
                                        setIsProfileMenuOpen(false);
                                    }}
                                >
                                    <svg className="cp-dropdown-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                        <circle cx="12" cy="7" r="4"></circle>
                                    </svg>
                                    <span>My Profile</span>
                                </div>
                                <div
                                    className="cp-dropdown-item"
                                    onClick={() => {
                                        handleLogout();
                                        setIsProfileMenuOpen(false);
                                    }}
                                >
                                    <svg className="cp-dropdown-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                                        <polyline points="16 17 21 12 16 7"></polyline>
                                        <line x1="21" y1="12" x2="9" y2="12"></line>
                                    </svg>
                                    <span>Logout</span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="cp-main-grid">
                {/* Left Column - Video and Content */}
                <div className="cp-left-col">
                    {/* Video Container - Fixed at top */}
                    <div className="cp-video-container">
                        {skipWarning.show && (
                            <div className="cp-skip-warning-toast">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="cp-warning-icon">
                                    <circle cx="12" cy="12" r="10"></circle>
                                    <line x1="12" y1="8" x2="12" y2="12"></line>
                                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                                </svg>
                                <span>{skipWarning.message}</span>
                            </div>
                        )}
                        {course.videoUrl ? (
                            <video
                                ref={videoRef}
                                src={getMediaUrl(course.videoUrl)}
                                controls
                                controlsList="nodownload"
                                onContextMenu={(e) => e.preventDefault()}
                                autoPlay
                                onSeeking={handleSeeking}
                                onSeeked={handleSeeked}
                                onTimeUpdate={handleTimeUpdate}
                                onEnded={handleVideoEnded}
                                onLoadedMetadata={handleLoadedMetadata}
                                className="cp-video-player"
                                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                            >
                                Your browser does not support the video tag.
                            </video>
                        ) : (
                            <div className="cp-placeholder-video">
                                <h2 style={{ marginTop: '16px' }}>No video available</h2>
                            </div>
                        )}
                    </div>

                    {/* Scrollable Content Section */}
                    <div className="cp-content-section">
                        <div className="cp-content-scrollable">
                            {/* Tabs */}
                            <div className="cp-tabs-bar">
                                {['Overview', 'Q&A', 'NOTES', 'watchlist', 'reviews'].map(tab => (
                                    <button
                                        key={tab}
                                        className={`cp-tab ${activeTab === tab.toLowerCase() ? 'active' : ''}`}
                                        onClick={() => setActiveTab(tab.toLowerCase())}
                                    >
                                        {tab}
                                    </button>
                                ))}
                            </div>

                            {/* Tab Content */}
                            <div className="cp-tab-content">
                                {activeTab === 'overview' && (
                                    <div className="overview-content">
                                        <h3 style={{ fontSize: '16px', marginBottom: '8px', color: '#1F2937' }}>Description</h3>
                                        <p style={{ color: '#4B5563', lineHeight: '1.5', marginBottom: '16px' }}>
                                            {course.description || "No description available."}
                                        </p>
                                    </div>
                                )}
                                {/* Q&A */}

                                {activeTab === 'q&a' && (

                                    <div style={{ padding: '20px' }}>

                                        <p>Q&A section coming soon.</p>

                                    </div>
                                )}



                                {/* Notes */}

                                {activeTab === 'notes' && (

                                    <div style={{ padding: '20px' }}>

                                        <p>Notes section coming soon.</p>

                                    </div>
                                )}



                                {/* Watchlist */}

                                {activeTab === 'watchlist' && (

                                    <div style={{ padding: '20px' }}>

                                        <p>Watchlist section coming soon.</p>

                                    </div>
                                )}



                                {/* Reviews */}

                                {activeTab === 'reviews' && (

                                    <div className="reviews-container">

                                        <h3
                                            style={{
                                                marginBottom: '24px',
                                                fontSize: '22px',
                                                fontWeight: '700'
                                            }}
                                        >
                                            Student Feedback
                                        </h3>

                                        {reviews.length > 0 ? (

                                            reviews.map((review, index) => {

                                                /// Generate initials from username
                                                const initials = review.username
                                                    ? review.username
                                                        .split('.')
                                                        .map(name => name.charAt(0).toUpperCase())
                                                        .join('')
                                                    : '';

                                                return (

                                                    <div
                                                        key={index}
                                                        style={{
                                                            display: 'flex',

                                                            gap: '20px',

                                                            marginBottom: '32px',

                                                            paddingBottom: '24px',

                                                            borderBottom: '1px solid #E5E7EB',

                                                            // Better layout alignment
                                                            alignItems: 'flex-start',

                                                            // Prevent too much stretching
                                                            maxWidth: '900px'
                                                        }}
                                                    >

                                                        {/* Profile Circle */}

                                                        <div
                                                            style={{
                                                                width: '56px',
                                                                height: '56px',
                                                                borderRadius: '50%',
                                                                background: '#111827',
                                                                color: '#fff',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                fontWeight: '700',
                                                                fontSize: '18px',
                                                                flexShrink: 0
                                                            }}
                                                        >
                                                            {initials}
                                                        </div>

                                                        {/* Review Content */}

                                                        <div
                                                            style={{
                                                                flex: 1
                                                            }}
                                                        >

                                                            {/* Username */}

                                                            <h4
                                                                style={{
                                                                    marginBottom: '8px',
                                                                    fontSize: '18px',
                                                                    fontWeight: '700',
                                                                    color: '#111827'
                                                                }}
                                                            >
                                                                {review.username}
                                                            </h4>

                                                            {/* Rating + Date */}

                                                            <div
                                                                style={{
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '12px',
                                                                    marginBottom: '12px'
                                                                }}
                                                            >

                                                                {/* Stars */}

                                                                <div
                                                                    style={{
                                                                        color: '#F59E0B',
                                                                        fontSize: '18px'
                                                                    }}
                                                                >
                                                                    {"★".repeat(Math.max(0, Math.min(5, Math.floor(review.rating || 0))))}
                                                                    {"☆".repeat(
                                                                        5 - Math.max(0, Math.min(5, Math.floor(review.rating || 0)))
                                                                    )}
                                                                </div>

                                                                {/* Date */}

                                                                <span
                                                                    style={{
                                                                        color: '#6B7280',
                                                                        fontSize: '14px'
                                                                    }}
                                                                >
                                                                    {
                                                                        new Date(
                                                                            review.createdDate
                                                                        ).toLocaleDateString()
                                                                    }
                                                                </span>
                                                            </div>

                                                            {/* Review */}

                                                            <p
                                                                style={{
                                                                    color: '#374151',

                                                                    lineHeight: '1.8',

                                                                    fontSize: '18px',

                                                                    marginTop: '8px',

                                                                    // Prevent overflow
                                                                    wordBreak: 'break-word',

                                                                    overflowWrap: 'break-word',

                                                                    whiteSpace: 'normal',

                                                                    // Better readability
                                                                    maxWidth: '750px'
                                                                }}
                                                            >
                                                                {
                                                                    review.review ||
                                                                    "No review comment"
                                                                }
                                                            </p>
                                                        </div>
                                                    </div>
                                                );
                                            })

                                        ) : (

                                            <p>No reviews available</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column: Sidebar */}
                <aside className="cp-sidebar">
                    <div className="cp-sidebar-header">Course Content</div>
                    <div className="cp-sidebar-content">
                        {course.contents && course.contents.length > 0 ? (
                            <div className="cp-lesson-list">
                                {course.contents.map((item, index) => {
                                    const isCompleted = !!item.completed;

                                    return (
                                        <div
                                            key={item.id || index}
                                            className={`cp-lesson-item ${isCompleted ? 'completed' : ''}`}
                                            onClick={() => seekContent(item)}
                                            style={{
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                padding: '12px 16px',
                                                borderBottom: '1px solid rgba(255,255,255,0.05)',
                                                transition: 'all 0.2s ease'
                                            }}
                                            title={item.title}
                                        >
                                            <div className="cp-checkbox" style={{ marginRight: '12px', flexShrink: 0 }}>
                                                {isCompleted && (
                                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={{ width: '12px', height: '12px', color: 'white' }}>
                                                        <polyline points="20 6 9 17 4 12"></polyline>
                                                    </svg>
                                                )}
                                            </div>
                                            <div className="cp-lesson-info" style={{ flex: 1 }}>
                                                <div className="cp-lesson-title">
                                                    <span>{item.title}</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div style={{ padding: '20px', color: '#94a3b8', textAlign: 'center' }}>
                                <p>No course contents available.</p>
                            </div>
                        )}
                    </div>
                </aside>
            </main>
            {/* Rating Popup */}

            {
                showRatingPopup && (

                    <>

                        <div
                            style={{
                                position: 'fixed',
                                top: 0,
                                left: 0,
                                width: '100%',
                                height: '100%',
                                background: 'rgba(0,0,0,0.5)',
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'center',
                                zIndex: 9999
                            }}
                        >

                            <div
                                style={{
                                    background: 'white',
                                    padding: '30px',
                                    borderRadius: '12px',
                                    width: '400px',
                                    maxWidth: '90%'
                                }}
                            >

                                <h2
                                    style={{
                                        marginBottom: '10px',
                                        color: '#111827'
                                    }}
                                >
                                    🎉 Course Completed!
                                </h2>

                                <p
                                    style={{
                                        color: '#6B7280',
                                        marginBottom: '20px'
                                    }}
                                >
                                    Please rate this course
                                </p>

                                {/* Rating */}

                                <label
                                    style={{
                                        fontWeight: '600',
                                        display: 'block',
                                        marginBottom: '8px'
                                    }}
                                >
                                    Rating *
                                </label>

                                <div
                                    style={{
                                        display: 'flex',
                                        gap: '8px',
                                        alignItems: 'center',
                                        marginTop: '12px'
                                    }}
                                >

                                    {
                                        [1, 2, 3, 4, 5].map((star) => (

                                            <div
                                                key={star}
                                                style={{
                                                    position: 'relative',
                                                    fontSize: '38px',
                                                    cursor: 'pointer',
                                                    color: '#D1D5DB'
                                                }}
                                            >

                                                {/* Left Half Star */}

                                                <span
                                                    onClick={() => {
                                                        setFeedbackError('');
                                                        setRating(star - 0.5);
                                                    }}
                                                    style={{
                                                        position: 'absolute',
                                                        width: '50%',
                                                        overflow: 'hidden',
                                                        left: 0,
                                                        top: 0,
                                                        color:
                                                            rating >= star - 0.5
                                                                ? '#F59E0B'
                                                                : '#D1D5DB'
                                                    }}
                                                >
                                                    ★
                                                </span>

                                                {/* Full Star */}

                                                <span
                                                    onClick={() => {
                                                        setFeedbackError('');
                                                        setRating(star);
                                                    }}
                                                    style={{
                                                        color:
                                                            rating >= star
                                                                ? '#F59E0B'
                                                                : '#D1D5DB'
                                                    }}
                                                >
                                                    ★
                                                </span>
                                            </div>
                                        ))
                                    }

                                    {/* Display selected value */}

                                    <span
                                        style={{
                                            marginLeft: '12px',
                                            fontSize: '18px',
                                            fontWeight: '600',
                                            color: '#111827'
                                        }}
                                    >
                                        {rating || 0}
                                    </span>
                                </div>

                                {/* Review */}

                                <label
                                    style={{
                                        fontWeight: '600',
                                        display: 'block',
                                        marginBottom: '8px'
                                    }}
                                >
                                    Review (Optional)
                                </label>

                                <textarea
                                    value={review}
                                    onChange={(e) =>
                                        setReview(e.target.value)
                                    }
                                    rows="4"
                                    placeholder="Write your review..."
                                    style={{
                                        width: '100%',
                                        padding: '12px',
                                        borderRadius: '8px',
                                        border: '1px solid #D1D5DB',
                                        marginBottom: '20px',
                                        resize: 'vertical'
                                    }}
                                />

                                {/* Error message */}
                                {feedbackError && (
                                    <div
                                        style={{
                                            padding: '10px 14px',
                                            borderRadius: '8px',
                                            background: '#FEE2E2',
                                            border: '1px solid #FCA5A5',
                                            color: '#B91C1C',
                                            fontSize: '14px',
                                            fontWeight: '500',
                                            marginBottom: '16px'
                                        }}
                                    >
                                        {feedbackError}
                                    </div>
                                )}

                                {/* Buttons */}

                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'flex-end',
                                        gap: '10px'
                                    }}
                                >

                                    <button
                                        onClick={() => {
                                            setFeedbackError('');
                                            setRating(0);
                                            setReview('');
                                            setShowRatingPopup(false);
                                        }}
                                        style={{
                                            padding: '10px 16px',
                                            borderRadius: '8px',
                                            border: '1px solid #D1D5DB',
                                            background: 'white',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        Skip
                                    </button>

                                    <button
                                        onClick={handleSubmitFeedback}
                                        style={{
                                            padding: '10px 16px',
                                            borderRadius: '8px',
                                            border: 'none',
                                            background: '#6366F1',
                                            color: 'white',
                                            cursor: 'pointer',
                                            fontWeight: '600'
                                        }}
                                    >
                                        Submit
                                    </button>

                                </div>

                            </div>

                        </div>
                    </>
                )
            }

            {/* Premium Success Celebration */}

            {
                showSuccessCard && (

                    <>

                        {/* Confetti */}

                        <Confetti

                            width={window.innerWidth}

                            height={window.innerHeight}

                            numberOfPieces={350}

                            recycle={false}

                            gravity={0.25}
                        />

                        {/* Success Card */}

                        <div
                            style={{
                                position: 'fixed',
                                top: '50%',
                                left: '50%',
                                opacity: fadeOut ? 0 : 1,

                                transform: fadeOut
                                    ? 'translate(-50%, -50%) scale(0.92)'
                                    : 'translate(-50%, -50%) scale(1)',

                                transition:
                                    'opacity 1.5s ease, transform 1.5s ease',

                                background: 'white',
                                padding: '40px',
                                borderRadius: '20px',
                                boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
                                zIndex: 10000,
                                textAlign: 'center',
                                minWidth: '350px'
                            }}
                        >

                            {/* Celebration Emoji */}

                            <div
                                style={{
                                    fontSize: '70px',
                                    marginBottom: '20px'
                                }}
                            >
                                🎉
                            </div>

                            {/* Success Title */}

                            <h2
                                style={{
                                    color: '#111827',
                                    marginBottom: '12px',
                                    fontSize: '28px'
                                }}
                            >
                                Feedback Submitted!
                            </h2>

                            {/* Subtitle */}

                            <p
                                style={{
                                    color: '#6B7280',
                                    fontSize: '16px',
                                    lineHeight: '1.6'
                                }}
                            >
                                Course feedback submitted successfully.
                                <br />
                                Thank you for sharing your experience.
                            </p>
                        </div>
                    </>
                )
            }
        </div>
    );
};

export default CoursePlayer;
