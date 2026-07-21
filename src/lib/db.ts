import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  query, where, onSnapshot, addDoc, Unsubscribe,
} from 'firebase/firestore'
import { db } from './firebase'
import type { Party, Member, Character, Session, Encounter, InitiativeEntry, NoteEntry, DmTokenImage, CustomCondition, ConditionRule } from '../types'
import { normalizeActiveConditions } from './conditions'

// ─── Party ───────────────────────────────────────────────────────────────────

export async function createParty(data: Omit<Party, 'id'>): Promise<string> {
  const ref = await addDoc(collection(db, 'parties'), { ...data, createdAt: Date.now() })
  return ref.id
}

export async function getPartyByCode(code: string): Promise<Party | null> {
  const q = query(collection(db, 'parties'), where('code', '==', code.toUpperCase()))
  const snap = await getDocs(q)
  if (snap.empty) return null
  const d = snap.docs[0]
  return { id: d.id, ...d.data() } as Party
}

export async function getParty(partyId: string): Promise<Party | null> {
  const snap = await getDoc(doc(db, 'parties', partyId))
  if (!snap.exists()) return null
  return { id: snap.id, ...snap.data() } as Party
}

// ─── Members ─────────────────────────────────────────────────────────────────

export async function joinParty(partyId: string, member: Member): Promise<void> {
  await setDoc(doc(db, 'parties', partyId, 'members', member.userId), member)
}

export async function getMemberRecord(partyId: string, userId: string): Promise<Member | null> {
  const snap = await getDoc(doc(db, 'parties', partyId, 'members', userId))
  return snap.exists() ? snap.data() as Member : null
}

// Fetch all parties a user is a member of, with their member record and party info
export async function getPartiesForUser(userId: string): Promise<{
  party: Party; member: Member; characterName?: string
}[]> {
  // Firestore doesn't support cross-collection group queries on subcollections
  // without a collection group index, so we query a denormalized memberships collection
  const q = query(collection(db, 'memberships'), where('userId', '==', userId))
  const snap = await getDocs(q)
  if (snap.empty) return []

  const results = await Promise.all(
    snap.docs.map(async d => {
      const { partyId, role, displayName, joinedAt } = d.data()
      const party = await getParty(partyId)
      if (!party) return null

      // Fetch character name if player
      let characterName: string | undefined
      if (role === 'player') {
        const cq = query(
          collection(db, 'characters'),
          where('partyId', '==', partyId),
          where('userId', '==', userId)
        )
        const csnap = await getDocs(cq)
        if (!csnap.empty) characterName = csnap.docs[0].data().name || 'Unnamed'
      }

      return {
        party,
        member: { userId, role, displayName, joinedAt } as Member,
        characterName,
      }
    })
  )
  return results.filter(Boolean) as { party: Party; member: Member; characterName?: string }[]
}

// Write a denormalized membership record for cross-user queries
export async function writeMembership(partyId: string, member: Member): Promise<void> {
  await setDoc(
    doc(db, 'memberships', `${member.userId}_${partyId}`),
    { userId: member.userId, partyId, role: member.role, displayName: member.displayName, joinedAt: member.joinedAt }
  )
}

export function subscribeMembers(partyId: string, cb: (members: Member[]) => void): Unsubscribe {
  return onSnapshot(collection(db, 'parties', partyId, 'members'), snap => {
    cb(snap.docs.map(d => d.data() as Member))
  })
}

// ─── Characters ──────────────────────────────────────────────────────────────

export async function createCharacter(character: Omit<Character, 'id'>): Promise<string> {
  const ref = await addDoc(collection(db, 'characters'), { ...character, updatedAt: Date.now() })
  return ref.id
}

export async function updateCharacter(id: string, data: Partial<Character>): Promise<void> {
  await updateDoc(doc(db, 'characters', id), { ...data, updatedAt: Date.now() })
}

export async function deleteCharacter(id: string): Promise<void> {
  await deleteDoc(doc(db, 'characters', id))
}

export function subscribeCharacters(partyId: string, cb: (chars: Character[]) => void): Unsubscribe {
  const q = query(collection(db, 'characters'), where('partyId', '==', partyId))
  return onSnapshot(q, snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() }) as Character))
  })
}

export function subscribeMyCharacter(partyId: string, userId: string, cb: (char: Character | null) => void): Unsubscribe {
  const q = query(
    collection(db, 'characters'),
    where('partyId', '==', partyId),
    where('userId', '==', userId)
  )
  return onSnapshot(q, snap => {
    cb(snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() }) as Character)
  })
}

// All characters owned by a user, regardless of party (or unassigned) — the character library
export function subscribeMyCharacters(userId: string, cb: (chars: Character[]) => void): Unsubscribe {
  const q = query(collection(db, 'characters'), where('userId', '==', userId))
  return onSnapshot(q, snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() }) as Character))
  })
}

export function subscribeCharacter(characterId: string, cb: (char: Character | null) => void): Unsubscribe {
  return onSnapshot(doc(db, 'characters', characterId), snap => {
    cb(snap.exists() ? ({ id: snap.id, ...snap.data() }) as Character : null)
  })
}

// Assign (or move) a character into a party — a character belongs to at most one party at a time
export async function attachCharacterToParty(characterId: string, partyId: string): Promise<void> {
  await updateCharacter(characterId, { partyId })
}

// ─── Session ─────────────────────────────────────────────────────────────────

export async function getOrCreateSession(partyId: string): Promise<Session> {
  const ref = doc(db, 'sessions', partyId)
  const snap = await getDoc(ref)
  if (snap.exists()) return { id: snap.id, ...snap.data() } as Session
  const session: Omit<Session, 'id'> = {
    partyId, active: true, combatMode: false,
    currentTurn: 0, round: 1, initiative: [],
    dmMessage: '', dmMessageVisible: false,
    maps: [], activeMapId: '', strokes: [],
    ping: null, tokens: [],
    updatedAt: Date.now(),
  }
  await setDoc(ref, session)
  return { id: partyId, ...session }
}

