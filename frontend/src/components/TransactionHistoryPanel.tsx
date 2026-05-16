import React, { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import type { ContractConfig, TransactionHistoryEntry } from '../types';
import {
  formatAmount,
  getStellarExpertTxUrl,
  getTransactionHistory,
  truncateAddress,
} from '../services/contract';

interface TransactionHistoryPanelProps {
  config: ContractConfig;
  walletAddress: string;
}

export const TransactionHistoryPanel: React.FC<TransactionHistoryPanelProps> = ({
  config,
  walletAddress,
}) => {
  const [history, setHistory] = useState<TransactionHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    if (!config.contractId || !walletAddress) {
      setHistory([]);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const entries = await getTransactionHistory(config, walletAddress);
      setHistory(entries);
    } catch (err) {
      console.error('Failed to load transaction history:', err);
      setError('Could not load transaction history.');
    } finally {
      setLoading(false);
    }
  }, [config, walletAddress]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <section className="transaction-history" aria-label="Transaction history">
      <div className="transaction-history__header">
        <div>
          <h2 className="section-title">Transaction History</h2>
          <p className="transaction-history__subtitle">
            Last 20 contract events for this wallet
          </p>
        </div>
        <button
          className="btn-outline btn-sm"
          type="button"
          onClick={loadHistory}
          disabled={loading}
        >
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button
            className="btn-outline btn-sm"
            type="button"
            onClick={loadHistory}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="transaction-history__table-wrap" aria-busy="true">
          <div className="transaction-history__skeleton" aria-hidden="true" />
          <div className="transaction-history__skeleton" aria-hidden="true" />
          <div className="transaction-history__skeleton" aria-hidden="true" />
        </div>
      ) : history.length > 0 ? (
        <div className="transaction-history__table-wrap">
          <table className="transaction-history__table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Event</th>
                <th scope="col">Invoice</th>
                <th scope="col">Amount</th>
                <th scope="col">Transaction</th>
              </tr>
            </thead>
            <tbody>
              {history.map((entry) => (
                <tr key={entry.id}>
                  <td>{format(new Date(entry.date), 'MMM d, yyyy HH:mm')}</td>
                  <td>{entry.eventType}</td>
                  <td>
                    {entry.invoiceId !== null
                      ? `#${entry.invoiceId.toString()}`
                      : '-'}
                  </td>
                  <td>
                    {entry.amount !== null
                      ? `${formatAmount(entry.amount)} USDC`
                      : '-'}
                  </td>
                  <td>
                    <a
                      href={getStellarExpertTxUrl(config, entry.txHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transaction-history__tx"
                      title={entry.txHash}
                    >
                      {truncateAddress(entry.txHash, 6)}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state transaction-history__empty">
          <p>No transaction history for this wallet yet.</p>
        </div>
      )}
    </section>
  );
};
