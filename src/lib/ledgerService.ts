import crypto from 'crypto';
import { db } from './db';
import { BlockchainService } from './blockchainService';

export interface LedgerPayload {
  action_type: string;
  actor_id: string;
  payload: any; // JSON object representing the state change (e.g. { budget_id: "123", amount: 5000000 })
  document_hash?: string; // If a document was uploaded, its SHA-256 hash
  digital_signature?: string; // Cryptographic signature asserting non-repudiation
}

export interface Block {
  id: number;
  timestamp: string;
  action_type: string;
  actor_id: string;
  payload: string;
  document_hash: string | null;
  digital_signature: string | null;
  previous_hash: string;
  hash: string;
}

export class LedgerService {
  /**
   * Automatically calculates the SHA-256 hash for a block of data
   */
  private static calculateHash(
    previous_hash: string,
    timestamp: string,
    action_type: string,
    actor_id: string,
    payload: string,
    document_hash: string | null,
    digital_signature: string | null
  ): string {
    const dataString = `${previous_hash}${timestamp}${action_type}${actor_id}${payload}${document_hash || ''}${digital_signature || ''}`;
    return crypto.createHash('sha256').update(dataString).digest('hex');
  }

  /**
   * Fetches the most recent block in the chain to get the previous_hash
   */
  public static async getLatestBlock(): Promise<Block> {
    const rawData = (await db.query(`SELECT * FROM blocks ORDER BY id DESC LIMIT 1`)).rows[0];
    return rawData as Block;
  }

  /**
   * Append a new immutable transaction to the Ledger
   * This is called by the Service Layer for EVERY mutating action
   */
  public static async addRecord(data: LedgerPayload): Promise<Block> {
    const latestBlock = await this.getLatestBlock();
    const previous_hash = latestBlock.hash;

    const timestamp = new Date().toISOString();
    const payloadString = JSON.stringify(data.payload);
    const document_hash = data.document_hash || null;
    const digital_signature = data.digital_signature || null;

    const newHash = this.calculateHash(
      previous_hash,
      timestamp,
      data.action_type,
      data.actor_id,
      payloadString,
      document_hash,
      digital_signature
    );

    const info = await db.query(`
      INSERT INTO blocks (timestamp, action_type, actor_id, payload, document_hash, digital_signature, previous_hash, hash)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id
    `, [
      timestamp,
      data.action_type,
      data.actor_id,
      payloadString,
      document_hash,
      digital_signature,
      previous_hash,
      newHash
    ]);

    // Return the newly created block
    const newBlock = (await db.query(`SELECT * FROM blocks WHERE id = $1`, [info.rows[0].id])).rows[0] as Block;

    // Fire-and-forget: anchor hash on the real blockchain if configured.
    // This is intentionally not awaited so it never delays the API response.
    BlockchainService.publishHash(newHash, data.action_type)
      .then(async (txHash) => {
        if (txHash) {
          await db.query(`UPDATE blocks SET on_chain_tx_hash = $1 WHERE id = $2`, [txHash, info.rows[0].id]);
        }
      })
      .catch((err) => {
        console.warn('[LedgerService] Blockchain publish failed (non-fatal):', err?.message);
      });

    return newBlock;
  }

  /**
   * Verifies the mathematical integrity of the entire chain.
   * If any past record was altered directly in the DB file, this will return false
   * and specify which block is corrupt.
   */
  public static async verifyChainIntegrity(): Promise<{ isValid: boolean; corruptBlockId?: number }> {
    const blocks = (await db.query(`SELECT * FROM blocks ORDER BY id ASC`)).rows as Block[];

    for (let i = 1; i < blocks.length; i++) {
      const currentBlock = blocks[i];
      const previousBlock = blocks[i - 1];

      // 1. Verify that the previous_hash pointer matches
      if (currentBlock.previous_hash !== previousBlock.hash) {
        return { isValid: false, corruptBlockId: currentBlock.id };
      }

      // 2. Re-calculate the hash of the current block to ensure its data wasn't tampered with
      const recalculatedHash = this.calculateHash(
        currentBlock.previous_hash,
        currentBlock.timestamp,
        currentBlock.action_type,
        currentBlock.actor_id,
        currentBlock.payload,
        currentBlock.document_hash,
        currentBlock.digital_signature
      );

      if (currentBlock.hash !== recalculatedHash) {
        return { isValid: false, corruptBlockId: currentBlock.id };
      }
    }

    return { isValid: true };
  }

  /**
   * Retrieves a paginated slice of the ledger (useful for the public Transparency Portal)
   */
  public static async getFullLedger(page: number = 1, limit: number = 10): Promise<{ blocks: Block[], total: number, totalPages: number }> {
    const offset = (page - 1) * limit;
    
    // Get total count
    const countRes = await db.query(`SELECT COUNT(*) as total FROM blocks`);
    const total = parseInt(countRes.rows[0].total, 10);
    const totalPages = Math.ceil(total / limit);

    // Get paginated blocks
    const blocks = (await db.query(`SELECT * FROM blocks ORDER BY id DESC LIMIT $1 OFFSET $2`, [limit, offset])).rows as Block[];
    
    return { blocks, total, totalPages };
  }
}