export async function updateSession(partyId: string, data: Partial<Session>): Promise<void> {
  await updateDoc(doc(db, 'sessions', partyId), { ...data, updatedAt: Date.now() })
}

export function subscribeSession(partyId: string, cb: (session: Session | null) => void): Unsubscribe {
  return onSnapshot(doc(db, 'sessions', partyId), snap => {
    if (!snap.exists()) return cb(null)
    const session = { id: snap.id, ...snap.data() } as Session
    // Normalize legacy `conditions: string[]` entries to ActiveCondition[] at the read boundary.
    // Because InitiativeTracker.updateEntry spreads the (already-normalized) in-memory entry back
    // into Firestore on any patch — not just a conditions edit — old-shaped entries self-heal to
    // the new shape opportunistically as they're touched. This is intentional, not a bug.
    session.initiative = session.initiative.map(entry => ({
      ...entry,
      conditions: normalizeActiveConditions(entry.conditions),
    }))
    cb(session)
  })
}

// ─── Encounters ──────────────────────────────────────────────────────────────

export async function createEncounter(encounter: Omit<Encounter, 'id'>): Promise<string> {
  const ref = await addDoc(collection(db, 'encounters'), { ...encounter, createdAt: Date.now() })
  return ref.id
}

export async function updateEncounter(id: string, data: Partial<Encounter>): Promise<void> {
  await updateDoc(doc(db, 'encounters', id), data)
}

export async function deleteEncounter(id: string): Promise<void> {
  await deleteDoc(doc(db, 'encounters', id))
}

export function subscribeEncounters(partyId: string, cb: (encounters: Encounter[]) => void): Unsubscribe {
  const q = query(collection(db, 'encounters'), where('partyId', '==', partyId))
  return onSnapshot(q, snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() }) as Encounter))
  })
}

// ─── Custom Conditions ───────────────────────────────────────────────────────

export async function createCustomCondition(condition: Omit<CustomCondition, 'id'>): Promise<string> {
  const ref = await addDoc(collection(db, 'customConditions'), condition)
  return ref.id
}

export async function updateCustomCondition(id: string, data: Partial<CustomCondition>): Promise<void> {
  await updateDoc(doc(db, 'customConditions', id), data)
}

export async function deleteCustomCondition(id: string): Promise<void> {
  await deleteDoc(doc(db, 'customConditions', id))
}

export function subscribeCustomConditions(partyId: string, cb: (conditions: CustomCondition[]) => void): Unsubscribe {
  const q = query(collection(db, 'customConditions'), where('partyId', '==', partyId))
  return onSnapshot(q, snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() }) as CustomCondition))
  })
}

// ─── Condition Rules ─────────────────────────────────────────────────────────

export async function createConditionRule(rule: Omit<ConditionRule, 'id'>): Promise<string> {
  const ref = await addDoc(collection(db, 'conditionRules'), rule)
  return ref.id
}

export async function updateConditionRule(id: string, data: Partial<ConditionRule>): Promise<void> {
  await updateDoc(doc(db, 'conditionRules', id), data)
}

export async function deleteConditionRule(id: string): Promise<void> {
  await deleteDoc(doc(db, 'conditionRules', id))
}

export function subscribeConditionRules(partyId: string, cb: (rules: ConditionRule[]) => void): Unsubscribe {
  const q = query(collection(db, 'conditionRules'), where('partyId', '==', partyId))
  return onSnapshot(q, snap => {
    // Sorted client-side by createdAt (avoids requiring a composite Firestore index for
    // where + orderBy). Rule evaluation order affects cascades, so this must be deterministic;
    // the DM's up/down reorder controls work by swapping createdAt values between two rules.
    const rules = snap.docs.map(d => ({ id: d.id, ...d.data() }) as ConditionRule)
    cb(rules.sort((a, b) => a.createdAt - b.createdAt))
  })
}

// ─── Notes ───────────────────────────────────────────────────────────────────

export async function createNote(note: Omit<NoteEntry, 'id'>): Promise<string> {
  const ref = await addDoc(collection(db, 'notes'), note)
  return ref.id
}

export async function updateNote(id: string, data: Partial<NoteEntry>): Promise<void> {
  await updateDoc(doc(db, 'notes', id), { ...data, updatedAt: Date.now() })
}

export async function deleteNote(id: string): Promise<void> {
  await deleteDoc(doc(db, 'notes', id))
}

// ─── DM Token Image Pool ──────────────────────────────────────────────────────

export function subscribeDmTokenImages(partyId: string, cb: (images: DmTokenImage[]) => void): Unsubscribe {
  const q = query(collection(db, 'tokenImages'), where('partyId', '==', partyId))
  return onSnapshot(q, snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() }) as DmTokenImage))
  })
}

export async function addDmTokenImage(image: Omit<DmTokenImage, 'id'>): Promise<string> {
  const ref = await addDoc(collection(db, 'tokenImages'), image)
  return ref.id
}

export async function deleteDmTokenImage(id: string): Promise<void> {
  await deleteDoc(doc(db, 'tokenImages', id))
}

// ─── Notes ───────────────────────────────────────────────────────────────────

// Subscribe to all notes for a given owner (characterId or userId+partyId for DM)
export function subscribeNotes(
  ownerId: string,
  cb: (notes: NoteEntry[]) => void
): Unsubscribe {
  const q = query(collection(db, 'notes'), where('ownerId', '==', ownerId))
  return onSnapshot(q, snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() }) as NoteEntry))
  })
}
