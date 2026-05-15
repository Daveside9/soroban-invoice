import {
  isConnected,
  getPublicKey,
  signTransaction,
  requestAccess,
  getNetworkDetails,
} from '@stellar/freighter-api';

export interface FreighterNetwork {
  network: string;
  networkPassphrase: string;
}

export interface WalletNetworkCheckDetail {
  network: string | null;
  networkPassphrase: string | null;
  expectedNetworkPassphrase: string;
  mismatch: boolean;
}

export const WALLET_NETWORK_CHECK_EVENT = 'soroban-invoice:wallet-network-check';

function emitNetworkCheck(detail: WalletNetworkCheckDetail): void {
  window.dispatchEvent(
    new CustomEvent<WalletNetworkCheckDetail>(WALLET_NETWORK_CHECK_EVENT, {
      detail,
    })
  );
}

/**
 * Check whether Freighter extension is installed and accessible.
 */
export async function checkFreighterInstalled(): Promise<boolean> {
  try {
    return await isConnected();
  } catch {
    return false;
  }
}

/**
 * Request wallet access and return the public key.
 * Throws if the user rejects or Freighter is not installed.
 */
export async function connectWallet(): Promise<string> {
  const installed = await checkFreighterInstalled();
  if (!installed) {
    throw new Error(
      'Freighter wallet is not installed. Please install it from https://freighter.app'
    );
  }

  const publicKey = await requestAccess();
  if (!publicKey) {
    throw new Error('Freighter did not return a wallet address');
  }

  return publicKey;
}

/**
 * Get the currently connected wallet address without prompting.
 */
export async function getWalletAddress(): Promise<string | null> {
  try {
    const connected = await isConnected();
    if (!connected) return null;

    const publicKey = await getPublicKey();
    return publicKey || null;
  } catch {
    return null;
  }
}

/**
 * Get the current network from Freighter.
 */
export async function getWalletNetwork(): Promise<FreighterNetwork | null> {
  try {
    const result = await getNetworkDetails();
    return {
      network: result.network,
      networkPassphrase: result.networkPassphrase,
    };
  } catch {
    return null;
  }
}

export async function checkWalletNetwork(
  expectedNetworkPassphrase: string
): Promise<WalletNetworkCheckDetail> {
  const result = await getWalletNetwork();
  const detail = {
    network: result?.network ?? null,
    networkPassphrase: result?.networkPassphrase ?? null,
    expectedNetworkPassphrase,
    mismatch: result?.networkPassphrase !== expectedNetworkPassphrase,
  };

  emitNetworkCheck(detail);
  return detail;
}

export async function assertWalletNetworkMatches(
  expectedNetworkPassphrase: string
): Promise<void> {
  const detail = await checkWalletNetwork(expectedNetworkPassphrase);
  if (!detail.mismatch) return;

  throw new Error(
    'Freighter network does not match this app. Switch Freighter to the configured network before sending a transaction.'
  );
}

/**
 * Sign a Stellar transaction XDR using Freighter.
 */
export async function signTx(
  xdr: string,
  networkPassphrase: string,
  address: string
): Promise<string> {
  const result = await signTransaction(xdr, {
    networkPassphrase,
    accountToSign: address,
  });

  return result;
}
