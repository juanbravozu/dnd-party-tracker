import type { ActiveCondition, Character, ConditionDefinition, ConditionRule, InitiativeEntry, Session } from '../../types'
import { abilityModifier, formatModifier, characterSystem } from '../../types'
import { applyConditionRules } from '../../lib/conditions'
import { updateSession } from '../../lib/db'
import ConditionSelector from './ConditionSelector'
import HpBar from '../shared/HpBar'

interface Props {
  characters: Character[]
  session: Session | null
  library: ConditionDefinition[]
  rules: ConditionRule[]
  partyId: string
  onViewSheet: (character: Character) => void
}

function genId() { return Math.random().toString(36).slice(2, 9) }

export default function PartyOverview({ characters, session, library, rules, partyId, onViewSheet }: Props) {
  if (characters.length === 0) {
    return (
      <div className="card-inner p-6 text-center">
        <p className="text-ash-600 text-sm">No characters in this party yet.</p>
        <p className="text-ash-600 text-xs mt-1">Players will appear here once they create their character sheets.</p>
      </div>
    )
  }

  // Conditions live on the session's initiative entries, keyed by characterId. A character
  // not yet added to combat has no entry — editing conditions from here creates one on the
  // fly (same shape InitiativeTracker.addPlayers would produce), so the DM never has to open
  // the Initiative tab just to track a condition.
  async function setConditions(character: Character, conditions: ActiveCondition[]) {
    const resolved = applyConditionRules(conditions, rules, library)
    const list = session?.initiative ?? []
    const existing = list.find(e => e.characterId === character.id)

    const nextList = existing
      ? list.map(e => e.characterId === character.id ? { ...e, conditions: resolved } : e)
      : [...list, {
          id: genId(),
          type: 'player' as const,
          characterId: character.id,
          name: character.name || 'Unnamed',
          hp: { current: character.hp.current, max: character.hp.max },
          ac: character.ac,
          initiative: 0,
          conditions: resolved,
          visible: true,
          deathSaves: { successes: 0, failures: 0 },
        } satisfies InitiativeEntry]

    await updateSession(partyId, { initiative: nextList })
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {characters.map(char => {
        const entry = session?.initiative.find(e => e.characterId === char.id)
        return (
          <CharacterCard
            key={char.id}
            character={char}
            conditions={entry?.conditions ?? []}
            library={library}
            onConditionsChange={conditions => setConditions(char, conditions)}
            onViewSheet={onViewSheet}
          />
        )
      })}
    </div>
  )
}

