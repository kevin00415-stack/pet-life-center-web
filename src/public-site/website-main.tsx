import OwnerData from './OwnerData'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import W1Website from './W1Website'
import OwnerAds from './OwnerAds'

// Dedicated public entry: no App data store, native bridge, or service worker.
createRoot(document.getElementById('root')!).render(<StrictMode>{/^\/owner\/data\/?$/.test(window.location.pathname) ? <OwnerData /> : /^\/owner\/ads\/?$/.test(window.location.pathname) ? <OwnerAds /> : <W1Website />}</StrictMode>)

