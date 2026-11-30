import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'
import { AppShell, Layout } from './App.jsx'

// Server entry used only by the prerender script (scripts/prerender.mjs).
// Renders one route to an HTML string with the catalog preloaded, so the
// client can hydrate with identical data (window.__CATALOG__).
export function render(url, catalogData) {
  return renderToString(
    <AppShell
      catalogData={catalogData}
      router={
        <StaticRouter location={url}>
          <Layout />
        </StaticRouter>
      }
    />,
  )
}
