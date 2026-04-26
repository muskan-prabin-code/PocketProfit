import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'

// Register service worker — auto updates when new version deployed
const updateSW = registerSW({
  onNeedRefresh() {
    // New version available — auto update silently
    updateSW(true)
  },
  onOfflineReady() {
    console.log('PocketProfit is ready to work offline!')
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)