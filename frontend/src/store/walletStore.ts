import { create } from 'zustand';
import { connectWallet, getWalletAddress, getWalletNetwork } from '../services/wallet';
import type { WalletState } from '../types';

interface WalletStore extends WalletState {
  connect: () => Promise<void>;
  disconnect: () => void;
  refreshAddress: () => Promise<void>;
}

export const useWalletStore = create<WalletStore>((set, get) => ({
  address: null,
  isConnected: false,
  isConnecting: false,
  network: null,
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
      });
    } else if (!address && get().isConnected) {
      set({ address: null, isConnected: false, network: null });
    }
  },
}));
