import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { I18nProvider } from './lib/i18n';
import './styles.css';
import './cinematic.css';
import './i18n.css';
import './studio-upgrade.css';
import './editor-workspace.css';
import './video-fonts.css';
import './video-text-controls.css';

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><I18nProvider><App /></I18nProvider></React.StrictMode>);
