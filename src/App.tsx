import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './hooks/useAuth'
import { ToastProvider } from './hooks/useToast'
import Landing from './views/Landing'
import JoinView from './views/JoinView'
import PlayerView from './views/PlayerView'
import DMView from './views/DMView'
import GeneralView from './views/GeneralView'
import MapView from './views/MapView'
import CharactersView from './views/CharactersView'
import CharacterView from './views/CharacterView'

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/characters" element={<CharactersView />} />
            <Route path="/character/:characterId" element={<CharacterView />} />
            <Route path="/party/:code/join" element={<JoinView />} />
            <Route path="/party/:code/player/:userId" element={<PlayerView />} />
            <Route path="/party/:code/player" element={<PlayerView />} />
            <Route path="/party/:code/dm" element={<DMView />} />
            <Route path="/party/:code/general" element={<GeneralView />} />
            <Route path="/party/:code/map" element={<MapView />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
