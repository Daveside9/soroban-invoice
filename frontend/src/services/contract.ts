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
  TransactionHistoryEntry,
} from '../types';
import { InvoiceStatus } from '../types';

// ── Helpers ───────────────────────────────────────────────────────────────────

const EVENT_TYPE_LABELS = {
  inv_crtd: 'Invoice Created',
  inv_fund: 'Invoice Funded',
  wrk_strt: 'Work Started',
  wrk_sub: 'Work Submitted',
  ms_sub: 'Milestone Submitted',
  inv_appr: 'Invoice Approved',
  ms_appr: 'Milestone Approved',
  dis_rsd: 'Dispute Raised',
  dis_res: 'Dispute Resolved',
  inv_cncl: 'Invoice Cancelled',
  inv_rfnd: 'Invoice Refunded',
} as const;

type ContractEventType = keyof typeof EVENT_TYPE_LABELS;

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
    accountId: () => 'GBCJDKDUWXTZTJBAOIIHIYCXFVXNJOFE7L62JIYPM3AHWSJPBLCBEPRS',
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

function normalizeAddress(address: string): string {
  return address.trim().toLowerCase();
}

function topicToNative(topic: xdr.ScVal | undefined): unknown {
  return topic ? scValToNative(topic) : null;
}

function eventTypeFromTopic(topic: xdr.ScVal | undefined): string {
  const native = topicToNative(topic);
  return typeof native === 'string' ? native : String(native ?? 'unknown');
}

function getEventTypeLabel(eventType: string): string {
  return EVENT_TYPE_LABELS[eventType as ContractEventType] ?? eventType;
}

function nativeToBigInt(value: unknown): bigint | null {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number' && Number.isInteger(value)) return BigInt(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value)) return BigInt(value);
  return null;
}

function eventValueContainsAddress(value: unknown, address: string): boolean {
  const target = normalizeAddress(address);

  if (typeof value === 'string') {
    return normalizeAddress(value) === target;
  }

  if (Array.isArray(value)) {
    return value.some((entry) => eventValueContainsAddress(entry, address));
  }

  if (value && typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).some((entry) =>
      eventValueContainsAddress(entry, address)
    );
  }

  return false;
}

function invoiceIdFromEvent(event: SorobanRpc.Api.EventResponse): bigint | null {
  return nativeToBigInt(topicToNative(event.topic[1]));
}

function extractEventAmount(eventType: string, value: xdr.ScVal): bigint | null {
  const native = scValToNative(value);
  const values = Array.isArray(native) ? native : [native];

  switch (eventType) {
    case 'inv_crtd':
      return nativeToBigInt(values[2]);
    case 'inv_fund':
    case 'ms_appr':
      return nativeToBigInt(values[1]);
    case 'inv_appr':
    case 'inv_rfnd':
      return nativeToBigInt(values[0]);
    default:
      return null;
  }
}

async function eventBelongsToAddress(
  config: ContractConfig,
  event: SorobanRpc.Api.EventResponse,
  address: string,
  invoiceCache: Map<string, Promise<InvoiceSummary>>
): Promise<boolean> {
  const valueNative = scValToNative(event.value);
  if (eventValueContainsAddress(valueNative, address)) {
    return true;
  }

  const invoiceId = invoiceIdFromEvent(event);
  if (invoiceId === null) {
    return false;
  }

  try {
    const invoiceKey = invoiceId.toString();
    let summaryPromise = invoiceCache.get(invoiceKey);
    if (!summaryPromise) {
      summaryPromise = getInvoice(config, invoiceId);
      invoiceCache.set(invoiceKey, summaryPromise);
    }

    const summary = await summaryPromise;
    const target = normalizeAddress(address);
    return (
      normalizeAddress(summary.invoice.freelancer) === target ||
      normalizeAddress(summary.invoice.client) === target
    );
  } catch {
    return false;
  }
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

export async function getTransactionHistory(
  config: ContractConfig,
  address: string
): Promise<TransactionHistoryEntry[]> {
  if (!config.contractId) {
    return [];
  }

  const server = getServer(config);
  const latestLedger = await server.getLatestLedger();
  const startLedger = Math.max(latestLedger.sequence - 100000, 1);
  const topics = Object.keys(EVENT_TYPE_LABELS).map((eventType) => [
    xdr.ScVal.scvSymbol(eventType).toXDR('base64'),
    '*',
  ]);

  const filters: SorobanRpc.Api.EventFilter[] = [
    {
      type: 'contract',
      contractIds: [config.contractId],
      topics,
    },
  ];
  const events: SorobanRpc.Api.EventResponse[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < 5; page++) {
    const response = await server.getEvents({
      startLedger,
      cursor,
      limit: 100,
      filters,
    });

    events.push(...response.events);
    const lastEvent = response.events[response.events.length - 1];
    if (!lastEvent || response.events.length < 100) {
      break;
    }
    cursor = lastEvent.pagingToken;
  }

  const invoiceCache = new Map<string, Promise<InvoiceSummary>>();
  const entries = await Promise.all(
    events.map(async (event) => {
      if (!event.inSuccessfulContractCall) {
        return null;
      }

      const eventType = eventTypeFromTopic(event.topic[0]);
      const belongsToWallet = await eventBelongsToAddress(
        config,
        event,
        address,
        invoiceCache
      );
      if (!belongsToWallet) {
        return null;
      }

      return {
        id: event.id,
        date: event.ledgerClosedAt,
        eventType: getEventTypeLabel(eventType),
        invoiceId: invoiceIdFromEvent(event),
        amount: extractEventAmount(eventType, event.value),
        txHash: event.txHash,
      };
    })
  );

  return entries
    .filter((entry): entry is TransactionHistoryEntry => entry !== null)
    .sort(
      (a, b) =>
        new Date(b.date).getTime() - new Date(a.date).getTime() ||
        b.id.localeCompare(a.id)
    )
    .slice(0, 20);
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

export function getStellarExpertTxUrl(
  config: ContractConfig,
  txHash: string
): string {
  const network =
    config.networkPassphrase === Networks.PUBLIC ? 'public' : 'testnet';
  return `https://stellar.expert/explorer/${network}/tx/${txHash}`;
}
