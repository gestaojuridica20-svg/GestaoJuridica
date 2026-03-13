import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

console.log('Main.tsx: Root rendering starting...');

const renderApp = () => {
  try {
    const rootElement = document.getElementById('root');
    if (!rootElement) {
      console.error('Main.tsx: Root element not found!');
      return;
    }
    
    createRoot(rootElement).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    (window as any).appLoaded = true;
    console.log('Main.tsx: Root rendering complete.');
  } catch (error: any) {
    console.error('Main.tsx: Critical error during rendering:', error);
    // Attempt to show error on screen
    const root = document.getElementById('root');
    if (root) {
      root.innerHTML = `<div style="padding: 20px; color: red;">Error: ${error.message}</div>`;
    }
  }
};

// Delay slightly to ensure all scripts are ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderApp);
} else {
  renderApp();
}
