import React, { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import type { ContractConfig, InvoiceActivityEntry } from '../types';
import { getInvoiceActivity, truncateAddress } from '../services/contract';

interface InvoiceActivityLogProps {
  config: ContractConfig;
  invoiceId: bigint;
  panelId: string;
}

export const InvoiceActivityLog: React.FC<InvoiceActivityLogProps> = ({
  config,
  invoiceId,
  panelId,
}) => {
  const [entries, setEntries] = useState<InvoiceActivityEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const activity = await getInvoiceActivity(config, invoiceId);
      setEntries(activity);
    } catch (err) {
      console.error('Failed to load invoice activity:', err);
      setError('Could not load invoice activity.');
    } finally {
      setLoading(false);
    }
  }, [config, invoiceId]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  return (
    <div id={panelId} className="activity-log">
      <div className="activity-log__header">
        <h4 className="activity-log__title">Activity Log</h4>
        <button
          className="btn-outline btn-sm"
          type="button"
          onClick={loadActivity}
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
            onClick={loadActivity}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="activity-log__loading" aria-busy="true">
          <span className="spinner" aria-hidden="true" />
          Loading activity
        </div>
      ) : entries.length > 0 ? (
        <ol className="activity-log__timeline" aria-label="Invoice status changes">
          {entries.map((entry) => (
            <li key={entry.id} className="activity-log__item">
              <span className="activity-log__marker" aria-hidden="true" />
              <div className="activity-log__content">
                <div className="activity-log__row">
                  <span className="activity-log__event">{entry.eventType}</span>
                  <time
                    className="activity-log__time"
                    dateTime={entry.timestamp}
                  >
                    {format(new Date(entry.timestamp), 'MMM d, yyyy HH:mm')}
                  </time>
                </div>
                <div className="activity-log__actor">
                  {entry.actorAddress
                    ? truncateAddress(entry.actorAddress)
                    : 'Contract event'}
                </div>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="activity-log__empty">No activity events found.</p>
      )}
    </div>
  );
};
