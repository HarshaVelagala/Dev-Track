import { useState } from 'react'
import { getApiError } from '../services/api'

export default function FormModal({
  title,
  fields,
  initialValues = {},
  submitLabel = 'Save',
  onSubmit,
  onClose,
}) {
  const [values, setValues] = useState(() => initialValues)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await onSubmit(values)
      onClose()
    } catch (submitError) {
      setError(getApiError(submitError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !submitting) onClose()
    }}>
      <section className="form-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-header">
          <h2 id="modal-title">{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close dialog">×</button>
        </div>
        <form onSubmit={handleSubmit}>
          {fields.map((field) => (
            <label key={field.name} className="form-field">
              <span>{field.label}{field.required && <b> *</b>}</span>
              {field.type === 'textarea' ? (
                <textarea
                  required={field.required}
                  rows={field.rows || 3}
                  value={values[field.name] ?? ''}
                  onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
                  placeholder={field.placeholder || ''}
                />
              ) : field.type === 'select' ? (
                <select
                  required={field.required}
                  value={values[field.name] ?? ''}
                  onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
                >
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              ) : (
                <input
                  type={field.type || 'text'}
                  required={field.required}
                  value={values[field.name] ?? ''}
                  onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
                  placeholder={field.placeholder || ''}
                />
              )}
            </label>
          ))}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="button button-quiet" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={submitting}>
              {submitting ? 'Saving...' : submitLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
