import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import "./i18n";

import reportWebVitals from './reportWebVitals';

function isElectron() {
    return window.electronEnv?.isElectron === true;
}

const rootElement = document.getElementById('root');
const root = ReactDOM.createRoot(rootElement);

if (!isElectron()) {
    root.render(<div style={{ width: '100vw', height: '100vh', background: 'white' }} />);
    root.render(
        <React.StrictMode>
            <App />
        </React.StrictMode>
    );
} else {
    root.render(
        <React.StrictMode>
            <App />
        </React.StrictMode>
    );
}
