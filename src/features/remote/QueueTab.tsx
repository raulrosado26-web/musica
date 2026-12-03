import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, ListMusic, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import Cover from '../../components/Cover'
import { Button } from '../../components/ui'
import { formatDuration, pluralCanciones } from '../../lib/format'
import type { Command, QueueItem, RemoteState } from '../../lib/protocol'

function Row({ item, onRemove }: { item: QueueItem; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.uid })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-2 rounded-[14px] border bg-card py-2 pr-2 pl-1 ${isDragging ? 'relative z-10 border-ink shadow-lg' : 'border-line'}`}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        aria-label={`Mover «${item.title}»`}
        className="grid size-11 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-muted active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={20} aria-hidden />
      </button>
      <Cover videoId={item.videoId} size={44} />
      <span className="flex min-w-0 grow flex-col gap-0.5">
        <span className="truncate text-sm font-semibold">{item.title}</span>
        <span className="truncate text-xs text-muted">
          {item.artist} · {formatDuration(item.durationSec)}
        </span>
      </span>
      <button
        type="button"
        aria-label={`Quitar «${item.title}» de la cola`}
        title="Quitar de la cola"
        onClick={onRemove}
        className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:text-ink"
      >
        <X size={20} aria-hidden />
      </button>
    </li>
  )
}

export default function QueueTab({ state, send, onSearch }: { state: RemoteState | null; send: (c: Command) => void; onSearch: () => void }) {
  const remoteQueue = state?.queue
  const [items, setItems] = useState<QueueItem[]>(remoteQueue ?? [])
  // La lap manda la cola real; la reflejamos cuando cambia.
  useEffect(() => {
    setItems(remoteQueue ?? [])
  }, [remoteQueue])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = items.findIndex((i) => i.uid === active.id)
    const to = items.findIndex((i) => i.uid === over.id)
    if (from < 0 || to < 0) return
    setItems(arrayMove(items, from, to)) // optimista
    send({ type: 'reorder', uid: String(active.id), toIndex: to })
  }

  const remove = (uid: string) => {
    setItems((it) => it.filter((i) => i.uid !== uid))
    send({ type: 'removeFromQueue', uid })
  }

  const cur = state?.current

  return (
    <div className="flex flex-col gap-3 px-6 pt-6 pb-4">
      <div className="flex items-baseline justify-between">
        <h1 className="font-display text-[26px] font-bold">Cola</h1>
        <span className="text-xs text-muted">{pluralCanciones(items.length)}</span>
      </div>

      {cur && (
        <div className="flex items-center gap-3 rounded-[14px] border border-chip-line bg-chip p-2.5 text-chip-ink">
          <Cover videoId={cur.videoId} size={44} />
          <span className="flex min-w-0 flex-col">
            <span className="text-xs font-semibold uppercase tracking-wider">Sonando ahora</span>
            <span className="truncate text-sm font-semibold">{cur.title}</span>
          </span>
        </div>
      )}

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center text-muted">
          <ListMusic size={36} aria-hidden />
          <p className="font-display text-lg font-semibold text-ink">La cola está vacía</p>
          <p className="text-sm">Busca algo para empezar.</p>
          <Button onClick={onSearch} className="mt-1">
            <Search size={16} aria-hidden /> Buscar canciones
          </Button>
        </div>
      ) : (
        <>
          <p className="text-xs text-muted">Arrastra desde el ícono para cambiar el orden.</p>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
            accessibility={{
              screenReaderInstructions: { draggable: 'Para mover una canción, presiona espacio, usa las flechas y presiona espacio otra vez para soltarla.' },
              announcements: {
                onDragStart: () => 'Moviendo canción.',
                onDragOver: ({ over }) => (over ? `Sobre la posición ${items.findIndex((i) => i.uid === over.id) + 1}.` : ''),
                onDragEnd: ({ over }) => (over ? `Canción movida a la posición ${items.findIndex((i) => i.uid === over.id) + 1}.` : 'Sin cambios.'),
                onDragCancel: () => 'Se canceló el movimiento.',
              },
            }}
          >
            <SortableContext items={items.map((i) => i.uid)} strategy={verticalListSortingStrategy}>
              <ol className="flex flex-col gap-2">
                {items.map((item) => (
                  <Row key={item.uid} item={item} onRemove={() => remove(item.uid)} />
                ))}
              </ol>
            </SortableContext>
          </DndContext>
        </>
      )}
    </div>
  )
}
