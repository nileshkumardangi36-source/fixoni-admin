import { useState } from 'react'
import { Modal } from '../ui/Modal'
import type { TechnicianStatus } from '../../types'

type Props = {
  action: 'approve' | 'reject' | 'block' | 'unblock'
  technicianName: string
  technicianIdLabel: string
  busy?: boolean
  onClose: () => void
  onConfirm: (message: string) => Promise<void>
}

const COPY: Record<
  Props['action'],
  { title: string; note: string; placeholder: string; confirm: string; danger: boolean; showMessage: boolean }
> = {
  approve: {
    title: 'Confirm approval',
    note: 'Optional message is shown under the service partner app’s congratulation screen.',
    placeholder: 'Welcome aboard — complete your first jobs this week.',
    confirm: 'Confirm',
    danger: false,
    showMessage: true,
  },
  reject: {
    title: 'Confirm rejection',
    note: 'Optional message is shown under the service partner app’s rejected screen.',
    placeholder: 'Documents were unclear. Please re-apply with clearer photos.',
    confirm: 'Confirm',
    danger: true,
    showMessage: true,
  },
  block: {
    title: 'Block service partner',
    note: 'Blocked partners cannot log in. Your message is shown on the blocked screen in the app.',
    placeholder: 'Account suspended for policy violation. Contact support.',
    confirm: 'Block partner',
    danger: true,
    showMessage: true,
  },
  unblock: {
    title: 'Unblock service partner',
    note: 'This partner will be able to sign in again immediately.',
    placeholder: '',
    confirm: 'Unblock partner',
    danger: false,
    showMessage: false,
  },
}

export function TechnicianDecisionModal({
  action,
  technicianName,
  technicianIdLabel,
  busy = false,
  onClose,
  onConfirm,
}: Props) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const copy = COPY[action]

  return (
    <Modal open title={copy.title} subtitle={`${technicianName} (${technicianIdLabel})`} onClose={onClose} loading={busy} destructive={copy.danger} size="sm" footer={<div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${copy.danger ? 'btn-danger' : 'btn-primary'}`}
            disabled={busy}
            onClick={async () => {
              setError('')
              if (action === 'block' && !message.trim()) {
                setError('Please enter a message the partner will see')
                return
              }
              try {
                await onConfirm(message.trim())
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Action failed')
              }
            }}
          >
            {busy ? 'Saving…' : copy.confirm}
          </button>
        </div>}>
        <div className="form-stack">
          {error ? <div className="form-error">{error}</div> : null}
          <p className="muted-note">{copy.note}</p>
          {copy.showMessage ? (
            <label className="field">
              <span>{action === 'block' ? 'Message for partner *' : 'Message (optional)'}</span>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={copy.placeholder}
                disabled={busy}
              />
            </label>
          ) : null}
        </div>

    </Modal>
  )
}

export function statusBadgeClass(status: TechnicianStatus) {
  if (status === 'approved') return 'success'
  if (status === 'rejected') return 'danger'
  return 'warning'
}
