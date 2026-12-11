import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'

export function ConfirmDialog({ title, children, confirmLabel, pending, confirmDisabled, onConfirm, onClose }: {
  title: string; children: ReactNode; confirmLabel: string; pending?: boolean; confirmDisabled?: boolean;
  onConfirm: () => void; onClose: () => void
}) {
  const { t } = useTranslation('common')
  return (
    <Dialog title={title} onClose={onClose}>
      {children}
      <div className="form-actions">
        <Button variant="secondary" disabled={pending} onClick={onClose}>{t('actions.cancel')}</Button>
        <Button disabled={pending || confirmDisabled} onClick={onConfirm} data-testid="confirm-dialog-submit">{confirmLabel}</Button>
      </div>
    </Dialog>
  )
}
