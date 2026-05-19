import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import {
  onAuthStateChanged, User,
  signInAnonymously,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  linkWithCredential,
  linkWithPopup,
  EmailAuthProvider,
  signOut as firebaseSignOut,
  AuthErrorCodes,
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
        // Start with an anonymous session so the app is usable before sign-in
        await signInAnonymously(auth)
      }
    })
    return unsub
  }, [])

  // ── Email sign-up — upgrades anonymous session if one exists ─────────────
  async function signUpEmail(email: string, password: string) {
    const credential = EmailAuthProvider.credential(email, password)
    if (auth.currentUser?.isAnonymous) {
      try {
        const result = await linkWithCredential(auth.currentUser, credential)
        setUser(result.user)
        return
      } catch (err: any) {
        // If the email is already in use by another account, fall through to
        // a normal sign-in so they don't lose their existing account
        if (err.code !== AuthErrorCodes.EMAIL_EXISTS &&
            err.code !== 'auth/credential-already-in-use') throw err
      }
    }
    const result = await createUserWithEmailAndPassword(auth, email, password)
    setUser(result.user)
  }

  // ── Email sign-in ────────────────────────────────────────────────────────
  async function signInEmail(email: string, password: string) {
    const result = await signInWithEmailAndPassword(auth, email, password)
    setUser(result.user)
  }

  // ── Google sign-in — upgrades anonymous session if one exists ────────────
  async function signInGoogle() {
    if (auth.currentUser?.isAnonymous) {
      try {
        const result = await linkWithPopup(auth.currentUser, googleProvider)
        setUser(result.user)
        return
      } catch (err: any) {
        // Credential already used by another account — sign in normally
        if (err.code !== 'auth/credential-already-in-use' &&
            err.code !== 'auth/email-already-in-use') throw err
      }
    }
    const result = await signInWithPopup(auth, googleProvider)
    setUser(result.user)
  }

  // ── Sign out — returns to anonymous session ──────────────────────────────
  async function signOut() {
    await firebaseSignOut(auth)
    // onAuthStateChanged will fire with null and re-create an anonymous session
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
