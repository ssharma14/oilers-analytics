import OpenAI from 'openai';

export const MODEL = 'openai/gpt-oss-120b';

// Created on first use: the openai client throws without a key, and the
// rest of the API has to start fine when GROQ_API_KEY isn't set.
let client: OpenAI | null = null;

export function llm(): OpenAI {
  client ??= new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: 'https://api.groq.com/openai/v1',
  });
  return client;
}
