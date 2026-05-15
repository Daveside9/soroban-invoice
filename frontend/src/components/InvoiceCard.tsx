import React, { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import type { InvoiceSummary } from '../types';
import { InvoiceStatus } from '../types';
import { StatusBadge } from './StatusBadge';
import { MilestoneList } from './MilestoneList';
import { formatAmount, truncateAddress } from '../services/contract';

interface InvoiceCardProps {
  summary: InvoiceSummary;
  walletAddress: string | null;
  adminAddress?: string;
  onFund?: () => Promise<void>;
  onStartWork?: () => Promise<void>;
  onSubmitWork?: () => Promise<void>;
  onApprove?: () => Promise<void>;
  onCancel?: () => Promise<void>;
  onRaiseDispute?: (reason: string) => Promise<void>;
  onResolveDispute?: (refundPct: number, resolution: string) => Promise<void>;
  onRefund?: () => Promise<void>;
  onSubmitMilestone?: (index: number) => Promise<void>;
  onApproveMilestone?: (index: number) => Promise<void>;
  readOnly?: boolean;
}

export const InvoiceCard: React.FC<InvoiceCardProps> = ({
  summary,
  walletAddress,
  adminAddress,
  onFund,
  onStartWork,
  onSubmitWork,
  onApprove,
  onCancel,
  onRaiseDispute,
  onResolveDispute,
  onRefund,
  onSubmitMilestone,
  onApproveMilestone,
  readOnly = false,
}) => {
  const { invoice, dispute } = summary;
  const [loading, setLoading] = useState<string | null>(null);
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [showResolveForm, setShowResolveForm] = useState(false);
  const [refundPct, setRefundPct] = useState(50);
  const [resolution, setResolution] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const linkCopiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isFreelancer = walletAddress === invoice.freelancer;
  const isClient = walletAddress === invoice.client;
  const isAdmin = walletAddress === adminAddress;

  const progress =
    invoice.totalAmount > 0n
      ? Number((invoice.releasedAmount * 100n) / invoice.totalAmount)
      : 0;

  const dueDate = new Date(Number(invoice.dueDate) * 1000);
  const isOverdue = dueDate < new Date() && invoice.status !== InvoiceStatus.Completed;
  const invoiceShareUrl =
    typeof window === 'undefined'
      ? `/invoice/${invoice.id.toString()}`
      : new URL(`/invoice/${invoice.id.toString()}`, window.location.origin).toString();

  useEffect(() => {
    return () => {
      if (linkCopiedTimer.current) {
        clearTimeout(linkCopiedTimer.current);
      }
    };
  }, []);

  const wrap = async (key: string, fn: () => Promise<void>) => {
    setLoading(key);
    try {
      await fn();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(null);
    }
  };

  const handleRaiseDispute = async () => {
    if (!disputeReason.trim() || !onRaiseDispute) return;
    await wrap('dispute', () => onRaiseDispute(disputeReason));
    setShowDisputeForm(false);
    setDisputeReason('');
  };

  const handleResolveDispute = async () => {
    if (!resolution.trim() || !onResolveDispute) return;
    await wrap('resolve', () => onResolveDispute(refundPct, resolution));
    setShowResolveForm(false);
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(invoiceShareUrl);
      setLinkCopied(true);

      if (linkCopiedTimer.current) {
        clearTimeout(linkCopiedTimer.current);
      }

      linkCopiedTimer.current = setTimeout(() => {
        setLinkCopied(false);
      }, 1600);
    } catch (err) {
      console.error('Failed to copy invoice share link:', err);
    }
  };

  return (
    <article className="invoice-card" aria-label={`Invoice: ${invoice.title}`}>
      {/* Header */}
      <div className="invoice-card__header">
        <div className="invoice-card__title-row">
          <h3 className="invoice-card__title">
            #{invoice.id.toString()} — {invoice.title}
          </h3>
          <div className="invoice-card__header-actions">
            <StatusBadge status={invoice.status} />
            <button
              className="btn-outline btn-sm"
              type="button"
              onClick={handleCopyShareLink}
              aria-label={`Copy share link for invoice ${invoice.id.toString()}`}
            >
              {linkCopied ? 'Copied' : 'Copy link'}
            </button>
          </div>
        </div>
        <p className="invoice-card__description">{invoice.description}</p>
      </div>

      {/* Stats */}
      <div className="invoice-card__stats">
        <div className="stat-item">
          <span className="stat-label">Total</span>
          <span className="stat-value">{formatAmount(invoice.totalAmount)} USDC</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Funded</span>
          <span className="stat-value">{formatAmount(invoice.fundedAmount)} USDC</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Released</span>
          <span className="stat-value">{formatAmount(invoice.releasedAmount)} USDC</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Due</span>
          <span className={`stat-value ${isOverdue ? 'stat-value--overdue' : ''}`}>
            {format(dueDate, 'MMM d, yyyy')}
            {isOverdue && ' (Overdue)'}
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="progress-bar" aria-label={`${progress}% released`}>
        <div
          className="progress-bar__fill"
          style={{ width: `${progress}%` }}
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
      <span className="progress-label">{progress}% released</span>

      {/* Parties */}
      <div className="invoice-card__parties">
        <div className="party">
          <span className="party-label">Freelancer</span>
          <span
            className="party-address"
            title={invoice.freelancer}
            onClick={() => navigator.clipboard?.writeText(invoice.freelancer)}
            role="button"
            tabIndex={0}
            aria-label={`Copy freelancer address: ${invoice.freelancer}`}
            onKeyDown={(e) => e.key === 'Enter' && navigator.clipboard?.writeText(invoice.freelancer)}
          >
            {truncateAddress(invoice.freelancer)}
            {isFreelancer && <span className="party-you"> (you)</span>}
          </span>
        </div>
        <div className="party">
          <span className="party-label">Client</span>
          <span
            className="party-address"
            title={invoice.client}
            onClick={() => navigator.clipboard?.writeText(invoice.client)}
            role="button"
            tabIndex={0}
            aria-label={`Copy client address: ${invoice.client}`}
            onKeyDown={(e) => e.key === 'Enter' && navigator.clipboard?.writeText(invoice.client)}
          >
            {truncateAddress(invoice.client)}
            {isClient && <span className="party-you"> (you)</span>}
          </span>
        </div>
      </div>

      {/* Milestones (expandable) */}
      {invoice.milestoneCount > 0 && (
        <div className="invoice-card__milestones">
          <button
            className="btn-outline btn-sm milestone-toggle"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
          >
            {expanded ? '▲' : '▼'} {invoice.milestoneCount} Milestone
            {invoice.milestoneCount !== 1 ? 's' : ''}
          </button>
          {expanded && (
            <MilestoneList
              summary={summary}
              walletAddress={walletAddress}
              onSubmitMilestone={onSubmitMilestone}
              onApproveMilestone={onApproveMilestone}
              readOnly={readOnly}
            />
          )}
        </div>
      )}

      {/* Dispute info */}
      {dispute && (
        <div className="dispute-panel">
          <h4 className="dispute-panel__title">
            {dispute.resolved ? '✓ Dispute Resolved' : '⚠ Dispute Active'}
          </h4>
          <p className="dispute-panel__reason">
            <strong>Reason:</strong> {dispute.reason}
          </p>
          {dispute.resolved && (
            <>
              <p className="dispute-panel__resolution">
                <strong>Resolution:</strong> {dispute.resolution}
              </p>
              <p className="dispute-panel__refund">
                <strong>Refund:</strong> {dispute.refundPct}% to client
              </p>
            </>
          )}
        </div>
      )}

      {/* Actions */}
      {!readOnly && (
        <div className="invoice-card__actions">
        {/* Client actions */}
        {isClient && invoice.status === InvoiceStatus.Draft && onFund && (
          <button
            className="btn-primary"
            onClick={() => wrap('fund', onFund)}
            disabled={loading === 'fund'}
          >
            {loading === 'fund' ? 'Funding…' : 'Fund Invoice'}
          </button>
        )}
        {isClient && invoice.status === InvoiceStatus.UnderReview && onApprove && (
          <button
            className="btn-success"
            onClick={() => wrap('approve', onApprove)}
            disabled={loading === 'approve'}
          >
            {loading === 'approve' ? 'Approving…' : 'Approve & Release'}
          </button>
        )}
        {isClient &&
          (invoice.status === InvoiceStatus.Draft) &&
          onCancel && (
            <button
              className="btn-danger"
              onClick={() => wrap('cancel', onCancel)}
              disabled={loading === 'cancel'}
            >
              {loading === 'cancel' ? 'Cancelling…' : 'Cancel'}
            </button>
          )}

        {/* Freelancer actions */}
        {isFreelancer && invoice.status === InvoiceStatus.Funded && onStartWork && (
          <button
            className="btn-primary"
            onClick={() => wrap('start', onStartWork)}
            disabled={loading === 'start'}
          >
            {loading === 'start' ? 'Starting…' : 'Start Work'}
          </button>
        )}
        {isFreelancer && invoice.status === InvoiceStatus.InProgress && onSubmitWork && (
          <button
            className="btn-secondary"
            onClick={() => wrap('submit', onSubmitWork)}
            disabled={loading === 'submit'}
          >
            {loading === 'submit' ? 'Submitting…' : 'Submit Work'}
          </button>
        )}
        {isFreelancer &&
          invoice.status === InvoiceStatus.Draft &&
          onCancel && (
            <button
              className="btn-danger"
              onClick={() => wrap('cancel', onCancel)}
              disabled={loading === 'cancel'}
            >
              {loading === 'cancel' ? 'Cancelling…' : 'Cancel'}
            </button>
          )}

        {/* Raise dispute — either party */}
        {(isFreelancer || isClient) &&
          (invoice.status === InvoiceStatus.Funded ||
            invoice.status === InvoiceStatus.InProgress ||
            invoice.status === InvoiceStatus.UnderReview) &&
          !dispute &&
          onRaiseDispute && (
            <button
              className="btn-danger btn-outline"
              onClick={() => setShowDisputeForm(!showDisputeForm)}
            >
              Raise Dispute
            </button>
          )}

        {/* Admin actions */}
        {isAdmin && invoice.status === InvoiceStatus.Disputed && onResolveDispute && (
          <button
            className="btn-secondary"
            onClick={() => setShowResolveForm(!showResolveForm)}
          >
            Resolve Dispute
          </button>
        )}
        {isAdmin &&
          (invoice.status === InvoiceStatus.Funded ||
            invoice.status === InvoiceStatus.InProgress) &&
          onRefund && (
            <button
              className="btn-outline"
              onClick={() => wrap('refund', onRefund)}
              disabled={loading === 'refund'}
            >
              {loading === 'refund' ? 'Refunding…' : 'Refund to Client'}
            </button>
          )}
        </div>
      )}

      {/* Dispute form */}
      {!readOnly && showDisputeForm && (
        <div className="dispute-form">
          <label htmlFor={`dispute-reason-${invoice.id}`} className="form-label">
            Reason for dispute
          </label>
          <textarea
            id={`dispute-reason-${invoice.id}`}
            className="form-textarea"
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
            placeholder="Describe the issue in detail…"
            rows={3}
          />
          <div className="dispute-form__actions">
            <button
              className="btn-danger"
              onClick={handleRaiseDispute}
              disabled={!disputeReason.trim() || loading === 'dispute'}
            >
              {loading === 'dispute' ? 'Submitting…' : 'Submit Dispute'}
            </button>
            <button
              className="btn-outline"
              onClick={() => setShowDisputeForm(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Resolve dispute form */}
      {!readOnly && showResolveForm && (
        <div className="dispute-form">
          <label htmlFor={`refund-pct-${invoice.id}`} className="form-label">
            Refund percentage to client: {refundPct}%
          </label>
          <input
            id={`refund-pct-${invoice.id}`}
            type="range"
            min={0}
            max={100}
            value={refundPct}
            onChange={(e) => setRefundPct(Number(e.target.value))}
            className="form-range"
          />
          <div className="refund-split">
            <span>Client: {refundPct}%</span>
            <span>Freelancer: {100 - refundPct}%</span>
          </div>
          <label htmlFor={`resolution-${invoice.id}`} className="form-label">
            Resolution notes
          </label>
          <textarea
            id={`resolution-${invoice.id}`}
            className="form-textarea"
            value={resolution}
            onChange={(e) => setResolution(e.target.value)}
            placeholder="Explain the resolution decision…"
            rows={3}
          />
          <div className="dispute-form__actions">
            <button
              className="btn-success"
              onClick={handleResolveDispute}
              disabled={!resolution.trim() || loading === 'resolve'}
            >
              {loading === 'resolve' ? 'Resolving…' : 'Resolve Dispute'}
            </button>
            <button
              className="btn-outline"
              onClick={() => setShowResolveForm(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </article>
  );
};
