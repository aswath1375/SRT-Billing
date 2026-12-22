import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './lib/auth';
import { LangProvider } from './lib/lang';
import { ToastProvider } from './components/ui';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <LangProvider><ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider></LangProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
