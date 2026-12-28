import type { ServiceBookingInputField } from '../../../types'

type Props = {
  field: ServiceBookingInputField | null
  onChange: (field: ServiceBookingInputField) => void
}

export function BookingInputTemporalSettings({ field, onChange }: Props) {
  if (!field || !['DATE', 'TIME', 'DATETIME'].includes(field.type)) return null

  const patchValidation = (next: Partial<ServiceBookingInputField['validation']>) => {
    onChange({ ...field, validation: { ...field.validation, ...next } })
  }
  const usesDate = field.type === 'DATE' || field.type === 'DATETIME'
  const usesTime = field.type === 'TIME' || field.type === 'DATETIME'

  return (
    <div className="booking-field-inspector booking-temporal-settings">
      <section className="booking-inspector-section">
        <h3>Date &amp; time rules</h3>
        {usesDate ? (
          <>
            <label className="field">
              <span>Earliest allowed date</span>
              <select
                value={field.validation.minDateRule}
                onChange={(event) => patchValidation({
                  minDateRule: event.target.value as ServiceBookingInputField['validation']['minDateRule'],
                })}
              >
                <option value="NONE">No restriction</option>
                <option value="TODAY">Today or later</option>
                <option value="FUTURE">Tomorrow or later</option>
                <option value="OFFSET">Days after today</option>
              </select>
            </label>
            {field.validation.minDateRule === 'OFFSET' ? (
              <label className="field">
                <span>Minimum days after today</span>
                <input
                  type="number"
                  min="0"
                  value={field.validation.minDateOffsetDays}
                  onChange={(event) => patchValidation({
                    minDateOffsetDays: Math.max(0, Number(event.target.value || 0)),
                  })}
                />
              </label>
            ) : null}
            <label className="field">
              <span>Maximum days after today</span>
              <input
                type="number"
                min="0"
                placeholder="No maximum"
                value={field.validation.maxDateOffsetDays ?? ''}
                onChange={(event) => patchValidation({
                  maxDateOffsetDays: event.target.value === '' ? null : Math.max(0, Number(event.target.value)),
                })}
              />
            </label>
          </>
        ) : null}
        {usesTime ? (
          <div className="inspector-row">
            <label className="field">
              <span>Earliest time</span>
              <input
                type="time"
                value={field.validation.timeStart}
                onChange={(event) => patchValidation({ timeStart: event.target.value })}
              />
            </label>
            <label className="field">
              <span>Latest time</span>
              <input
                type="time"
                value={field.validation.timeEnd}
                onChange={(event) => patchValidation({ timeEnd: event.target.value })}
              />
            </label>
          </div>
        ) : null}
        <small>These limits are enforced again by the server before a booking can be created.</small>
      </section>
    </div>
  )
}
