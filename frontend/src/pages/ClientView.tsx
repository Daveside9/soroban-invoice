import React, { useEffect, useState, useCallback } from 'react';
import type { ContractConfig, InvoiceSummary } from '../types';
import { InvoiceStatus } from '../types';
import {
  getClientInvoices,
  getInvoice,
  fundInvoice,
  getTokenAllowance,
  approveTokenAllowance,
  approveInvoice,
  approveMilestone,
  cancelInvoice,
  raiseDispute,
  resolveDispute,
  refundInvoice,
} from '../services/contract';
import { InvoiceCard } from '../components/InvoiceCard';

interface ClientViewProps {
  walletAddress: string;
  config: ContractConfig;
  onRefresh?: () => void;
}

type StatusFilter = 'all' | InvoiceStatus;
type FundApprovalStatus = 'checking' | 'needs-approval' | 'sufficient' | 'unknown';
type FundingStatus = 'checking' | 'approving' | 'approved' | 'funding';

export const ClientView: React.FC<ClientViewProps> = ({
  walletAddress,
  config,
  onRefresh,
}) => {
  const [summaries, setSummaries] = useState<InvoiceSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [error, setError] = useState<string | null>(null);
  const [fundApprovalStatuses, setFundApprovalStatuses] = useState<
    Record<string, FundApprovalStatus>
  >({});
  const [fundingStatuses, setFundingStatuses] = useState<
    Record<string, FundingStatus | null>
  >({});

  const adminAddress = import.meta.env.VITE_ADMIN_ADDRESS ?? '';

  const refreshFundApprovalStatuses = useCallback(async (items: InvoiceSummary[]) => {
    if (!config.contractId) return;

    const draftInvoices = items.filter(
      ({ invoice }) => invoice.status === InvoiceStatus.Draft
    );
    if (draftInvoices.length === 0) return;

    const checking = draftInvoices.reduce<Record<string, FundApprovalStatus>>(
      (acc, { invoice }) => {
        acc[invoice.id.toString()] = 'checking';
        return acc;
      },
      {}
    );
    setFundApprovalStatuses((prev) => ({ ...prev, ...checking }));

    const results = await Promise.all(
      draftInvoices.map(async ({ invoice }) => {
        const key = invoice.id.toString();
        try {
          const allowance = await getTokenAllowance(
            config,
            invoice.token,
            walletAddress,
            config.contractId
          );
          return [
            key,
            allowance >= invoice.totalAmount ? 'sufficient' : 'needs-approval',
          ] as const;
        } catch (err) {
          console.error(err);
          return [key, 'unknown'] as const;
        }
      })
    );

    setFundApprovalStatuses((prev) => ({
      ...prev,
      ...Object.fromEntries(results),
    }));
  }, [config, walletAddress]);

  const loadInvoices = useCallback(async () => {
    if (!config.contractId) return;
    setLoading(true);
    setError(null);
    try {
      const ids = await getClientInvoices(config, walletAddress);
      const loaded = await Promise.all(ids.map((id) => getInvoice(config, id)));
      const ordered = loaded.reverse();
      setSummaries(ordered);
      await refreshFundApprovalStatuses(ordered);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load invoices');
    } finally {
      setLoading(false);
    }
  }, [config, walletAddress, refreshFundApprovalStatuses]);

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
        const key = id.toString();
        try {
          setFundingStatuses((prev) => ({ ...prev, [key]: 'checking' }));
          const allowance = await getTokenAllowance(
            config,
            summary.invoice.token,
            walletAddress,
            config.contractId
          );

          if (allowance < summary.invoice.totalAmount) {
            setFundApprovalStatuses((prev) => ({ ...prev, [key]: 'needs-approval' }));
            setFundingStatuses((prev) => ({ ...prev, [key]: 'approving' }));
            await approveTokenAllowance(
              config,
              walletAddress,
              summary.invoice.token,
              config.contractId,
              summary.invoice.totalAmount
            );
            setFundApprovalStatuses((prev) => ({ ...prev, [key]: 'sufficient' }));
            setFundingStatuses((prev) => ({ ...prev, [key]: 'approved' }));
            await new Promise((resolve) => setTimeout(resolve, 700));
          } else {
            setFundApprovalStatuses((prev) => ({ ...prev, [key]: 'sufficient' }));
          }

          setFundingStatuses((prev) => ({ ...prev, [key]: 'funding' }));
          await fundInvoice(config, walletAddress, id);
          await refresh();
        } finally {
          setFundingStatuses((prev) => ({ ...prev, [key]: null }));
        }
      },
      onApprove: async () => {
        await approveInvoice(config, walletAddress, id);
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
      onResolveDispute: async (refundPct: number, resolution: string) => {
        await resolveDispute(config, walletAddress, id, refundPct, resolution);
        await refresh();
      },
      onRefund: async () => {
        await refundInvoice(config, walletAddress, id);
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
                fundApprovalStatus={
                  fundApprovalStatuses[summary.invoice.id.toString()] ?? 'unknown'
                }
                fundingStatus={fundingStatuses[summary.invoice.id.toString()] ?? null}
                {...handlers}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
