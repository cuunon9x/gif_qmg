import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

const rootEl = document.getElementById('root')
// Catalog preloaded by prerendered pages (window.__CATALOG__); undefined on
// SPA-only routes, where the app fetches the catalog as before.
const catalogData =
  typeof window !== 'undefined' ? window.__CATALOG__ : undefined

const app = (
  <StrictMode>
    <App catalogData={catalogData} />
  </StrictMode>
)

if (rootEl.hasChildNodes()) {
  hydrateRoot(rootEl, app)
} else {
  createRoot(rootEl).render(app)
}
