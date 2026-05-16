import React, { useState } from 'react';
import { StrKey } from '@stellar/stellar-sdk';
import { format, addDays } from 'date-fns';
import type { CreateInvoiceForm as FormData, MilestoneForm } from '../types';
import { parseAmount, formatAmount } from '../services/contract';

interface CreateInvoiceFormProps {
  onSubmit: (data: FormData) => Promise<void>;
  onCancel: () => void;
  defaultToken: string;
}

const emptyForm = (): FormData => ({
  clientAddress: '',
  title: '',
  description: '',
  notes: '',
  totalAmount: '',
  dueDate: format(addDays(new Date(), 30), 'yyyy-MM-dd'),
  milestones: [],
});

export const CreateInvoiceForm: React.FC<CreateInvoiceFormProps> = ({
  onSubmit,
  onCancel,
  defaultToken,
}) => {
  const [form, setForm] = useState<FormData>(emptyForm());
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData | 'milestones_sum', string>>>({});

  const updateField = <K extends keyof FormData>(key: K, value: FormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const addMilestone = () => {
    setForm((prev) => ({
      ...prev,
      milestones: [...prev.milestones, { title: '', amount: '' }],
    }));
  };

  const removeMilestone = (index: number) => {
    setForm((prev) => ({
      ...prev,
      milestones: prev.milestones.filter((_, i) => i !== index),
    }));
  };

  const updateMilestone = (index: number, field: keyof MilestoneForm, value: string) => {
    setForm((prev) => {
      const milestones = [...prev.milestones];
      milestones[index] = { ...milestones[index], [field]: value };
      return { ...prev, milestones };
    });
    setErrors((prev) => ({ ...prev, milestones_sum: undefined }));
  };

  const milestonesSum = (): bigint => {
    return form.milestones.reduce((sum, m) => {
      try {
        return sum + parseAmount(m.amount || '0');
      } catch {
        return sum;
      }
    }, 0n);
  };

  const validate = (): boolean => {
    const newErrors: typeof errors = {};

    if (!form.title.trim()) newErrors.title = 'Title is required';
    if (form.title.length > 64) newErrors.title = 'Title must be 64 characters or less';
    if (!form.description.trim()) newErrors.description = 'Description is required';
    if (form.description.length > 256) newErrors.description = 'Description must be 256 characters or less';
    if (form.notes.length > 512) newErrors.notes = 'Notes must be 512 characters or less';

    if (!form.clientAddress.trim()) {
      newErrors.clientAddress = 'Client address is required';
    } else if (!StrKey.isValidEd25519PublicKey(form.clientAddress)) {
      newErrors.clientAddress = 'Invalid Stellar address';
    }

    if (!form.totalAmount) {
      newErrors.totalAmount = 'Amount is required';
    } else {
      try {
        const amt = parseAmount(form.totalAmount);
        if (amt <= 0n) newErrors.totalAmount = 'Amount must be greater than 0';
      } catch {
        newErrors.totalAmount = 'Invalid amount';
      }
    }

    if (!form.dueDate) {
      newErrors.dueDate = 'Due date is required';
    } else if (new Date(form.dueDate) <= new Date()) {
      newErrors.dueDate = 'Due date must be in the future';
    }

    if (form.milestones.length > 0) {
      const total = parseAmount(form.totalAmount || '0');
      const sum = milestonesSum();
      if (sum !== total) {
        newErrors.milestones_sum = `Milestone amounts sum to ${formatAmount(sum)} USDC but total is ${form.totalAmount} USDC`;
      }
      for (const m of form.milestones) {
        if (!m.title.trim()) {
          newErrors.milestones_sum = 'All milestones must have a title';
          break;
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      await onSubmit({ ...form });
      setForm(emptyForm());
    } catch (err) {
      console.error('Failed to create invoice:', err);
    } finally {
      setLoading(false);
    }
  };

  const totalAmount = form.totalAmount ? parseAmount(form.totalAmount) : 0n;
  const sum = milestonesSum();
  const remaining = totalAmount - sum;

  return (
    <form className="create-form" onSubmit={handleSubmit} noValidate>
      <h2 className="create-form__title">Create Invoice</h2>

      {/* Title */}
      <div className="form-field">
        <label htmlFor="invoice-title" className="form-label">
          Title <span aria-hidden="true">*</span>
        </label>
        <input
          id="invoice-title"
          type="text"
          className={`form-input ${errors.title ? 'form-input--error' : ''}`}
          value={form.title}
          onChange={(e) => updateField('title', e.target.value)}
          placeholder="e.g. Website Redesign"
          maxLength={64}
          required
          aria-describedby={errors.title ? 'title-error' : undefined}
        />
        {errors.title && (
          <span id="title-error" className="form-error" role="alert">
            {errors.title}
          </span>
        )}
        <span className="form-hint">{form.title.length}/64</span>
      </div>

      {/* Description */}
      <div className="form-field">
        <label htmlFor="invoice-desc" className="form-label">
          Description <span aria-hidden="true">*</span>
        </label>
        <textarea
          id="invoice-desc"
          className={`form-textarea ${errors.description ? 'form-input--error' : ''}`}
          value={form.description}
          onChange={(e) => updateField('description', e.target.value)}
          placeholder="Describe the work to be done…"
          maxLength={256}
          rows={3}
          required
          aria-describedby={errors.description ? 'desc-error' : undefined}
        />
        {errors.description && (
          <span id="desc-error" className="form-error" role="alert">
            {errors.description}
          </span>
        )}
        <span className="form-hint">{form.description.length}/256</span>
      </div>

      {/* Notes */}
      <div className="form-field">
        <label htmlFor="invoice-notes" className="form-label">
          Notes (optional)
        </label>
        <textarea
          id="invoice-notes"
          className={`form-textarea ${errors.notes ? 'form-input--error' : ''}`}
          value={form.notes}
          onChange={(e) => updateField('notes', e.target.value)}
          placeholder="Private notes for the freelancer and client..."
          maxLength={512}
          rows={3}
          aria-describedby={errors.notes ? 'notes-error' : undefined}
        />
        {errors.notes && (
          <span id="notes-error" className="form-error" role="alert">
            {errors.notes}
          </span>
        )}
        <span className="form-hint">{form.notes.length}/512</span>
      </div>

      {/* Client address */}
      <div className="form-field">
        <label htmlFor="client-address" className="form-label">
          Client Address <span aria-hidden="true">*</span>
        </label>
        <input
          id="client-address"
          type="text"
          className={`form-input form-input--mono ${errors.clientAddress ? 'form-input--error' : ''}`}
          value={form.clientAddress}
          onChange={(e) => updateField('clientAddress', e.target.value.trim())}
          placeholder="G…"
          required
          aria-describedby={errors.clientAddress ? 'client-error' : undefined}
        />
        {errors.clientAddress && (
          <span id="client-error" className="form-error" role="alert">
            {errors.clientAddress}
          </span>
        )}
      </div>

      {/* Amount + Due date */}
      <div className="form-row">
        <div className="form-field">
          <label htmlFor="total-amount" className="form-label">
            Total Amount (USDC) <span aria-hidden="true">*</span>
          </label>
          <input
            id="total-amount"
            type="number"
            className={`form-input ${errors.totalAmount ? 'form-input--error' : ''}`}
            value={form.totalAmount}
            onChange={(e) => updateField('totalAmount', e.target.value)}
            placeholder="0.00"
            min="0"
            step="0.0000001"
            required
            aria-describedby={errors.totalAmount ? 'amount-error' : undefined}
          />
          {errors.totalAmount && (
            <span id="amount-error" className="form-error" role="alert">
              {errors.totalAmount}
            </span>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="due-date" className="form-label">
            Due Date <span aria-hidden="true">*</span>
          </label>
          <input
            id="due-date"
            type="date"
            className={`form-input ${errors.dueDate ? 'form-input--error' : ''}`}
            value={form.dueDate}
            onChange={(e) => updateField('dueDate', e.target.value)}
            required
            aria-describedby={errors.dueDate ? 'due-error' : undefined}
          />
          {errors.dueDate && (
            <span id="due-error" className="form-error" role="alert">
              {errors.dueDate}
            </span>
          )}
        </div>
      </div>

      {/* Milestones */}
      <div className="form-field">
        <div className="milestones-header">
          <span className="form-label">Milestones (optional)</span>
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={addMilestone}
          >
            + Add Milestone
          </button>
        </div>

        {form.milestones.length > 0 && (
          <div className="milestones-editor">
            {form.milestones.map((m, i) => (
              <div key={i} className="milestone-editor-row">
                <span className="milestone-editor-index">#{i + 1}</span>
                <input
                  type="text"
                  className="form-input"
                  value={m.title}
                  onChange={(e) => updateMilestone(i, 'title', e.target.value)}
                  placeholder="Milestone title"
                  aria-label={`Milestone ${i + 1} title`}
                />
                <input
                  type="number"
                  className="form-input form-input--amount"
                  value={m.amount}
                  onChange={(e) => updateMilestone(i, 'amount', e.target.value)}
                  placeholder="Amount"
                  min="0"
                  step="0.0000001"
                  aria-label={`Milestone ${i + 1} amount`}
                />
                <button
                  type="button"
                  className="btn-danger btn-sm btn-icon"
                  onClick={() => removeMilestone(i)}
                  aria-label={`Remove milestone ${i + 1}`}
                >
                  ✕
                </button>
              </div>
            ))}

            <div className="milestones-summary">
              <span>
                Sum: {formatAmount(sum)} / {form.totalAmount || '0'} USDC
              </span>
              {remaining !== 0n && totalAmount > 0n && (
                <span className={`milestones-remaining ${remaining < 0n ? 'milestones-remaining--over' : ''}`}>
                  {remaining > 0n
                    ? `${formatAmount(remaining)} USDC unallocated`
                    : `${formatAmount(-remaining)} USDC over budget`}
                </span>
              )}
            </div>

            {errors.milestones_sum && (
              <span className="form-error" role="alert">
                {errors.milestones_sum}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Token info */}
      <div className="form-field form-field--info">
        <span className="form-label">Payment Token</span>
        <span className="form-value form-value--mono" title={defaultToken}>
          USDC ({defaultToken.slice(0, 8)}…)
        </span>
      </div>

      {/* Actions */}
      <div className="create-form__actions">
        <button
          type="submit"
          className="btn-primary"
          disabled={loading}
          aria-busy={loading}
        >
          {loading ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Creating…
            </>
          ) : (
            'Create Invoice'
          )}
        </button>
        <button
          type="button"
          className="btn-outline"
          onClick={onCancel}
          disabled={loading}
        >
          Cancel
        </button>
      </div>
    </form>
  );
};
