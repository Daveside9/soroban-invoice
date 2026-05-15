import React from 'react';
import type { InvoiceFilterState } from '../services/invoiceFilters';
import { hasInvoiceFilters } from '../services/invoiceFilters';

interface InvoiceFiltersProps {
  idPrefix: string;
  filters: InvoiceFilterState;
  onChange: (filters: InvoiceFilterState) => void;
  onClear: () => void;
  resultCount: number;
  totalCount: number;
}

export const InvoiceFilters: React.FC<InvoiceFiltersProps> = ({
  idPrefix,
  filters,
  onChange,
  onClear,
  resultCount,
  totalCount,
}) => {
  const updateFilter = (key: keyof InvoiceFilterState, value: string) => {
    onChange({ ...filters, [key]: value });
  };
  const hasFilters = hasInvoiceFilters(filters);

  return (
    <section className="invoice-filter-panel" aria-label="Invoice search and date filters">
      <div className="invoice-filter-panel__grid">
        <label className="invoice-filter-field" htmlFor={`${idPrefix}-search`}>
          <span className="invoice-filter-label">Search</span>
          <input
            id={`${idPrefix}-search`}
            className="form-input"
            type="search"
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            placeholder="Title, client, or freelancer"
          />
        </label>
        <label className="invoice-filter-field" htmlFor={`${idPrefix}-created-from`}>
          <span className="invoice-filter-label">Created From</span>
          <input
            id={`${idPrefix}-created-from`}
            className="form-input"
            type="date"
            value={filters.createdFrom}
            onChange={(e) => updateFilter('createdFrom', e.target.value)}
          />
        </label>
        <label className="invoice-filter-field" htmlFor={`${idPrefix}-created-to`}>
          <span className="invoice-filter-label">Created To</span>
          <input
            id={`${idPrefix}-created-to`}
            className="form-input"
            type="date"
            value={filters.createdTo}
            onChange={(e) => updateFilter('createdTo', e.target.value)}
          />
        </label>
        <label className="invoice-filter-field" htmlFor={`${idPrefix}-due-from`}>
          <span className="invoice-filter-label">Due From</span>
          <input
            id={`${idPrefix}-due-from`}
            className="form-input"
            type="date"
            value={filters.dueFrom}
            onChange={(e) => updateFilter('dueFrom', e.target.value)}
          />
        </label>
        <label className="invoice-filter-field" htmlFor={`${idPrefix}-due-to`}>
          <span className="invoice-filter-label">Due To</span>
          <input
            id={`${idPrefix}-due-to`}
            className="form-input"
            type="date"
            value={filters.dueTo}
            onChange={(e) => updateFilter('dueTo', e.target.value)}
          />
        </label>
      </div>
      <div className="invoice-filter-panel__footer">
        <span className="invoice-filter-results">
          {resultCount} of {totalCount} invoice{totalCount === 1 ? '' : 's'}
        </span>
        <button
          className="btn-outline btn-sm"
          type="button"
          onClick={onClear}
          disabled={!hasFilters}
        >
          Clear Filters
        </button>
      </div>
    </section>
  );
};
