/**
 * BlockchainService — Cosmos SDK bridge for the eGovChain Ledger.
 *
 * In development (BLOCKCHAIN_ENABLED unset or "false"), this is a no-op.
 * In production (BLOCKCHAIN_ENABLED=true + chain config), each ledger block
 * hash is published as the memo of a Cosmos bank transaction, permanently
 * anchoring the government action to the public chain.
 *
 * Failures are non-fatal — they are logged but never interrupt local writes.
 */

import {
  SigningStargateClient,
  GasPrice,
  defaultRegistryTypes,
  type DeliverTxResponse,
} from '@cosmjs/stargate';
import { DirectSecp256k1HdWallet, Registry } from '@cosmjs/proto-signing';

// --- Custom x/cadenachain Protobuf Definitions ---
export interface MsgRecordLedgerEntry {
  creator: string;
  documentHash: string;
  actionType: string;
  procurementId: string;
  timestamp: string;
}

export const MSG_RECORD_LEDGER_TYPE_URL = '/cadena.cadenachain.v1.MsgRecordLedgerEntry';

// Since we don't have a compiled ts-proto package for x/cadenachain, 
// we must define the low-level protobuf encoding rule for CosmJS to serialize it.
const MsgRecordLedgerEntryEncodeObject = {
  encode(message: MsgRecordLedgerEntry, writer: any = require('protobufjs/minimal').Writer.create()): any {
    if (message.creator !== '') writer.uint32(10).string(message.creator);
    if (message.documentHash !== '') writer.uint32(18).string(message.documentHash);
    if (message.actionType !== '') writer.uint32(26).string(message.actionType);
    if (message.procurementId !== '') writer.uint32(34).string(message.procurementId);
    if (message.timestamp !== '') writer.uint32(42).string(message.timestamp);
    return writer;
  }
};
// -------------------------------------------------

// Lazily initialized — only created when BLOCKCHAIN_ENABLED=true
let clientPromise: Promise<{ client: SigningStargateClient; address: string }> | null = null;

function isEnabled(): boolean {
  return process.env.BLOCKCHAIN_ENABLED === 'true';
}

function getConfig() {
  return {
    rpcUrl: process.env.BLOCKCHAIN_RPC_URL || '',
    chainId: process.env.BLOCKCHAIN_CHAIN_ID || '',
    mnemonic: process.env.BLOCKCHAIN_WALLET_MNEMONIC || '',
    denom: process.env.BLOCKCHAIN_DENOM || 'utoken',
    prefix: process.env.BLOCKCHAIN_ADDRESS_PREFIX || 'cosmos',
    gasPrice: process.env.BLOCKCHAIN_GAS_PRICE || '0.025',
    anchorAddress: process.env.BLOCKCHAIN_ANCHOR_ADDRESS || '',
    anchorMode: process.env.BLOCKCHAIN_ANCHOR_MODE || 'memo',
  };
}

async function getClient(): Promise<{ client: SigningStargateClient; address: string }> {
  if (clientPromise) return clientPromise;

  clientPromise = (async () => {
    const config = getConfig();

    if (!config.rpcUrl || !config.mnemonic || !config.anchorAddress) {
      throw new Error('[BlockchainService] Missing required env vars: BLOCKCHAIN_RPC_URL, BLOCKCHAIN_WALLET_MNEMONIC, BLOCKCHAIN_ANCHOR_ADDRESS');
    }

    const wallet = await DirectSecp256k1HdWallet.fromMnemonic(config.mnemonic, {
      prefix: config.prefix,
    });

    const [account] = await wallet.getAccounts();

    const registry = new Registry(defaultRegistryTypes);
    registry.register(MSG_RECORD_LEDGER_TYPE_URL, MsgRecordLedgerEntryEncodeObject as any);

    const client = await SigningStargateClient.connectWithSigner(
      config.rpcUrl,
      wallet,
      { 
        registry,
        gasPrice: GasPrice.fromString(`${config.gasPrice}${config.denom}`) 
      }
    );

    console.info(`[BlockchainService] Connected to ${config.rpcUrl} as ${account.address}`);
    return { client, address: account.address };
  })();

  return clientPromise;
}

export class BlockchainService {
  /**
   * Publish a ledger block hash to the Cosmos chain as a transaction memo.
   * Format: "eGovChain:<actionType>:<blockHash>"
   *
   * @param blockHash  The SHA-256 hash of the locally stored block
   * @param actionType The action type label (e.g. "CONTRACT_SIGNED")
   * @returns The on-chain transaction hash, or null if disabled / failed
   */
  static async publishHash(blockHash: string, actionType: string): Promise<string | null> {
    if (!isEnabled()) return null;

    try {
      const { client, address } = await getClient();
      const config = getConfig();

      const memo = `CadenaLGU:${actionType}:${blockHash}`;
      if (memo.length > 256) {
        console.warn('[BlockchainService] Memo exceeds 256 chars — truncating hash suffix.');
      }

      let result: DeliverTxResponse;

      if (config.anchorMode === 'native') {
        const msg = {
          typeUrl: MSG_RECORD_LEDGER_TYPE_URL,
          value: {
            creator: address,
            documentHash: blockHash,
            actionType: actionType,
            procurementId: "N/A", // This is optionally filled if required by the ledger logic
            timestamp: Date.now().toString()
          }
        };
        
        // Broadcast custom logic natively to the AppChain
        result = await client.signAndBroadcast(address, [msg], "auto", memo);
        
      } else {
        // Send 1 utoken to the anchor address with the hash as memo (Legacy PoE Hack)
        result = await client.sendTokens(
          address,
          config.anchorAddress,
          [{ denom: config.denom, amount: '1' }],
          'auto',
          memo
        );
      }

      if (result.code !== 0) {
        console.warn(`[BlockchainService] Tx delivered but chain returned error code ${result.code}: ${result.rawLog}`);
        return null;
      }

      console.info(`[BlockchainService] Block anchored on-chain ✓  txHash: ${result.transactionHash}`);
      return result.transactionHash;
    } catch (err: any) {
      // Never block the local write
      console.warn(`[BlockchainService] Non-fatal publish failure: ${err.message}`);
      return null;
    }
  }

  /**
   * Validate that the blockchain config is complete and the node is reachable.
   * Call this from a health-check endpoint or on startup.
   */
  static async healthCheck(): Promise<{ ok: boolean; address?: string; error?: string }> {
    if (!isEnabled()) return { ok: true, address: 'DISABLED (dev mode)' };
    try {
      const { client, address } = await getClient();
      const config = getConfig();
      await client.getChainId(); // lightweight connectivity check
      return { ok: true, address };
    } catch (err: any) {
      return { ok: false, error: err.message };
    }
  }
}
