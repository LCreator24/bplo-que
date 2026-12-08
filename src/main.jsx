import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// No StrictMode: the app registers document-level listeners and timers once.
createRoot(document.getElementById('root')).render(<App />)
