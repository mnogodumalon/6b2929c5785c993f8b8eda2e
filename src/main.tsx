import { StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { prepare, release, setShellPath, type ShellRoute } from './lib/host'

/**
 * The one start of the dashboard: render it into `node`.
 *
 * Standalone (`/objects/<appgroup>/`) the page's own `#root` is that node and
 * the call below makes it — the behaviour the base template's entry had.
 * Embedded, `<la-klar-dashboard>` loads this bundle and calls
 * `window.__klarDashboard.mount(shadowRoot, route?)`; what differs there lives in
 * `lib/host.ts`. The shell's router owns the address there and stamps
 * every change through `setPath()`.
 * Same code on both ways, no second start.
 */
let mounted: Root | null = null

export function mount(node: Element | DocumentFragment, route?: ShellRoute): Root {
  const root = createRoot(prepare(node, route))
  mounted = root
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  return root
}

/** The shell took the dashboard's element out of the page: what it put outside its node goes with it. */
export function unmount(): void {
  mounted?.unmount()
  mounted = null
  release()
}

declare global {
  interface Window {
    __klarDashboard?: { mount: typeof mount; unmount: typeof unmount; setPath: typeof setShellPath }
  }
}

window.__klarDashboard = { mount, unmount, setPath: setShellPath }

const own = document.getElementById('root')
if (own) mount(own)
