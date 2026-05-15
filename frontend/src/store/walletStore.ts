import { create } from 'zustand';
import {
  checkWalletNetwork,
  connectWallet,
  getWalletAddress,
  getWalletNetwork,
  type WalletNetworkCheckDetail,
} from '../services/wallet';
import type { WalletState } from '../types';

interface WalletStore extends WalletState {
  connect: () => Promise<void>;
  disconnect: () => void;
  refreshAddress: () => Promise<void>;
  refreshNetwork: (expectedNetworkPassphrase: string) => Promise<void>;
  dismissNetworkWarning: () => void;
  applyNetworkCheck: (detail: WalletNetworkCheckDetail) => void;
}

export const useWalletStore = create<WalletStore>((set, get) => ({
  address: null,
  isConnected: false,
  isConnecting: false,
  network: null,
  networkPassphrase: null,
  expectedNetworkPassphrase: null,
  networkMismatch: false,
  networkWarningDismissed: false,
  error: null,

  connect: async () => {
    set({ isConnecting: true, error: null });
    try {
      const address = await connectWallet();
      const networkInfo = await getWalletNetwork();
      set({
        address,
        isConnected: true,
        isConnecting: false,
        network: networkInfo?.network ?? null,
        networkPassphrase: networkInfo?.networkPassphrase ?? null,
        error: null,
      });
    } catch (err) {
      set({
        isConnecting: false,
        error: err instanceof Error ? err.message : 'Failed to connect wallet',
      });
    }
  },

  disconnect: () => {
    set({
      address: null,
      isConnected: false,
      network: null,
      networkPassphrase: null,
      expectedNetworkPassphrase: null,
      networkMismatch: false,
      networkWarningDismissed: false,
      error: null,
    });
  },

  refreshAddress: async () => {
    const address = await getWalletAddress();
    if (address && address !== get().address) {
      const networkInfo = await getWalletNetwork();
      set({
        address,
        isConnected: true,
        network: networkInfo?.network ?? null,
        networkPassphrase: networkInfo?.networkPassphrase ?? null,
      });
    } else if (!address && get().isConnected) {
      set({
        address: null,
        isConnected: false,
        network: null,
        networkPassphrase: null,
        expectedNetworkPassphrase: null,
        networkMismatch: false,
        networkWarningDismissed: false,
      });
    }
  },

  refreshNetwork: async (expectedNetworkPassphrase) => {
    const detail = await checkWalletNetwork(expectedNetworkPassphrase);
    get().applyNetworkCheck(detail);
  },

  dismissNetworkWarning: () => {
    set({ networkWarningDismissed: true });
  },

  applyNetworkCheck: (detail) => {
    set({
      network: detail.network,
      networkPassphrase: detail.networkPassphrase,
      expectedNetworkPassphrase: detail.expectedNetworkPassphrase,
      networkMismatch: detail.mismatch,
      networkWarningDismissed: false,
    });
  },
}));
