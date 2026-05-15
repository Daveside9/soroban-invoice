import { InvoiceStatusLabel, type InvoiceSummary } from '../types';
import { formatAmount } from './contract';

const CSV_HEADERS = ['ID', 'Title', 'Client', 'Amount', 'Status', 'Created', 'Due Date'];

function formatDate(timestamp: bigint): string {
  return new Date(Number(timestamp) * 1000).toISOString().slice(0, 10);
}

function escapeCsvCell(value: string): string {
  if (!/[",\n\r]/.test(value)) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

function buildInvoiceCsv(summaries: InvoiceSummary[]): string {
  const rows = [
    CSV_HEADERS,
    ...summaries.map(({ invoice }) => [
      invoice.id.toString(),
      invoice.title,
      invoice.client,
      formatAmount(invoice.totalAmount),
      InvoiceStatusLabel[invoice.status],
      formatDate(invoice.createdAt),
      formatDate(invoice.dueDate),
    ]),
  ];

  return `${rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`;
}

export function downloadInvoiceCsv(summaries: InvoiceSummary[]): void {
  const csv = buildInvoiceCsv(summaries);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);

  anchor.href = url;
  anchor.download = `invoice-history-${date}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
