import React from 'react';
import { InvoiceStatus, InvoiceStatusLabel } from '../types';

interface StatusBadgeProps {
  status: InvoiceStatus;
  className?: string;
}

const statusVariant: Record<InvoiceStatus, string> = {
  [InvoiceStatus.Draft]: 'badge--gray',
  [InvoiceStatus.Funded]: 'badge--blue',
  [InvoiceStatus.InProgress]: 'badge--yellow',
  [InvoiceStatus.UnderReview]: 'badge--purple',
  [InvoiceStatus.Disputed]: 'badge--red',
  [InvoiceStatus.Completed]: 'badge--green',
  [InvoiceStatus.Cancelled]: 'badge--gray',
  [InvoiceStatus.Refunded]: 'badge--orange',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const variant = statusVariant[status] ?? 'badge--gray';
  const label = InvoiceStatusLabel[status] ?? 'Unknown';

  return (
    <span
      className={`status-badge ${variant} ${className}`}
      role="status"
      aria-label={`Invoice status: ${label}`}
    >
      {label}
    </span>
  );
};
