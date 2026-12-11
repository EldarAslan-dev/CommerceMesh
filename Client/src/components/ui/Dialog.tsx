import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const node = ref.current
    const focus = document.activeElement
    node?.showModal()
    return () => {
      node?.close()
      if (focus instanceof HTMLElement && focus.isConnected) focus.focus()
    }
  }, [])

  return <dialog ref={ref} className="dialog" aria-labelledby={id} onCancel={event => {
    event.preventDefault()
    onClose()
  }}>
    <div className="dialog-heading">
      <h2 id={id}>{title}</h2>
      <button className="icon-button" type="button" aria-label="Bağla" onClick={onClose}><X /></button>
    </div>
    {children}
  </dialog>
}
