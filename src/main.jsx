import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

import ErrorBoundary from './ErrorBoundary';
import { MsalProvider } from '@azure/msal-react';
import { msalInstance } from './msalConfig';

import { EventType } from '@azure/msal-browser';

msalInstance.initialize().then(() => {
    const accounts = msalInstance.getAllAccounts();
    if (accounts.length > 0) {
        msalInstance.setActiveAccount(accounts[0]);
    }

    msalInstance.addEventCallback((event) => {
        if (event.eventType === EventType.LOGIN_SUCCESS && event.payload.account) {
            msalInstance.setActiveAccount(event.payload.account);
        }
    });

    ReactDOM.createRoot(document.getElementById('root')).render(
        <React.StrictMode>
            <ErrorBoundary>
                <MsalProvider instance={msalInstance}>
                    <App />
                </MsalProvider>
            </ErrorBoundary>
        </React.StrictMode>,
    );
});
