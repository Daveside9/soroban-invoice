import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { InvoiceCard } from '../components/InvoiceCard';
import { getContractConfig, getInvoice } from '../services/contract';
import type { InvoiceSummary } from '../types';

interface SharedInvoiceViewProps {
  invoiceIdParam: string;
}

function parseInvoiceId(value: string): bigint | null {
  if (!/^\d+$/.test(value)) return null;

  try {
    return BigInt(value);
  } catch {
    return null;
  }
}

export const SharedInvoiceView: React.FC<SharedInvoiceViewProps> = ({
  invoiceIdParam,
}) => {
  const config = useMemo(() => getContractConfig(), []);
  const invoiceId = useMemo(
    () => parseInvoiceId(invoiceIdParam),
    [invoiceIdParam]
  );
  const [summary, setSummary] = useState<InvoiceSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInvoice = useCallback(async () => {
    setSummary(null);

    if (invoiceId === null) {
      setError('Invalid invoice link.');
      return;
    }

    if (!config.contractId) {
      setError('Set VITE_CONTRACT_ID in your .env to connect.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const loaded = await getInvoice(config, invoiceId);
      setSummary(loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load invoice.');
    } finally {
      setLoading(false);
    }
  }, [config, invoiceId]);

  useEffect(() => {
    loadInvoice();
  }, [loadInvoice]);

  return (
    <div className="dashboard shared-invoice">
      <header className="dashboard__header">
        <a className="dashboard__brand shared-invoice__brand" href="/">
          <span className="brand-icon" aria-hidden="true">⚡</span>
          <h1 className="brand-title">Soroban Invoice</h1>
          <span className="brand-tagline">Shared invoice view</span>
        </a>
        <a className="btn-outline" href="/">
          Open dashboard
        </a>
      </header>

      <main className="shared-invoice__content">
        <section className="shared-invoice__intro">
          <span className="section-title">Shared invoice</span>
          <h2>Invoice #{invoiceIdParam}</h2>
          <p>
            This public view loads invoice details directly from the contract and
            does not require a wallet connection.
          </p>
        </section>

        {loading ? (
          <div
            className="invoice-card invoice-card--skeleton"
            aria-label="Loading invoice"
          />
        ) : error ? (
          <div className="error-banner" role="alert">
            {error}
            <button className="btn-outline btn-sm" onClick={loadInvoice}>
              Retry
            </button>
          </div>
        ) : summary ? (
          <InvoiceCard summary={summary} walletAddress={null} readOnly />
        ) : null}
      </main>

      <footer className="dashboard__footer">
        <p>
          Built on{' '}
          <a
            href="https://stellar.org"
            target="_blank"
            rel="noopener noreferrer"
          >
            Stellar
          </a>
        </p>
      </footer>
    </div>
  );
};
