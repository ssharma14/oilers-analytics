import { createHash } from 'node:crypto';
import { pipeline } from '@huggingface/transformers';
import { QdrantClient } from '@qdrant/js-client-rest';
import { buildDocs, type RagDoc } from './buildDocs';

export const COLLECTION = 'oilers';
export const EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2';
const VECTOR_SIZE = 384;
// Format is what the NHL API expects, e.g. 20262027.
function currentSeason(today = new Date()): string {
  const year = today.getFullYear();
  const start = today.getMonth() >= 6 ? year : year - 1;
  return `${start}${start + 1}`;
}

function resolveSeason(): string {
  const override = process.env.SEASON;
  if (!override) return currentSeason();
  if (!/^\d{8}$/.test(override)) {
    throw new Error(`SEASON must look like 20262027, got "${override}"`);
  }
  return override;
}

const NS = '6f1c8e2a-3b4d-4e5f-8a9b-0c1d2e3f4a5b'; // any fixed UUID

// Qdrant point ids must be an integer or a UUID, so turn "game-123" into a stable UUID v5
function uuidv5(name: string, namespace: string): string {
  const namespaceBytes = Buffer.from(namespace.replace(/-/g, ''), 'hex');
  const hash = createHash('sha1')
    .update(namespaceBytes)
    .update(name, 'utf8')
    .digest();

  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString('hex');

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function ingest(docs: RagDoc[], qdrant: QdrantClient) {
  const embed = await pipeline('feature-extraction', EMBEDDING_MODEL);

  const vectors: number[][] = [];
  for (const doc of docs) {
    const out = await embed(doc.text, { pooling: 'mean', normalize: true });
    vectors.push(Array.from(out.data as Float32Array));
  }

  const { exists } = await qdrant.collectionExists(COLLECTION);
  if (!exists) {
    await qdrant.createCollection(COLLECTION, { vectors: { size: VECTOR_SIZE, distance: 'Cosine' } });
  }

  // Indexes for filtering (type, opponent, player, result) and for order_by on date.
  // Creating one that already exists is a no-op, so this is safe on every run.
  const indexes = [
    { field_name: 'type', field_schema: 'keyword' },
    { field_name: 'opponent', field_schema: 'keyword' },
    { field_name: 'player', field_schema: 'keyword' },
    { field_name: 'result', field_schema: 'keyword' },
    { field_name: 'date', field_schema: 'datetime' },
  ] as const;
  for (const index of indexes) {
    await qdrant.createPayloadIndex(COLLECTION, { ...index, wait: true });
  }

  await qdrant.upsert(COLLECTION, {
    wait: true,
    points: docs.map((d, i) => ({
      id: uuidv5(d.id, NS),
      vector: vectors[i],
      payload: { docId: d.id, text: d.text, ...d.metadata },
    })),
  });
}

async function main() {
  if (!process.env.QDRANT_URL) throw new Error('QDRANT_URL is not set (see .env.example)');

  const qdrant = new QdrantClient({
    url: process.env.QDRANT_URL,
    apiKey: process.env.QDRANT_API_KEY || undefined,
  });

  const season = resolveSeason();
  const docs = await buildDocs(season);
  await ingest(docs, qdrant);
  console.log(`Ingested ${docs.length} docs for ${season} into "${COLLECTION}"`);
}

// only run when called directly (pnpm ingest), not when imported
if (require.main === module) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
