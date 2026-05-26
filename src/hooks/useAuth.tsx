import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import {
  onAuthStateChanged, User,
  signInAnonymously,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import { auth, googleProvider } from '../lib/firebase'

interface AuthContextValue {
  user: User | null
  loading: boolean
  isAnonymous: boolean
  signUpEmail: (email: string, password: string) => Promise<void>
  signInEmail: (email: string, password: string) => Promise<void>
  signInGoogle: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null, loading: true, isAnonymous: true,
  signUpEmail: async () => {}, signInEmail: async () => {},
  signInGoogle: async () => {}, signOut: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async u => {
      if (u) {
        setUser(u)
        setLoading(false)
      } else {
        await signInAnonymously(auth)
      }
    })
    return unsub
  }, [])

  async function signUpEmail(email: string, password: string) {
    const result = await createUserWithEmailAndPassword(auth, email, password)
    setUser(result.user)
  }

  async function signInEmail(email: string, password: string) {
    const result = await signInWithEmailAndPassword(auth, email, password)
    setUser(result.user)
  }

  async function signInGoogle() {
    const result = await signInWithPopup(auth, googleProvider)

    console.log('Google sign-in result:', result)
    setUser(result.user)
  }

  async function signOut() {
    await firebaseSignOut(auth)
  }

  return (
    <AuthContext.Provider value={{
      user, loading,
      isAnonymous: user?.isAnonymous ?? true,
      signUpEmail, signInEmail, signInGoogle, signOut,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
