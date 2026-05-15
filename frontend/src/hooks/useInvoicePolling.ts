import { useEffect, useRef } from 'react';

const POLL_INTERVAL_MS = 15000;

export function useInvoicePolling(onPoll: () => void | Promise<void>): void {
  const onPollRef = useRef(onPoll);
  const isPollingRef = useRef(false);

  useEffect(() => {
    onPollRef.current = onPoll;
  }, [onPoll]);

  useEffect(() => {
    let intervalId: number | null = null;

    const poll = async () => {
      if (document.visibilityState !== 'visible' || isPollingRef.current) {
        return;
      }

      isPollingRef.current = true;
      try {
        await onPollRef.current();
      } finally {
        isPollingRef.current = false;
      }
    };

    const startPolling = () => {
      if (intervalId !== null) return;
      intervalId = window.setInterval(poll, POLL_INTERVAL_MS);
    };

    const stopPolling = () => {
      if (intervalId === null) return;
      window.clearInterval(intervalId);
      intervalId = null;
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void poll();
        startPolling();
      } else {
        stopPolling();
      }
    };

    if (document.visibilityState === 'visible') {
      startPolling();
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);
}
