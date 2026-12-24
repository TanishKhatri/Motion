import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  await import('@oddbird/popover-polyfill')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
