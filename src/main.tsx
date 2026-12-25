import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { applyBrandingFromUrl } from './services/storage';

// Apply white-label query params (e.g. /?clinic=SmileCare+Dental&city=Hyderabad) before first paint
applyBrandingFromUrl();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
