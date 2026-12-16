import React from 'react'
import ReactDOM from 'react-dom/client'
import { ClerkProvider } from '@clerk/react'
import { App } from './App'
import { localConsole } from './lib/consoleMode'
import './globals.css'
import './index.css'

const clerkPublishableKey = import.meta.env.PROD
  ? 'pk_live_Y2xlcmsubG9nLmxpc3RlbmluZ2tpdC5jb20k'
  : 'pk_test_dXAtc2hpbmVyLTgyMTEuY2xlcmsuYWNjb3VudHMuZGV2JA'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {localConsole ? <App /> : (
      <ClerkProvider publishableKey={clerkPublishableKey}>
        <App />
      </ClerkProvider>
    )}
  </React.StrictMode>
)
