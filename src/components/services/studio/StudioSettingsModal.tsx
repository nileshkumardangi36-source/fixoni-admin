import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Modal } from '../../ui/Modal'

type Props<T> = {
  open: boolean
  title: string
  subtitle?: string
  value: T
  onClose: () => void
  onSave: (value: T) => void
  children: (draft: T, setDraft: (value: T) => void) => ReactNode
}

function clone<T>(value: T): T {
  return typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value)) as T
}

export function StudioSettingsModal<T>({
  open,
  title,
  subtitle,
  value,
  onClose,
  onSave,
  children,
}: Props<T>) {
  const [draft, setDraft] = useState<T>(() => clone(value))
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) setDraft(clone(value))
    wasOpen.current = open
  }, [open, value])

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      size="lg"
      className="studio-settings-modal"
      footer={<>
        <button className="btn btn-ghost" type="button" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" type="button" onClick={() => { onSave(draft); onClose() }}>Save settings</button>
      </>}
    >
      <div className="studio-settings-modal-body">{children(draft, setDraft)}</div>
    </Modal>
  )
}
