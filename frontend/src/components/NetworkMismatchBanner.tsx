import React, { useEffect } from 'react';
import { useWalletStore } from '../store/walletStore';
import {
  WALLET_NETWORK_CHECK_EVENT,
  type WalletNetworkCheckDetail,
} from '../services/wallet';

interface NetworkMismatchBannerProps {
  expectedNetworkPassphrase: string;
}

export const NetworkMismatchBanner: React.FC<NetworkMismatchBannerProps> = ({
  expectedNetworkPassphrase,
}) => {
  const {
    isConnected,
    network,
    networkMismatch,
    networkWarningDismissed,
    refreshNetwork,
    dismissNetworkWarning,
    applyNetworkCheck,
  } = useWalletStore();

  useEffect(() => {
    if (!isConnected) return;
    void refreshNetwork(expectedNetworkPassphrase);
  }, [expectedNetworkPassphrase, isConnected, refreshNetwork]);

  useEffect(() => {
    const handleNetworkCheck = (event: Event) => {
      applyNetworkCheck(
        (event as CustomEvent<WalletNetworkCheckDetail>).detail
      );
    };

    window.addEventListener(WALLET_NETWORK_CHECK_EVENT, handleNetworkCheck);
    return () => {
      window.removeEventListener(WALLET_NETWORK_CHECK_EVENT, handleNetworkCheck);
    };
  }, [applyNetworkCheck]);

  if (!isConnected || !networkMismatch || networkWarningDismissed) {
    return null;
  }

  return (
    <section className="network-warning" role="alert" aria-live="polite">
      <div className="network-warning__content">
        <strong>Wallet network mismatch</strong>
        <span>
          Freighter is connected to {network ?? 'an unknown network'}. Switch
          Freighter to the network that matches this app before sending a
          transaction.
        </span>
      </div>
      <div className="network-warning__actions">
        <button
          type="button"
          className="btn-outline btn-sm"
          onClick={() => refreshNetwork(expectedNetworkPassphrase)}
        >
          Check Again
        </button>
        <button
          type="button"
          className="btn-outline btn-sm"
          onClick={dismissNetworkWarning}
        >
          Dismiss
        </button>
      </div>
    </section>
  );
};
