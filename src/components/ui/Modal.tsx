import React from 'react'
import { X } from 'lucide-react'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  footer?: React.ReactNode
  centered?: boolean
}

export function Modal({ isOpen, onClose, title, children, footer, centered = false }: ModalProps) {
  if (!isOpen) return null

  return (
    <div className={`modal-backdrop ${centered ? 'modal--centered' : ''}`} onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        {!centered && <div className="modal__handle" />}
        {title && (
          <div className="modal__header">
            <h2 className="modal__title">{title}</h2>
            <button className="btn btn--ghost btn--icon" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        )}
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </div>
  )
}

interface ConfirmDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  loading?: boolean
}

export function ConfirmDialog({
  isOpen, onClose, onConfirm, title, message,
  confirmLabel = 'Confirm', danger = false, loading = false
}: ConfirmDialogProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} centered>
      <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', lineHeight: 1.6 }}>
        {message}
      </p>
      <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
        <button className="btn btn--secondary btn--full" onClick={onClose} disabled={loading}>
          Cancel
        </button>
        <button
          className={`btn btn--full ${danger ? 'btn--danger' : 'btn--primary'}`}
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? <div className="spinner spinner--sm" /> : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
