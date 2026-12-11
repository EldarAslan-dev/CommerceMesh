import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'

export function ConfirmDialog({ title, children, confirmLabel, pending, confirmDisabled, onConfirm, onClose }: {
  title: string; children: ReactNode; confirmLabel: string; pending?: boolean; confirmDisabled?: boolean;
  onConfirm: () => void; onClose: () => void
}) {
  return <Dialog title={title} onClose={onClose}>
    {children}
    <div className="form-actions"><Button variant="secondary" disabled={pending} onClick={onClose}>Ləğv et</Button>
      <Button disabled={pending || confirmDisabled} onClick={onConfirm}>{confirmLabel}</Button></div>
  </Dialog>
}
