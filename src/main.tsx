import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import BrowserApp from './BrowserApp'
import './styles.css'
import { preferencesStore } from './store/preferencesStore'
import { startAppearanceSync } from './theme/appearance'
import { safeBrowserStorage } from './store/safeStorage'

startAppearanceSync(preferencesStore, safeBrowserStorage)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserApp />
  </StrictMode>,
)
