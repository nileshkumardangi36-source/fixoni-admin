import { ArrowRight, Boxes, FilePlus2, Home, Laptop, PackageCheck, Repeat2, Settings2 } from 'lucide-react'
import { useState } from 'react'
import { createStudioService } from '../../api/serviceStudio'
import type { ServiceFulfillmentTemplate } from '../../types'
import { Modal } from '../ui/Modal'

const TEMPLATES: Array<{
  value: ServiceFulfillmentTemplate
  label: string
  helper: string
  icon: typeof Home
}> = [
  { value: 'HOME_VISIT', label: 'Home Visit', helper: 'Provider visits the customer.', icon: Home },
  { value: 'REMOTE_DIGITAL', label: 'Remote / Digital', helper: 'Remote support or digital delivery intent.', icon: Laptop },
  { value: 'PICKUP_WORKSHOP_RETURN', label: 'Pickup → Workshop → Return', helper: 'Two-way pickup and return intent.', icon: Repeat2 },
  { value: 'WORKSHOP_TO_CUSTOMER', label: 'Workshop → Customer', helper: 'Workshop production and delivery intent.', icon: PackageCheck },
  { value: 'CUSTOM', label: 'Custom', helper: 'Start with custom fulfillment intent.', icon: Settings2 },
]

type Props = {
  open: boolean
  templatesFirst?: boolean
  onClose: () => void
  onCreated: (serviceId: string) => void
}

export function ServiceCreateChoiceModal({ open, templatesFirst, onClose, onCreated }: Props) {
  const [step, setStep] = useState<'choice' | 'templates'>(templatesFirst ? 'templates' : 'choice')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  async function create(mode: 'scratch' | 'template', fulfillmentTemplate?: ServiceFulfillmentTemplate) {
    setCreating(true)
    setError('')
    try {
      const result = await createStudioService({ mode, fulfillmentTemplate })
      onCreated(result.data.serviceId)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create service')
      setCreating(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create a Service"
      subtitle={step === 'choice' ? 'How would you like to start?' : 'Choose a safe foundation template'}
      size="lg"
      loading={creating}
      className="service-create-modal"
      footer={step === 'templates' ? <button className="btn btn-ghost" type="button" disabled={creating} onClick={() => setStep('choice')}>Back</button> : undefined}
    >
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {step === 'choice' ? (
        <div className="service-create-choices">
          <button type="button" disabled={creating} onClick={() => setStep('templates')}>
            <span className="service-create-choice-icon"><Boxes size={24} /></span>
            <span><strong>Start from Template</strong><small>Use an existing Fixoni fulfillment intent as the foundation.</small></span>
            <ArrowRight size={19} />
          </button>
          <button type="button" disabled={creating} onClick={() => void create('scratch')}>
            <span className="service-create-choice-icon"><FilePlus2 size={24} /></span>
            <span><strong>{creating ? 'Creating…' : 'Start from Scratch'}</strong><small>Create a hidden service and blank Studio draft.</small></span>
            <ArrowRight size={19} />
          </button>
        </div>
      ) : (
        <div className="service-template-grid">
          {TEMPLATES.map(({ value, label, helper, icon: Icon }) => (
            <button type="button" disabled={creating} key={value} onClick={() => void create('template', value)}>
              <Icon size={22} /><span><strong>{label}</strong><small>{helper}</small></span>
            </button>
          ))}
        </div>
      )}
      <p className="service-create-safety-note">New services remain hidden from customers. Templates initialize Basics metadata only; workflow, tracking and dispatch are not generated.</p>
    </Modal>
  )
}

