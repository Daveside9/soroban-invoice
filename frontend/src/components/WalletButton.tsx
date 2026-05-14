import React from 'react';
import { useWalletStore } from '../store/walletStore';
import { truncateAddress } from '../services/contract';

export const WalletButton: React.FC = () => {
  const { address, isConnected, isConnecting, error, connect, disconnect } =
    useWalletStore();

  if (isConnected && address) {
    return (
      <div className="wallet-connected">
        <span className="wallet-address" title={address}>
          <span className="wallet-dot" aria-hidden="true" />
          {truncateAddress(address)}
        </span>
        <button
          className="btn-outline btn-sm"
          onClick={disconnect}
          aria-label="Disconnect wallet"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div className="wallet-connect-wrapper">
      {error && (
        <span className="wallet-error" role="alert">
          {error}
        </span>
      )}
      <button
        className="btn-primary"
        onClick={connect}
        disabled={isConnecting}
        aria-busy={isConnecting}
        aria-label="Connect Freighter wallet"
      >
        {isConnecting ? (
          <>
            <span className="spinner" aria-hidden="true" />
            Connecting…
          </>
        ) : (
          'Connect Wallet'
        )}
      </button>
    </div>
  );
};
