import { useRef, useState } from 'react'
import type { MapToken, DmTokenImage } from '../../types'
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage'
import { storage } from '../../lib/firebase'

function genId() { return Math.random().toString(36).slice(2, 9) }

const TOKEN_COLORS = ['#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#8b5cf6', '#10b981', '#ef4444', '#3b82f6']

interface Props {
  partyId: string
  tokens: MapToken[]
  dmTokenImages: DmTokenImage[]
  allTokensHidden: boolean
  activeMapId: string
  onStartTokenPlacement: (imageUrl: string | null, label: string, color: string) => void
  onDmTokenImageAdded: (image: DmTokenImage) => void
  onDmTokenImageDeleted: (id: string) => void
  onToggleAllTokens: () => void
  onClose: () => void
}

export default function DmTokensPanel({
  partyId, dmTokenImages, allTokensHidden, activeMapId,
  onStartTokenPlacement, onDmTokenImageAdded, onDmTokenImageDeleted, onToggleAllTokens, onClose,
}: Props) {
  const tokenImgRef = useRef<HTMLInputElement>(null)
  const [uploadingImg, setUploadingImg] = useState(false)
  const [newLabel, setNewLabel] = useState('')
  const [selectedPoolImage, setSelectedPoolImage] = useState<DmTokenImage | null>(null)
  const [newColor, setNewColor] = useState(TOKEN_COLORS[0])

  async function handleTokenImgUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingImg(true)
    try {
      const id = genId()
      const ext = file.name.split('.').pop() ?? 'jpg'
      const storageRef = ref(storage, `tokens/dm/${partyId}/${id}.${ext}`)
      const task = uploadBytesResumable(storageRef, file)
      await new Promise<void>((resolve, reject) => {
        task.on('state_changed', null, reject, async () => {
          const url = await getDownloadURL(task.snapshot.ref)
          const newImg: DmTokenImage = { id, partyId, name: file.name, url, uploadedAt: Date.now() }
          onDmTokenImageAdded(newImg)
          setSelectedPoolImage(newImg)
          resolve()
        })
      })
    } catch (err) { window.alert(`Failed to upload token image. Please try again. ${err.message}`); }
    setUploadingImg(false)
    e.target.value = ''
  }

  function handlePlace() {
    const label = newLabel.trim() || 'Creature'
    onStartTokenPlacement(selectedPoolImage?.url ?? null, label, newColor)
    setNewLabel('')
    onClose()
  }

  return (
    <div className="h-full flex flex-col bg-obsidian-900 border-r border-obsidian-700 w-64 flex-shrink-0">
      <div className="flex items-center justify-between px-3 py-2 border-b border-obsidian-700 flex-shrink-0">
        <p className="font-display text-xs text-ash-300 tracking-wider">Tokens</p>
        <button onClick={onClose} className="text-ash-400 hover:text-ash-300 text-sm">✕</button>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 p-3 space-y-4">
        {/* Global hide/show */}
        <div className="flex items-center justify-between">
          <span className="text-ash-400 text-xs">Hide all from players</span>
          <button
            onClick={onToggleAllTokens}
            className={`w-9 h-5 rounded-full transition-colors relative flex-shrink-0 ${
              allTokensHidden ? 'bg-ember-600' : 'bg-obsidian-600'
            }`}
          >
            <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
              allTokensHidden ? 'translate-x-[18px]' : 'translate-x-0.5'
            }`} />
          </button>
        </div>

        <div className="border-t border-obsidian-700" />

        {/* Create token */}
        <div className="space-y-3">
          <p className="font-display text-xs text-ash-400 tracking-wider">Place New Token</p>

          <div>
            <label className="label mb-1">Name</label>
            <input
              className="input text-xs w-full"
              placeholder="Goblin, Dragon…"
              value={newLabel}
              onChange={e => setNewLabel(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && activeMapId) handlePlace() }}
            />
          </div>

          {!selectedPoolImage && (
            <div>
              <label className="label mb-1">Color</label>
              <div className="flex gap-1.5 flex-wrap">
                {TOKEN_COLORS.map(c => (
                  <button
                    key={c}
                    onClick={() => setNewColor(c)}
                    className={`w-6 h-6 rounded-full border-2 transition-all ${
                      newColor === c ? 'border-ash-100 scale-110' : 'border-obsidian-600'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Image pool */}
          <div>
            <label className="label mb-1">Image (optional)</label>
            <div className="grid grid-cols-4 gap-1.5 mb-2">
              <button
                onClick={() => setSelectedPoolImage(null)}
                className={`w-14 h-14 rounded border-2 flex items-center justify-center text-ash-400 text-xs transition-colors ${
                  !selectedPoolImage ? 'border-ember-500 bg-ember-500/10' : 'border-obsidian-600 hover:border-obsidian-400'
                }`}
              >
                None
              </button>
              {dmTokenImages.map(img => (
                <div key={img.id} className="relative group">
                  <button
                    onClick={() => setSelectedPoolImage(img)}
                    className={`w-14 h-14 rounded overflow-hidden border-2 transition-colors ${
                      selectedPoolImage?.id === img.id ? 'border-ember-500' : 'border-obsidian-600 hover:border-obsidian-400'
                    }`}
                    title={img.name}
                  >
                    <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                  </button>
                  <button
                    onClick={() => { onDmTokenImageDeleted(img.id); if (selectedPoolImage?.id === img.id) setSelectedPoolImage(null) }}
                    className="absolute -top-1 -right-1 w-4 h-4 bg-crimson-600 rounded-full text-white text-xs leading-none items-center justify-center hidden group-hover:flex"
                    title="Remove from pool"
                  >✕</button>
                </div>
              ))}
            </div>
            {uploadingImg ? (
              <p className="text-ash-400 text-xs">Uploading…</p>
            ) : (
              <button className="btn-ghost w-full text-xs" onClick={() => tokenImgRef.current?.click()}>
                + Upload to Pool
              </button>
            )}
            <input ref={tokenImgRef} type="file" accept="image/*" className="hidden" onChange={handleTokenImgUpload} />
          </div>
        </div>
      </div>

      <div className="p-3 border-t border-obsidian-700 flex-shrink-0">
        <button
          className="btn-primary w-full text-xs"
          onClick={handlePlace}
          disabled={!activeMapId}
        >
          {activeMapId ? 'Place on Map →' : 'No map loaded'}
        </button>
      </div>
    </div>
  )
}
