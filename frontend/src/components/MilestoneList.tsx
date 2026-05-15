import React, { useState } from 'react';
import type { Milestone, InvoiceSummary } from '../types';
import { InvoiceStatus } from '../types';
import { formatAmount } from '../services/contract';

interface MilestoneListProps {
  summary: InvoiceSummary;
  walletAddress: string | null;
  onSubmitMilestone?: (index: number) => Promise<void>;
  onApproveMilestone?: (index: number) => Promise<void>;
  readOnly?: boolean;
}

export const MilestoneList: React.FC<MilestoneListProps> = ({
  summary,
  walletAddress,
  onSubmitMilestone,
  onApproveMilestone,
  readOnly = false,
}) => {
  const { invoice, milestones } = summary;
  const [loadingIndex, setLoadingIndex] = useState<number | null>(null);

  const isFreelancer = walletAddress === invoice.freelancer;
  const isClient = walletAddress === invoice.client;

  const canSubmit =
    !readOnly &&
    Boolean(onSubmitMilestone) &&
    isFreelancer &&
    (invoice.status === InvoiceStatus.InProgress ||
      invoice.status === InvoiceStatus.Funded);

  const canApprove =
    !readOnly &&
    Boolean(onApproveMilestone) &&
    isClient &&
    (invoice.status === InvoiceStatus.InProgress ||
      invoice.status === InvoiceStatus.Funded ||
      invoice.status === InvoiceStatus.UnderReview);

  const handleSubmit = async (index: number) => {
    if (!onSubmitMilestone) return;
    setLoadingIndex(index);
    try {
      await onSubmitMilestone(index);
    } finally {
      setLoadingIndex(null);
    }
  };

  const handleApprove = async (index: number) => {
    if (!onApproveMilestone) return;
    setLoadingIndex(index);
    try {
      await onApproveMilestone(index);
    } finally {
      setLoadingIndex(null);
    }
  };

  if (milestones.length === 0) return null;

  return (
    <div className="milestone-list" aria-label="Milestones">
      <h4 className="milestone-list__title">
        Milestones ({milestones.length})
      </h4>
      <ul className="milestone-list__items">
        {milestones.map((m: Milestone) => (
          <li key={m.index} className={`milestone-item ${m.approved ? 'milestone-item--approved' : ''}`}>
            <div className="milestone-item__info">
              <span className="milestone-item__index">#{m.index + 1}</span>
              <span className="milestone-item__title">{m.title}</span>
              <span className="milestone-item__amount">
                {formatAmount(m.amount)} USDC
              </span>
            </div>

            <div className="milestone-item__status">
              {m.approved ? (
                <span className="milestone-badge milestone-badge--approved">
                  ✓ Approved
                </span>
              ) : m.submitted ? (
                <span className="milestone-badge milestone-badge--submitted">
                  Submitted
                </span>
              ) : (
                <span className="milestone-badge milestone-badge--pending">
                  Pending
                </span>
              )}
            </div>

            <div className="milestone-item__actions">
              {canSubmit && !m.submitted && !m.approved && (
                <button
                  className="btn-secondary btn-sm"
                  onClick={() => handleSubmit(m.index)}
                  disabled={loadingIndex === m.index}
                  aria-label={`Submit milestone ${m.index + 1}`}
                >
                  {loadingIndex === m.index ? 'Submitting…' : 'Submit'}
                </button>
              )}
              {canApprove && m.submitted && !m.approved && (
                <button
                  className="btn-success btn-sm"
                  onClick={() => handleApprove(m.index)}
                  disabled={loadingIndex === m.index}
                  aria-label={`Approve milestone ${m.index + 1}`}
                >
                  {loadingIndex === m.index ? 'Approving…' : 'Approve'}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};
