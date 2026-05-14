import {
  Contract,
  Networks,
  SorobanRpc,
  TransactionBuilder,
  BASE_FEE,
  xdr,
  nativeToScVal,
  scValToNative,
  Address,
} from '@stellar/stellar-sdk';
import { signTx } from './wallet';
import type {
  ContractConfig,
  Invoice,
  InvoiceSummary,
  Milestone,
  Dispute,
  PlatformStats,
  MilestoneForm,
} from '../types';
import { InvoiceStatus } from '../types';

// ── Helpers ───────────────────────────────────────────────────────────────────

function getServer(config: ContractConfig): SorobanRpc.Server {
  return new SorobanRpc.Server(config.rpcUrl, { allowHttp: false });
}

function getContract(config: ContractConfig): Contract {
  return new Contract(config.contractId);
}

async function buildAndSubmit(
  config: ContractConfig,
  walletAddress: string,
  operation: xdr.Operation
): Promise<SorobanRpc.Api.GetSuccessfulTransactionResponse> {
  const server = getServer(config);
  const account = await server.getAccount(walletAddress);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: config.networkPassphrase,
  })
    .addOperation(operation)
    .setTimeout(30)
    .build();

  // Simulate first to get footprint
  const simResult = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(simResult)) {
    throw new Error(`Simulation failed: ${simResult.error}`);
  }

  const preparedTx = SorobanRpc.assembleTransaction(tx, simResult).build();
  const signedXdr = await signTx(
    preparedTx.toXDR(),
    config.networkPassphrase,
    walletAddress
  );

  const submitResult = await server.sendTransaction(
    TransactionBuilder.fromXDR(signedXdr, config.networkPassphrase)
  );

  if (submitResult.status === 'ERROR') {
    throw new Error(`Transaction failed: ${submitResult.errorResult?.toXDR()}`);
  }

  // Poll for result
  let getResult = await server.getTransaction(submitResult.hash);
  let attempts = 0;
  while (
    getResult.status === SorobanRpc.Api.GetTransactionStatus.NOT_FOUND &&
    attempts < 30
  ) {
    await new Promise((r) => setTimeout(r, 1000));
    getResult = await server.getTransaction(submitResult.hash);
    attempts++;
  }

  if (getResult.status !== SorobanRpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction did not succeed: ${getResult.status}`);
  }

  return getResult as SorobanRpc.Api.GetSuccessfulTransactionResponse;
}

async function simulateAndRead<T>(
  config: ContractConfig,
  operation: xdr.Operation,
  parse: (val: xdr.ScVal) => T
): Promise<T> {
  const server = getServer(config);
  // Use a dummy account for read-only simulations
  const dummyAccount = {
    accountId: () => 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN',
    sequenceNumber: () => '0',
    incrementSequenceNumber: () => {},
  };

  const tx = new TransactionBuilder(dummyAccount as never, {
    fee: BASE_FEE,
    networkPassphrase: config.networkPassphrase,
  })
    .addOperation(operation)
    .setTimeout(30)
    .build();

  const simResult = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(simResult)) {
    throw new Error(`Simulation failed: ${simResult.error}`);
  }

  const returnVal = (simResult as SorobanRpc.Api.SimulateTransactionSuccessResponse)
    .result?.retval;
  if (!returnVal) {
    throw new Error('No return value from simulation');
  }

  return parse(returnVal);
}

// ── ScVal Parsers ─────────────────────────────────────────────────────────────

function parseInvoice(val: xdr.ScVal): Invoice {
  const native = scValToNative(val) as Record<string, unknown>;
  return {
    id: BigInt(native.id as string | number),
    freelancer: native.freelancer as string,
    client: native.client as string,
    token: native.token as string,
    title: native.title as string,
    description: native.description as string,
    totalAmount: BigInt(native.total_amount as string | number),
    fundedAmount: BigInt(native.funded_amount as string | number),
    releasedAmount: BigInt(native.released_amount as string | number),
    status: (native.status as { tag: string }).tag
      ? statusFromTag((native.status as { tag: string }).tag)
      : (native.status as number),
    createdAt: BigInt(native.created_at as string | number),
    dueDate: BigInt(native.due_date as string | number),
    milestoneCount: Number(native.milestone_count),
  };
}

function statusFromTag(tag: string): InvoiceStatus {
  const map: Record<string, InvoiceStatus> = {
    Draft: InvoiceStatus.Draft,
    Funded: InvoiceStatus.Funded,
    InProgress: InvoiceStatus.InProgress,
    UnderReview: InvoiceStatus.UnderReview,
    Disputed: InvoiceStatus.Disputed,
    Completed: InvoiceStatus.Completed,
    Cancelled: InvoiceStatus.Cancelled,
    Refunded: InvoiceStatus.Refunded,
  };
  return map[tag] ?? InvoiceStatus.Draft;
}

function parseMilestone(val: xdr.ScVal): Milestone {
  const native = scValToNative(val) as Record<string, unknown>;
  return {
    invoiceId: BigInt(native.invoice_id as string | number),
    index: Number(native.index),
    title: native.title as string,
    amount: BigInt(native.amount as string | number),
    released: Boolean(native.released),
    submitted: Boolean(native.submitted),
    approved: Boolean(native.approved),
  };
}

function parseDispute(val: xdr.ScVal): Dispute | null {
  const native = scValToNative(val);
  if (native === null || native === undefined) return null;
  const d = native as Record<string, unknown>;
  return {
    invoiceId: BigInt(d.invoice_id as string | number),
    raisedBy: d.raised_by as string,
    reason: d.reason as string,
    raisedAt: BigInt(d.raised_at as string | number),
    resolved: Boolean(d.resolved),
    resolution: d.resolution as string,
    refundPct: Number(d.refund_pct),
  };
}

function parseInvoiceSummary(val: xdr.ScVal): InvoiceSummary {
  const native = scValToNative(val) as Record<string, unknown>;
  const invoiceRaw = native.invoice as Record<string, unknown>;
  const milestonesRaw = (native.milestones as unknown[]) ?? [];
  const disputeRaw = native.dispute;

  const invoice = parseInvoice(nativeToScVal(invoiceRaw));
  const milestones = milestonesRaw.map((m) =>
    parseMilestone(nativeToScVal(m))
  );
  const dispute = disputeRaw ? parseDispute(nativeToScVal(disputeRaw)) : null;

  return { invoice, milestones, dispute };
}

function parsePlatformStats(val: xdr.ScVal): PlatformStats {
  const native = scValToNative(val) as Record<string, unknown>;
  return {
    totalInvoices: BigInt(native.total_invoices as string | number),
    totalFunded: BigInt(native.total_funded as string | number),
    totalReleased: BigInt(native.total_released as string | number),
    activeInvoices: Number(native.active_invoices),
    completedInvoices: Number(native.completed_invoices),
    disputedInvoices: Number(native.disputed_invoices),
  };
}

// ── Contract Calls ────────────────────────────────────────────────────────────

export async function createInvoice(
  config: ContractConfig,
  walletAddress: string,
  params: {
    client: string;
    token: string;
    title: string;
    description: string;
    totalAmount: bigint;
    dueDate: bigint;
    milestones: MilestoneForm[];
  }
): Promise<bigint> {
  const contract = getContract(config);

  const milestonesScVal = xdr.ScVal.scvVec(
    params.milestones.map((m) =>
      xdr.ScVal.scvMap([
        new xdr.ScMapEntry({
          key: xdr.ScVal.scvSymbol('title'),
          val: xdr.ScVal.scvString(m.title),
        }),
        new xdr.ScMapEntry({
          key: xdr.ScVal.scvSymbol('amount'),
          val: nativeToScVal(BigInt(m.amount), { type: 'i128' }),
        }),
      ])
    )
  );

  const op = contract.call(
    'create_invoice',
    Address.fromString(params.client).toScVal(),
    Address.fromString(params.token).toScVal(),
    xdr.ScVal.scvString(params.title),
    xdr.ScVal.scvString(params.description),
    nativeToScVal(params.totalAmount, { type: 'i128' }),
    nativeToScVal(params.dueDate, { type: 'u64' }),
    milestonesScVal
  );

  const result = await buildAndSubmit(config, walletAddress, op);
  const retVal = result.returnValue;
  if (!retVal) throw new Error('No return value');
  const native = scValToNative(retVal);
  return BigInt(native as string | number);
}

export async function fundInvoice(
  config: ContractConfig,
  walletAddress: string,
  invoiceId: bigint
): Promise<void> {
  const contract = getContract(config);
  const op = contract.call(
    'fund_invoice',
    nativeToScVal(invoiceId, { type: 'u64' })
  );
  await buildAndSubmit(config, walletAddress, op);
}

export async function getTokenAllowance(
  config: ContractConfig,
  tokenAddress: string,
  ownerAddress: string,
  spenderAddress: string
): Promise<bigint> {
  const tokenContract = new Contract(tokenAddress);
  const op = tokenContract.call(
    'allowance',
    Address.fromString(ownerAddress).toScVal(),
    Address.fromString(spenderAddress).toScVal()
  );

  return simulateAndRead(config, op, (val) => {
    const native = scValToNative(val);
    return BigInt(native as string | number);
  });
}

export async function approveTokenAllowance(
  config: ContractConfig,
  walletAddress: string,
  tokenAddress: string,
  spenderAddress: string,
  amount: bigint
): Promise<void> {
  const server = getServer(config);
  const latestLedger = await server.getLatestLedger();
  const expirationLedger = latestLedger.sequence + 120_000;
  const tokenContract = new Contract(tokenAddress);
  const op = tokenContract.call(
    'approve',
    Address.fromString(walletAddress).toScVal(),
    Address.fromString(spenderAddress).toScVal(),
    nativeToScVal(amount, { type: 'i128' }),
    nativeToScVal(expirationLedger, { type: 'u32' })
  );

  await buildAndSubmit(config, walletAddress, op);
}

export async function startWork(
  config: ContractConfig,
  walletAddress: string,
  invoiceId: bigint
): Promise<void> {
  const contract = getContract(config);
  const op = contract.call(
    'start_work',
    nativeToScVal(invoiceId, { type: 'u64' })
  );
  await buildAndSubmit(config, walletAddress, op);
}

export async function submitWork(
  config: ContractConfig,
  walletAddress: string,
  invoiceId: bigint
): Promise<void> {
  const contract = getContract(config);
  const op = contract.call(
    'submit_work',
    nativeToScVal(invoiceId, { type: 'u64' })
  );
  await buildAndSubmit(config, walletAddress, op);
}

export async function submitMilestone(
  config: ContractConfig,
  walletAddress: string,
  invoiceId: bigint,
  milestoneIndex: number
): Promise<void> {
  const contract = getContract(config);
  const op = contract.call(
    'submit_milestone',
    nativeToScVal(invoiceId, { type: 'u64' }),
    nativeToScVal(milestoneIndex, { type: 'u32' })
  );
  await buildAndSubmit(config, walletAddress, op);
}

export async function approveInvoice(
  config: ContractConfig,
  walletAddress: string,
  invoiceId: bigint
): Promise<void> {
  const contract = getContract(config);
  const op = contract.call(
    'approve_invoice',
    nativeToScVal(invoiceId, { type: 'u64' })
  );
  await buildAndSubmit(config, walletAddress, op);
}

export async function approveMilestone(
  config: ContractConfig,
  walletAddress: string,
  invoiceId: bigint,
  milestoneIndex: number
): Promise<void> {
  const contract = getContract(config);
  const op = contract.call(
    'approve_milestone',
    nativeToScVal(invoiceId, { type: 'u64' }),
    nativeToScVal(milestoneIndex, { type: 'u32' })
  );
  await buildAndSubmit(config, walletAddress, op);
}

export async function cancelInvoice(
  config: ContractConfig,
  walletAddress: string,
  invoiceId: bigint
): Promise<void> {
  const contract = getContract(config);
  const op = contract.call(
    'cancel_invoice',
    nativeToScVal(invoiceId, { type: 'u64' })
  );
  await buildAndSubmit(config, walletAddress, op);
}

export async function refundInvoice(
  config: ContractConfig,
  walletAddress: string,
  invoiceId: bigint
): Promise<void> {
  const contract = getContract(config);
  const op = contract.call(
    'refund_invoice',
    nativeToScVal(invoiceId, { type: 'u64' })
  );
  await buildAndSubmit(config, walletAddress, op);
}

export async function raiseDispute(
  config: ContractConfig,
  walletAddress: string,
  invoiceId: bigint,
  reason: string
): Promise<void> {
  const contract = getContract(config);
  const op = contract.call(
    'raise_dispute',
    nativeToScVal(invoiceId, { type: 'u64' }),
    xdr.ScVal.scvString(reason)
  );
  await buildAndSubmit(config, walletAddress, op);
}

export async function resolveDispute(
  config: ContractConfig,
  walletAddress: string,
  invoiceId: bigint,
  refundPct: number,
  resolution: string
): Promise<void> {
  const contract = getContract(config);
  const op = contract.call(
    'resolve_dispute',
    nativeToScVal(invoiceId, { type: 'u64' }),
    nativeToScVal(refundPct, { type: 'u32' }),
    xdr.ScVal.scvString(resolution)
  );
  await buildAndSubmit(config, walletAddress, op);
}

export async function getInvoice(
  config: ContractConfig,
  invoiceId: bigint
): Promise<InvoiceSummary> {
  const contract = getContract(config);
  const op = contract.call(
    'get_invoice',
    nativeToScVal(invoiceId, { type: 'u64' })
  );
  return simulateAndRead(config, op, parseInvoiceSummary);
}

export async function getFreelancerInvoices(
  config: ContractConfig,
  address: string
): Promise<bigint[]> {
  const contract = getContract(config);
  const op = contract.call(
    'get_freelancer_invoices',
    Address.fromString(address).toScVal()
  );
  return simulateAndRead(config, op, (val) => {
    const native = scValToNative(val) as (string | number)[];
    return native.map((v) => BigInt(v));
  });
}

export async function getClientInvoices(
  config: ContractConfig,
  address: string
): Promise<bigint[]> {
  const contract = getContract(config);
  const op = contract.call(
    'get_client_invoices',
    Address.fromString(address).toScVal()
  );
  return simulateAndRead(config, op, (val) => {
    const native = scValToNative(val) as (string | number)[];
    return native.map((v) => BigInt(v));
  });
}

export async function getPlatformStats(
  config: ContractConfig
): Promise<PlatformStats> {
  const contract = getContract(config);
  const op = contract.call('get_platform_stats');
  return simulateAndRead(config, op, parsePlatformStats);
}

// ── Utility ───────────────────────────────────────────────────────────────────

export function getContractConfig(): ContractConfig {
  return {
    contractId: import.meta.env.VITE_CONTRACT_ID ?? '',
    networkPassphrase:
      import.meta.env.VITE_NETWORK_PASSPHRASE ??
      Networks.TESTNET,
    rpcUrl:
      import.meta.env.VITE_SOROBAN_RPC_URL ??
      'https://soroban-testnet.stellar.org',
  };
}

/** Format a stroops/token amount to a human-readable string (7 decimals). */
export function formatAmount(amount: bigint, decimals = 7): string {
  const divisor = BigInt(10 ** decimals);
  const whole = amount / divisor;
  const frac = amount % divisor;
  const fracStr = frac.toString().padStart(decimals, '0').replace(/0+$/, '');
  return fracStr ? `${whole}.${fracStr}` : `${whole}`;
}

/** Parse a human-readable amount string to stroops bigint. */
export function parseAmount(amount: string, decimals = 7): bigint {
  const [whole, frac = ''] = amount.split('.');
  const fracPadded = frac.padEnd(decimals, '0').slice(0, decimals);
  return BigInt(whole) * BigInt(10 ** decimals) + BigInt(fracPadded);
}

/** Truncate a Stellar address for display. */
export function truncateAddress(address: string, chars = 6): string {
  if (address.length <= chars * 2 + 3) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}
