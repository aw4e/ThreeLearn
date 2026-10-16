import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/pirata-one/400.css'
import '@fontsource/alegreya/400.css'
import '@fontsource/alegreya/400-italic.css'
import '@fontsource/alegreya/700.css'
import '@fontsource/alegreya-sc/700.css'
import './styles/index.css'
import App from './app/App.tsx'
import { Web3Provider } from './web3/Web3Provider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Web3Provider>
      <App />
    </Web3Provider>
  </StrictMode>,
)
