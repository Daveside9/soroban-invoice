import type { InvoiceSummary } from '../types';
import { InvoiceStatus } from '../types';

export interface InvoiceFilterState {
  search: string;
  createdFrom: string;
  createdTo: string;
  dueFrom: string;
  dueTo: string;
}

export const emptyInvoiceFilters: InvoiceFilterState = {
  search: '',
  createdFrom: '',
  createdTo: '',
  dueFrom: '',
  dueTo: '',
};

export function hasInvoiceFilters(filters: InvoiceFilterState): boolean {
  return Object.values(filters).some(Boolean);
}

function formatDateInput(timestamp: bigint): string {
  return new Date(Number(timestamp) * 1000).toISOString().slice(0, 10);
}

function isInDateRange(date: string, from: string, to: string): boolean {
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

export function filterInvoiceSummaries(
  summaries: InvoiceSummary[],
  statusFilter: InvoiceStatus | 'all',
  filters: InvoiceFilterState
): InvoiceSummary[] {
  const search = filters.search.trim().toLowerCase();

  return summaries.filter(({ invoice }) => {
    if (statusFilter !== 'all' && invoice.status !== statusFilter) {
      return false;
    }

    if (search) {
      const searchable = [
        invoice.title,
        invoice.client,
        invoice.freelancer,
      ].join(' ').toLowerCase();

      if (!searchable.includes(search)) return false;
    }

    const createdDate = formatDateInput(invoice.createdAt);
    const dueDate = formatDateInput(invoice.dueDate);

    return (
      isInDateRange(createdDate, filters.createdFrom, filters.createdTo) &&
      isInDateRange(dueDate, filters.dueFrom, filters.dueTo)
    );
  });
}
