import OpenAI from 'openai';

export const MODEL = 'openai/gpt-oss-120b';

export const llm = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
});