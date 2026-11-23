import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { isInstalled, persistIfInstalled, startServiceWorker } from './app/appUpdate.ts';
import { OLD_BROWSER } from './app/browserCheck.ts';
import './index.css';

// the check in index.html found this browser too old and says so to the parent
if (!document.documentElement.hasAttribute(OLD_BROWSER)) {
  startServiceWorker();
  void persistIfInstalled(isInstalled());

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
