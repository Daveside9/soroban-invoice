import React, { useEffect, useState, useCallback } from 'react';
import type { ContractConfig, InvoiceSummary, CreateInvoiceForm as CreateInvoiceFormValues } from '../types';
import { InvoiceStatus } from '../types';
import {
  getFreelancerInvoices,
  getInvoice,
  createInvoice,
  startWork,
  submitWork,
  submitMilestone,
  approveMilestone,
  cancelInvoice,
  raiseDispute,
  parseAmount,
  formatAmount,
} from '../services/contract';
import { InvoiceCard } from '../components/InvoiceCard';
import { CreateInvoiceForm } from '../components/CreateInvoiceForm';

interface FreelancerViewProps {
  walletAddress: string;
  config: ContractConfig;
  onRefresh?: () => void;
}

type StatusFilter = 'all' | InvoiceStatus;

export const FreelancerView: React.FC<FreelancerViewProps> = ({
  walletAddress,
  config,
  onRefresh,
}) => {
  const [summaries, setSummaries] = useState<InvoiceSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [initialCreateValues, setInitialCreateValues] =
    useState<Partial<CreateInvoiceFormValues> | undefined>();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [error, setError] = useState<string | null>(null);

  const defaultToken = import.meta.env.VITE_USDC_TOKEN_ID ?? '';

  const loadInvoices = useCallback(async () => {
    if (!config.contractId) return;
    setLoading(true);
    setError(null);
    try {
      const ids = await getFreelancerInvoices(config, walletAddress);
      const loaded = await Promise.all(ids.map((id) => getInvoice(config, id)));
      setSummaries(loaded.reverse()); // newest first
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load invoices');
    } finally {
      setLoading(false);
    }
  }, [config, walletAddress]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const openCreateForm = () => {
    setInitialCreateValues(undefined);
    setShowCreateForm(true);
  };

  const closeCreateForm = () => {
    setShowCreateForm(false);
    setInitialCreateValues(undefined);
  };

  const handleDuplicate = (summary: InvoiceSummary) => {
    setInitialCreateValues({
      clientAddress: '',
      title: summary.invoice.title,
      description: summary.invoice.description,
      totalAmount: formatAmount(summary.invoice.totalAmount),
      milestones: summary.milestones.map((milestone) => ({
        title: milestone.title,
        amount: formatAmount(milestone.amount),
      })),
    });
    setShowCreateForm(true);
  };

  const handleCreate = async (form: CreateInvoiceFormValues) => {
    const dueTimestamp = BigInt(Math.floor(new Date(form.dueDate).getTime() / 1000));
    await createInvoice(config, walletAddress, {
      client: form.clientAddress,
      token: defaultToken,
      title: form.title,
      description: form.description,
      totalAmount: parseAmount(form.totalAmount),
      dueDate: dueTimestamp,
      milestones: form.milestones,
    });
    closeCreateForm();
    await loadInvoices();
    onRefresh?.();
  };

  const makeHandlers = (summary: InvoiceSummary) => {
    const id = summary.invoice.id;
    const refresh = async () => {
      await loadInvoices();
      onRefresh?.();
    };

    return {
      onStartWork: async () => {
        await startWork(config, walletAddress, id);
        await refresh();
      },
      onSubmitWork: async () => {
        await submitWork(config, walletAddress, id);
        await refresh();
      },
      onCancel: async () => {
        await cancelInvoice(config, walletAddress, id);
        await refresh();
      },
      onRaiseDispute: async (reason: string) => {
        await raiseDispute(config, walletAddress, id, reason);
        await refresh();
      },
      onSubmitMilestone: async (index: number) => {
        await submitMilestone(config, walletAddress, id, index);
        await refresh();
      },
      onApproveMilestone: async (index: number) => {
        await approveMilestone(config, walletAddress, id, index);
        await refresh();
      },
    };
  };

  const filtered = summaries.filter((s) =>
    statusFilter === 'all' ? true : s.invoice.status === statusFilter
  );

  const statusOptions: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: InvoiceStatus.Draft, label: 'Draft' },
    { value: InvoiceStatus.Funded, label: 'Funded' },
    { value: InvoiceStatus.InProgress, label: 'In Progress' },
    { value: InvoiceStatus.UnderReview, label: 'Under Review' },
    { value: InvoiceStatus.Disputed, label: 'Disputed' },
    { value: InvoiceStatus.Completed, label: 'Completed' },
    { value: InvoiceStatus.Cancelled, label: 'Cancelled' },
  ];

  return (
    <div className="view-panel">
      <div className="view-panel__header">
        <h2 className="view-panel__title">My Invoices</h2>
        <button
          className="btn-primary"
          onClick={openCreateForm}
          aria-label="Create new invoice"
        >
          + Create Invoice
        </button>
      </div>

      {showCreateForm && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Create invoice">
          <div className="modal-content">
            <CreateInvoiceForm
              onSubmit={handleCreate}
              onCancel={closeCreateForm}
              defaultToken={defaultToken}
              initialValues={initialCreateValues}
            />
          </div>
        </div>
      )}

      {/* Filter */}
      <div className="filter-bar" role="group" aria-label="Filter by status">
        {statusOptions.map((opt) => (
          <button
            key={opt.value}
            className={`filter-btn ${statusFilter === opt.value ? 'filter-btn--active' : ''}`}
            onClick={() => setStatusFilter(opt.value)}
            aria-pressed={statusFilter === opt.value}
          >
            {opt.label}
            {opt.value !== 'all' && (
              <span className="filter-count">
                {summaries.filter((s) => s.invoice.status === opt.value).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      {error && (
        <div className="error-banner" role="alert">
          {error}
          <button className="btn-outline btn-sm" onClick={loadInvoices}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="invoice-list invoice-list--loading">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="invoice-card invoice-card--skeleton" aria-hidden="true" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">📄</span>
          <p>
            {statusFilter === 'all'
              ? "You haven't created any invoices yet."
              : `No ${statusOptions.find((o) => o.value === statusFilter)?.label} invoices.`}
          </p>
          {statusFilter === 'all' && (
            <button
              className="btn-primary"
              onClick={openCreateForm}
            >
              Create your first invoice
            </button>
          )}
        </div>
      ) : (
        <div className="invoice-list">
          {filtered.map((summary) => {
            const handlers = makeHandlers(summary);
            return (
              <InvoiceCard
                key={summary.invoice.id.toString()}
                summary={summary}
                walletAddress={walletAddress}
                onDuplicate={() => handleDuplicate(summary)}
                {...handlers}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
