import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import '../themes/theme-dark-gothic.css';
import { applyInitialTheme } from './utils/themeManager';

applyInitialTheme();

if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((reg) => {
      if (reg.active?.scriptURL.includes('dev-sw') || reg.installing?.scriptURL.includes('dev-sw')) {
        reg.unregister().catch(() => {});
      }
    });
  }).catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);
