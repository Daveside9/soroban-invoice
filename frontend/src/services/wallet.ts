import {
  isConnected,
  getAddress,
  signTransaction,
  requestAccess,
  getNetwork,
} from '@stellar/freighter-api';

export interface FreighterNetwork {
  network: string;
  networkPassphrase: string;
}

/**
 * Check whether Freighter extension is installed and accessible.
 */
export async function checkFreighterInstalled(): Promise<boolean> {
  try {
    const result = await isConnected();
    return result.isConnected;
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

  const accessResult = await requestAccess();
  if (accessResult.error) {
    throw new Error(accessResult.error);
  }

  const addressResult = await getAddress();
  if (addressResult.error) {
    throw new Error(addressResult.error);
  }

  return addressResult.address;
}

/**
 * Get the currently connected wallet address without prompting.
 */
export async function getWalletAddress(): Promise<string | null> {
  try {
    const connected = await isConnected();
    if (!connected.isConnected) return null;

    const result = await getAddress();
    if (result.error) return null;
    return result.address;
  } catch {
    return null;
  }
}

/**
 * Get the current network from Freighter.
 */
export async function getWalletNetwork(): Promise<FreighterNetwork | null> {
  try {
    const result = await getNetwork();
    if (result.error) return null;
    return {
      network: result.network,
      networkPassphrase: result.networkPassphrase,
    };
  } catch {
    return null;
  }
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
    address,
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.signedTxXdr;
}
