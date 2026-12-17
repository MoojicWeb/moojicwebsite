import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';

if (document.documentElement.dataset.prerenderedSeo === 'true') {
  // createRoot mounts fresh route metadata instead of hydrating the prerendered head.
  document.head.querySelectorAll(
    'title, meta[name="description"], link[rel="canonical"], meta[name="robots"], meta[property^="og:"], meta[name^="twitter:"]',
  ).forEach((tag) => tag.remove());
  delete document.documentElement.dataset.prerenderedSeo;
  delete document.documentElement.dataset.sanitySeoReadyPath;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
