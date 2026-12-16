import { Annotation, StateGraph, START, END } from '@langchain/langgraph';
import { QdrantClient } from '@qdrant/js-client-rest';
import { llm, MODEL } from './llm';
import { embed } from './embed';
import { COLLECTION } from './ingest';

type QType = 'game_result' | 'player_stats' | 'recent_form' | 'vs_opponent' | 'team_leaders';
type Source = { docId: string; text: string };

const State = Annotation.Root({
  question: Annotation<string>,
  type: Annotation<QType>,
  player: Annotation<string | undefined>,
  opponent: Annotation<string | undefined>,  // abbrev, e.g. CGY
  date: Annotation<string | undefined>,      // YYYY-MM-DD
  sources: Annotation<Source[]>,
  answer: Annotation<string>,
});

const qdrant = new QdrantClient({
  url: process.env.QDRANT_URL,
  apiKey: process.env.QDRANT_API_KEY || undefined,
});

// 1. classify: the LLM returns JSON with the type and any entities
async function classify(state: typeof State.State) {
  const res = await llm().chat.completions.create({
    model: MODEL,
    temperature: 0,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content:
        `Today is ${new Date().toISOString().slice(0, 10)}. Classify an Edmonton Oilers question. ` +
        `Reply with JSON: {"type": one of game_result|player_stats|recent_form|vs_opponent|team_leaders, ` +
        `"player": full name or null, "opponent": NHL 3-letter abbrev or null, "date": YYYY-MM-DD or null}` },
      { role: 'user', content: state.question },
    ],
  });
  const out = JSON.parse(res.choices[0].message.content ?? '{}');
  return { type: out.type, player: out.player ?? undefined, opponent: out.opponent ?? undefined, date: out.date ?? undefined };
}

// 2. retrieve: the question type decides the payload filter
async function retrieve(state: typeof State.State) {
  const toSources = (points: any[]) =>
    points.map((p) => ({ docId: p.payload.docId, text: p.payload.text }));

  // recent form = the 5 latest games by date, not by similarity
  if (state.type === 'recent_form') {
    const { points } = await qdrant.scroll(COLLECTION, {
      filter: { must: [{ key: 'type', match: { value: 'game' } }] },
      order_by: { key: 'date', direction: 'desc' },
      limit: 5,
      with_payload: true,
    });
    return { sources: toSources(points) };
  }

  const must: any[] = [];
  if (state.type === 'team_leaders') must.push({ key: 'type', match: { value: 'team' } });
  if (state.type === 'player_stats') must.push({ key: 'type', match: { value: 'player' } });
  if (state.type === 'game_result' || state.type === 'vs_opponent') {
    must.push({ key: 'type', match: { value: 'game' } });
    if (state.opponent) must.push({ key: 'opponent', match: { value: state.opponent } });
    if (state.date) must.push({ key: 'date', range: { gte: `${state.date}T00:00:00Z`, lte: `${state.date}T23:59:59Z` } });
  }

  const { points } = await qdrant.query(COLLECTION, {
    query: await embed(state.question),
    filter: { must },
    limit: state.type === 'vs_opponent' ? 10 : 5,  // all games vs one team, not just 5
    with_payload: true,
  });
  return { sources: toSources(points) };
}

// 3. answer: only from the retrieved docs
async function answer(state: typeof State.State) {
  if (!state.sources.length) return { answer: "I don't have that information." };

  const context = state.sources.map((s) => `- ${s.text}`).join('\n');
  const res = await llm().chat.completions.create({
    model: MODEL,
    temperature: 0,
    messages: [
      { role: 'system', content:
        'Answer the question about the Edmonton Oilers using ONLY the documents below. ' +
        'Reply in 1-3 plain sentences: no tables, lists or markdown. ' +
        'Quote numbers as they appear in the documents. You may count games (wins, losses, OT losses), but do not add up goals or shots or work out averages. ' +
        `If they don't contain the answer, reply exactly: I don't have that information.\n\n${context}` },
      { role: 'user', content: state.question },
    ],
  });
  return { answer: res.choices[0].message.content ?? "I don't have that information." };
}

export const askGraph = new StateGraph(State)
  .addNode('classify', classify)
  .addNode('retrieve', retrieve)
  .addNode('generate', answer)
  .addEdge(START, 'classify')
  .addEdge('classify', 'retrieve')
  .addEdge('retrieve', 'generate')
  .addEdge('generate', END)
  .compile();
