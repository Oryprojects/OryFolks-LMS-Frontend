import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from './assets/logo.png';
import API_BASE_URL from './apiConfig';
import { jwtDecode } from 'jwt-decode';
import { useMsal } from "@azure/msal-react";
import { loginRequest } from "./msalConfig";
import './LoginPage.css';

const LoginPage = () => {
    const [errors, setErrors] = useState({});
    const navigate = useNavigate();
    const [isMicrosoftLoading, setIsMicrosoftLoading] = useState(false);
    const { instance, accounts, inProgress } = useMsal();

    React.useEffect(() => {
        if (sessionStorage.getItem('isMsLogin') !== 'true') {
            sessionStorage.clear();
            Object.keys(localStorage).forEach(key => {
                if (key.includes('msal') || key.includes('login.windows')) {
                    localStorage.removeItem(key);
                }
            });
        }

        const processMicrosoftLogin = async () => {
            if (inProgress === "none" && accounts.length > 0 && sessionStorage.getItem('isMsLogin') === 'true') {
                try {
                    setIsMicrosoftLoading(true);
                    const response = await instance.acquireTokenSilent({
                        ...loginRequest,
                        account: instance.getActiveAccount() || accounts[0]
                    });

                    const idToken = response.idToken;

                    const apiResponse = await fetch(`${API_BASE_URL}/auth/microsoft-login`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ idToken })
                    });

                    if (!apiResponse.ok) {
                        const errorData = await apiResponse.json();
                        throw new Error(errorData.error || 'Microsoft login failed');
                    }

                    const data = await apiResponse.json();
                    const token = data.token;
                    localStorage.setItem('token', token);

                    let payload;
                    try {
                        payload = jwtDecode(token);
                    } catch (err) {
                        const base64Url = token.split('.')[1];
                        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                        payload = JSON.parse(window.atob(base64));
                    }
                    const rawRole = payload.role || payload.roles || '';
                    const role = (typeof rawRole === 'string' ? rawRole : (Array.isArray(rawRole) ? rawRole[0] : '')).replace('ROLE_', '').toUpperCase();

                    switch (role) {
                        case 'ADMIN': navigate('/admin'); break;
                        case 'MANAGER': navigate('/manager'); break;
                        default: navigate('/employee');
                    }
                } catch (error) {
                    console.error("Microsoft login catch block:", error);
                    setErrors({ submit: 'Microsoft Login failed: ' + error.message });
                } finally {
                    setIsMicrosoftLoading(false);
                    sessionStorage.removeItem('isMsLogin');
                }
            }
        };

        processMicrosoftLogin();
    }, [inProgress, accounts, instance, navigate]);

    const handleMicrosoftLogin = () => {
        sessionStorage.setItem('isMsLogin', 'true');
        instance.loginRedirect(loginRequest);
    };

    return (
        <div className="login-container">
            {/* Left Panel */}
            <div className="login-left-panel">
                <div className="logo-container">
                    <img src={logo} alt="OryFolks Logo" className="logo" />
                </div>
                <div className="lms-text-container">
                    <h1 className="lms-main-heading">
                        <span>LMS -</span>
                        <span>Learning Management System</span>
                    </h1>
                    <div className="lms-underline"></div>
                </div>
            </div>

            {/* Right Panel */}
            <div className="login-right-panel">
                <div className="form-wrapper">
                    <h1 className="form-title">Account Login</h1>
                    <p className="form-subtitle">
                        Sign in with your Microsoft account to access the Learning Management System.
                    </p>

                    {errors.submit && (
                        <div
                            className="error-message"
                            style={{
                                marginBottom: '20px',
                                color: '#ff4d4f',
                                padding: '12px 16px',
                                backgroundColor: '#fff2f0',
                                borderRadius: '6px',
                                border: '1px solid #ffccc7',
                                fontSize: '14px'
                            }}
                        >
                            {errors.submit}
                        </div>
                    )}

                    <button
                        type="button"
                        id="ms-login-btn"
                        onClick={handleMicrosoftLogin}
                        disabled={isMicrosoftLoading}
                        className="ms-login-btn"
                        style={{
                            width: '100%',
                            padding: '13px 20px',
                            background: isMicrosoftLoading ? '#555' : '#2F2F2F',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: isMicrosoftLoading ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '12px',
                            fontSize: '15px',
                            fontWeight: '600',
                            letterSpacing: '0.3px',
                            transition: 'background 0.2s ease',
                            opacity: isMicrosoftLoading ? 0.7 : 1
                        }}
                    >
                        {/* Microsoft icon SVG */}
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 21 21">
                            <rect x="1" y="1" width="9" height="9" fill="#f25022"/>
                            <rect x="11" y="1" width="9" height="9" fill="#7fba00"/>
                            <rect x="1" y="11" width="9" height="9" fill="#00a4ef"/>
                            <rect x="11" y="11" width="9" height="9" fill="#ffb900"/>
                        </svg>
                        {isMicrosoftLoading ? 'Signing in...' : 'Sign in with Microsoft'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LoginPage;
