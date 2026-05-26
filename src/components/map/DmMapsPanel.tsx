import { useRef, useState } from 'react'
import type { MapImage } from '../../types'
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage'
import { storage } from '../../lib/firebase'

function genId() { return Math.random().toString(36).slice(2, 9) }

interface Props {
  partyId: string
  maps: MapImage[]
  activeMapId: string
  onMapSelect: (id: string) => void
  onMapUploaded: (map: MapImage) => void
  onClose: () => void
}

export default function DmMapsPanel({ partyId, maps, activeMapId, onMapSelect, onMapUploaded, onClose }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true); setUploadProgress(0)
    try {
      const id = genId()
      const ext = file.name.split('.').pop() ?? 'jpg'
      const storageRef = ref(storage, `maps/${partyId}/${id}.${ext}`)
      const task = uploadBytesResumable(storageRef, file)
      task.on('state_changed',
        snap => setUploadProgress(Math.round(snap.bytesTransferred / snap.totalBytes * 100)),
        err => { console.error(err); setUploading(false) },
        async () => {
          const url = await getDownloadURL(task.snapshot.ref)
          onMapUploaded({ id, name: file.name, url, uploadedAt: Date.now() })
          setUploading(false)
        }
      )
    } catch (err) { console.error(err); setUploading(false) }
    e.target.value = ''
  }

  return (
    <div className="h-full flex flex-col bg-obsidian-900 border-r border-obsidian-700 w-56 flex-shrink-0">
      <div className="flex items-center justify-between px-3 py-2 border-b border-obsidian-700 flex-shrink-0">
        <p className="font-display text-xs text-ash-300 tracking-wider">Maps</p>
        <button onClick={onClose} className="text-ash-500 hover:text-ash-300 text-sm">✕</button>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 p-2 space-y-1">
        {maps.length === 0 && (
          <p className="text-ash-600 text-xs text-center py-4">No maps uploaded yet</p>
        )}
        {maps.map(m => (
          <button
            key={m.id}
            onClick={() => { onMapSelect(m.id); onClose() }}
            className={`w-full text-left text-xs px-2 py-1.5 rounded transition-colors ${
              m.id === activeMapId
                ? 'bg-obsidian-700 text-ash-100'
                : 'text-ash-400 hover:bg-obsidian-700 hover:text-ash-200'
            }`}
            title={m.name}
          >
            {m.id === activeMapId && <span className="text-ember-400 mr-1">▶</span>}
            <span className="truncate block">{m.name}</span>
          </button>
        ))}
      </div>

      <div className="p-2 border-t border-obsidian-700 flex-shrink-0">
        {uploading ? (
          <div>
            <div className="h-1.5 rounded-full bg-obsidian-700 overflow-hidden mb-1">
              <div className="h-full bg-ember-500 rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
            </div>
            <p className="text-ash-500 text-xs text-center">{uploadProgress}%</p>
          </div>
        ) : (
          <button className="btn-ghost w-full text-xs" onClick={() => fileRef.current?.click()}>
            + Upload Map
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
      </div>
    </div>
  )
}
