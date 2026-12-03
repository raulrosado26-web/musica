import { Route, Routes } from 'react-router-dom'
import { ToastProvider } from './components/Toasts'
import { ThemeProvider } from './features/theme/ThemeProvider'
import LapPage from './routes/LapPage'
import RemotePage from './routes/RemotePage'
import NotFound from './routes/NotFound'

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <Routes>
          {/* Lap: QR, reproductor y cola */}
          <Route path="/" element={<LapPage />} />
          {/* Cel: control remoto */}
          <Route path="/r/:code" element={<RemotePage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </ToastProvider>
    </ThemeProvider>
  )
}
