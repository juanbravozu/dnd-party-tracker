import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { subscribeSession, subscribeCharacters, subscribeMembers } from '../lib/db'
import type { Session, Character, Member } from '../types'

interface PartyContextValue {
  partyId: string
  session: Session | null
  characters: Character[]
  members: Member[]
}

const PartyContext = createContext<PartyContextValue>({
  partyId: '', session: null, characters: [], members: [],
})

export function PartyProvider({ partyId, children }: { partyId: string; children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [characters, setCharacters] = useState<Character[]>([])
  const [members, setMembers] = useState<Member[]>([])

  useEffect(() => {
    const unsubs = [
      subscribeSession(partyId, setSession),
      subscribeCharacters(partyId, setCharacters),
      subscribeMembers(partyId, setMembers),
    ]
    return () => unsubs.forEach(u => u())
  }, [partyId])

  return (
    <PartyContext.Provider value={{ partyId, session, characters, members }}>
      {children}
    </PartyContext.Provider>
  )
}

export function useParty() {
  return useContext(PartyContext)
}
