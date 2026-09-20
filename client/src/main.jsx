import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

import { Provider } from 'react-redux'
import store from './store/store.js'
import { BrowserRouter } from 'react-router-dom'
import axios from 'axios'

// The login token is an httpOnly cookie that the browser attaches itself.
// withCredentials lets it travel to the API; X-Requested-With is the CSRF guard header
// the server requires on every request that changes data.
axios.defaults.withCredentials = true
axios.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest'


createRoot(document.getElementById('root')).render(
  <BrowserRouter>
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>
  </BrowserRouter>
)