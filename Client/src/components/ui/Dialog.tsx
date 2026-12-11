import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'

export function Dialog({ title, onClose, children, mobileSheet = false }: {
  title: string
  onClose: () => void
  children: ReactNode
  mobileSheet?: boolean
}) {
  const { t } = useTranslation('common')
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const node = ref.current
    const focus = document.activeElement
    node?.showModal()
    return () => {
      node?.close()
      if (focus instanceof HTMLElement && focus.isConnected) focus.focus({ preventScroll: true })
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className={mobileSheet ? 'dialog mobile-sheet' : 'dialog'}
      aria-labelledby={id}
      onCancel={event => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="dialog-heading">
        <h2 id={id}>{title}</h2>
        <button className="icon-button" type="button" aria-label={t('actions.close')} onClick={onClose}>
          <X aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
