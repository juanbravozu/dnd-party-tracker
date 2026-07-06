import { describe, it, expect } from 'vitest'
import { abilityModifier, formatModifier, blankCharacter } from '../types'

describe('abilityModifier', () => {
  it('returns 0 for a score of 10', () => {
    expect(abilityModifier(10)).toBe(0)
  })

  it('returns 5 for a score of 20', () => {
    expect(abilityModifier(20)).toBe(5)
  })

  it('returns -1 for a score of 8', () => {
    expect(abilityModifier(8)).toBe(-1)
  })

  it('returns -5 for a score of 1', () => {
    expect(abilityModifier(1)).toBe(-5)
  })

  it('returns 10 for a score of 30', () => {
    expect(abilityModifier(30)).toBe(10)
  })
})

describe('formatModifier', () => {
  it('formats 0 as "+0"', () => {
    expect(formatModifier(0)).toBe('+0')
  })

  it('formats 5 as "+5"', () => {
    expect(formatModifier(5)).toBe('+5')
  })

  it('formats -1 as "-1"', () => {
    expect(formatModifier(-1)).toBe('-1')
  })
})

describe('blankCharacter', () => {
  const character = blankCharacter('uid', 'partyId')

  it('sets userId and partyId', () => {
    expect(character.userId).toBe('uid')
    expect(character.partyId).toBe('partyId')
  })

  it('starts hp at 0/0/0', () => {
    expect(character.hp.current).toBe(0)
    expect(character.hp.max).toBe(0)
    expect(character.hp.temp).toBe(0)
  })

  it('starts with empty classes, spells, and attacks arrays', () => {
    expect(character.classes).toEqual([])
    expect(character.spells).toEqual([])
    expect(character.attacks).toEqual([])
  })

  it('sets all nine spell slot levels to max 0 / used 0', () => {
    const levels = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const
    for (const level of levels) {
      const slot = character.spellSlots[`level${level}`]
      expect(slot.max).toBe(0)
      expect(slot.used).toBe(0)
    }
  })

  it('sets all six ability scores to 10', () => {
    expect(character.abilityScores).toEqual({
      str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10,
    })
  })

  it('starts at level 1', () => {
    expect(character.level).toBe(1)
  })
})