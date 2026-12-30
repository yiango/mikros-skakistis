import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { normalizeLocalhostHostname } from './firebase';
import './index.css';

// Normalize 127.0.0.1 -> localhost before mounting for Firebase Auth redirect compatibility
if (!normalizeLocalhostHostname()) {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
