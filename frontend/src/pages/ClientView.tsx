import React, { useEffect, useState, useCallback } from 'react';
import type { ContractConfig, InvoiceSummary } from '../types';
import { InvoiceStatus } from '../types';
import {
  getClientInvoices,
  getInvoice,
  fundInvoice,
  approveInvoice,
  approveMilestone,
  cancelInvoice,
  raiseDispute,
  resolveDispute,
  refundInvoice,
} from '../services/contract';
import { InvoiceCard } from '../components/InvoiceCard';
import { formatToastError, useToast } from '../hooks/useToast';

interface ClientViewProps {
  walletAddress: string;
  config: ContractConfig;
  onRefresh?: () => void;
}

type StatusFilter = 'all' | InvoiceStatus;

export const ClientView: React.FC<ClientViewProps> = ({
  walletAddress,
  config,
  onRefresh,
}) => {
  const [summaries, setSummaries] = useState<InvoiceSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const adminAddress = import.meta.env.VITE_ADMIN_ADDRESS ?? '';

  const loadInvoices = useCallback(async () => {
    if (!config.contractId) return;
    setLoading(true);
    setError(null);
    try {
      const ids = await getClientInvoices(config, walletAddress);
      const loaded = await Promise.all(ids.map((id) => getInvoice(config, id)));
      setSummaries(loaded.reverse());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load invoices');
    } finally {
      setLoading(false);
    }
  }, [config, walletAddress]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const makeHandlers = (summary: InvoiceSummary) => {
    const id = summary.invoice.id;
    const refresh = async () => {
      await loadInvoices();
      onRefresh?.();
    };

    return {
      onFund: async () => {
        try {
          await fundInvoice(config, walletAddress, id);
          await refresh();
          toast.success('Invoice funded');
        } catch (err) {
          toast.error(formatToastError(err, 'Failed to fund invoice'));
          throw err;
        }
      },
      onApprove: async () => {
        try {
          await approveInvoice(config, walletAddress, id);
          await refresh();
          toast.success('Invoice approved and funds released');
        } catch (err) {
          toast.error(formatToastError(err, 'Failed to approve invoice'));
          throw err;
        }
      },
      onCancel: async () => {
        try {
          await cancelInvoice(config, walletAddress, id);
          await refresh();
          toast.success('Invoice cancelled');
        } catch (err) {
          toast.error(formatToastError(err, 'Failed to cancel invoice'));
          throw err;
        }
      },
      onRaiseDispute: async (reason: string) => {
        try {
          await raiseDispute(config, walletAddress, id, reason);
          await refresh();
          toast.success('Dispute raised');
        } catch (err) {
          toast.error(formatToastError(err, 'Failed to raise dispute'));
          throw err;
        }
      },
      onResolveDispute: async (refundPct: number, resolution: string) => {
        try {
          await resolveDispute(config, walletAddress, id, refundPct, resolution);
          await refresh();
          toast.success('Dispute resolved');
        } catch (err) {
          toast.error(formatToastError(err, 'Failed to resolve dispute'));
          throw err;
        }
      },
      onRefund: async () => {
        try {
          await refundInvoice(config, walletAddress, id);
          await refresh();
          toast.success('Invoice refunded');
        } catch (err) {
          toast.error(formatToastError(err, 'Failed to refund invoice'));
          throw err;
        }
      },
      onApproveMilestone: async (index: number) => {
        try {
          await approveMilestone(config, walletAddress, id, index);
          await refresh();
          toast.success('Milestone approved');
        } catch (err) {
          toast.error(formatToastError(err, 'Failed to approve milestone'));
          throw err;
        }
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
    { value: InvoiceStatus.Refunded, label: 'Refunded' },
  ];

  return (
    <div className="view-panel">
      <div className="view-panel__header">
        <h2 className="view-panel__title">Invoices Sent to Me</h2>
        <span className="view-panel__count">
          {summaries.length} invoice{summaries.length !== 1 ? 's' : ''}
        </span>
      </div>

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
          <span className="empty-state__icon" aria-hidden="true">📬</span>
          <p>
            {statusFilter === 'all'
              ? 'No invoices have been sent to you yet.'
              : `No ${statusOptions.find((o) => o.value === statusFilter)?.label} invoices.`}
          </p>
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
                adminAddress={adminAddress}
                {...handlers}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