function CharacterCard({ character, conditions, library, onConditionsChange, onViewSheet }: {
  character: Character
  conditions: ActiveCondition[]
  library: ConditionDefinition[]
  onConditionsChange: (conditions: ActiveCondition[]) => void
  onViewSheet: (c: Character) => void
  key?: React.Key
}) {
  const { hp } = character
  const pct = hp.max > 0 ? (hp.current / hp.max) * 100 : 0
  const system = characterSystem(character)
  const cosmere = character.cosmere

  const wisScore = character.abilityScores.wis
  const wisMod = abilityModifier(wisScore)
  const perceptionProf = character.skillProficiencies.perception
  const perception = 10 + wisMod + (perceptionProf ? character.proficiencyBonus : 0)

  return (
    <div className={`card-inner p-3 transition-all ${hp.current === 0 ? 'border-crimson-600/50' : ''}`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div className="min-w-0">
          <p className="font-display text-sm text-ash-100 truncate">{character.name || 'Unnamed'}</p>
          <p className="text-ash-500 text-xs">
            {system === 'cosmere'
              ? `Level ${character.level} ${cosmere?.ancestry ?? ''} ${cosmere?.path ?? ''}`.trim()
              : `Level ${character.level} ${character.race} ${character.class}`}
          </p>
        </div>
        <button
          className="text-ash-600 hover:text-ash-300 text-xs transition-colors flex-shrink-0 ml-2 mt-0.5"
          onClick={() => onViewSheet(character)}
        >
          Sheet ↗
        </button>
      </div>

      {/* HP */}
      <div className="mb-2">
        <div className="flex justify-between items-center mb-1">
          <span className="text-ash-500 text-xs">HP</span>
          <div className="flex items-center gap-1">
            {hp.temp > 0 && <span className="text-arcane-400 font-mono text-xs">+{hp.temp} temp</span>}
            <span className={`font-mono text-sm font-medium ${
              pct > 60 ? 'text-jade-400' :
              pct > 30 ? 'text-ember-400' :
              pct > 0  ? 'text-crimson-400' :
                         'text-crimson-600 animate-pulse-slow'
            }`}>
              {hp.current}/{hp.max}
            </span>
          </div>
        </div>
        <HpBar current={hp.current} max={hp.max} temp={hp.temp} size="md" />
      </div>

      {/* Stats row */}
      {system === 'cosmere' ? (
        <div className="grid grid-cols-4 gap-1 text-center">
          <MiniStat label="Phys Def" value={character.ac} />
          <MiniStat label="Cog Def" value={cosmere?.cognitiveDefense ?? 0} />
          <MiniStat label="Spir Def" value={cosmere?.spiritualDefense ?? 0} />
          <MiniStat label="Deflect" value={cosmere?.deflect ?? 0} />
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-1 text-center">
          <MiniStat label="AC" value={character.ac} />
          <MiniStat label="Pass. Perc" value={perception} />
          <MiniStat label="Speed" value={`${character.speed}ft`} />
          <MiniStat label="Initiative" value={formatModifier(abilityModifier(character.abilityScores.dex) + character.initiative)} />
        </div>
      )}

      {/* Conditions — editable directly from the party view */}
      <div className="mt-2 pt-2 border-t border-obsidian-700">
        <ConditionSelector active={conditions} library={library} onChange={onConditionsChange} />
      </div>

      {hp.current === 0 && (
        <div className="mt-2 pt-2 border-t border-obsidian-700">
          <p className="text-crimson-400 text-xs font-display tracking-wider text-center animate-pulse-slow">UNCONSCIOUS</p>
          <div className="flex justify-center gap-4 mt-1">
            <div className="flex gap-1 items-center">
              <span className="text-ash-600 text-xs">S:</span>
              {[0,1,2].map(i => (
                <div key={i} className={`w-2.5 h-2.5 rounded-full border ${
                  i < character.deathSaves.successes ? 'bg-jade-500 border-jade-500' : 'border-ash-600'
                }`} />
              ))}
            </div>
            <div className="flex gap-1 items-center">
              <span className="text-ash-600 text-xs">F:</span>
              {[0,1,2].map(i => (
                <div key={i} className={`w-2.5 h-2.5 rounded-full border ${
                  i < character.deathSaves.failures ? 'bg-crimson-500 border-crimson-500' : 'border-ash-600'
                }`} />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Spell slots quick view */}
      {system === 'dnd5e' && character.spellcastingAbility && (
        <div className="mt-2 pt-2 border-t border-obsidian-700">
          <div className="flex gap-1.5 flex-wrap">
            {(['level1','level2','level3','level4','level5'] as const).map((lv, i) => {
              const slot = character.spellSlots[lv]
              if (slot.max === 0) return null
              const remaining = slot.max - slot.used
              return (
                <div key={lv} className="flex items-center gap-0.5">
                  <span className="text-ash-600 text-[10px]">{i+1}:</span>
                  {Array.from({ length: slot.max }).map((_, j) => (
                    <div key={j} className={`w-2 h-2 rounded-sm ${j < remaining ? 'bg-arcane-500' : 'bg-obsidian-700'}`} />
                  ))}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-obsidian-900/50 rounded py-1">
      <p className="font-mono text-sm text-ash-200">{value}</p>
      <p className="text-ash-600 text-[9px] font-display tracking-wide uppercase">{label}</p>
    </div>
  )
}
