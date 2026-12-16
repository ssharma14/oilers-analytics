import {pipeline} from '@huggingface/transformers';

export const EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2';

let embedder: Promise<any> | undefined;

export async function embed(text: string): Promise<number[]> {
  embedder ??= pipeline('feature-extraction', EMBEDDING_MODEL);
  const out = await (await embedder)(text, { pooling: 'mean', normalize: true });
  return Array.from(out.data as Float32Array);
}