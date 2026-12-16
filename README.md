# Oilers Analytics

A dashboard for Edmonton Oilers games, built on the public NHL API. Pick a recent game and see where the shots came from, how possession swung, and how players compare, or ask a question about the season in plain English.

Live: [sshrishti.com/oilers-analytic](https://sshrishti.com/oilers-analytic/)

## What's on the dashboard

- Shot map: every shot in the game plotted on a rink (D3)
- Game flow: Corsi differential over the game, always from the Oilers' side, home or away
- Player comparison: radar chart of goals, assists, points, shots, +/- and TOI for two players
- Team stats: standings, goals for and against, record
- Scorers for the selected game
- Ask about the season: type a question ("Who leads the team in goals?") and get a short answer with the stats it came from. See [How Ask works](#how-ask-works).

## How it's built

| Part | Folder | Stack |
| --- | --- | --- |
| Front end | `client/` | React 19, TypeScript, Vite, Apollo Client, D3, Chart.js, Tailwind |
| API | `server/` | Node, Express 5, TypeScript, Apollo Server, node-cache |
| Ask (RAG) | `server/src/rag/` | LangGraph, Qdrant, Transformers.js (all-MiniLM-L6-v2 embeddings), Groq (`openai/gpt-oss-120b` through the `openai` package) |

The server pulls data from `api-web.nhle.com`, caches it with node-cache, and serves it two ways: a GraphQL endpoint at `/api/graphql` (what the client uses) and the older REST routes. Both read from the same service code in `server/src/services/gameData.ts`, so they return the same numbers.

Corsi counts every shot attempt (on goal, missed and blocked) by the team that took it. Shootouts aren't counted.

## How Ask works

Ask answers five kinds of question about the current season: a game result, a player's stats, recent form, the record against an opponent, and team leaders.

**Ingest** (`pnpm run ingest`, run by hand):

1. `buildDocs.ts` turns NHL API data into short text documents: one per game ("Nov 7, 2026: Oilers beat Vancouver Canucks 4–2 at home. Goals: …"), one per player and one team summary. Each one carries metadata: `type`, `date`, `opponent`, `result`, `player`.
2. `ingest.ts` embeds each document locally with all-MiniLM-L6-v2 (384 dimensions) and upserts it into the `oilers` collection in Qdrant, with payload indexes on the metadata fields.

**Query** (`POST /api/ask`): a three-node LangGraph flow in `graph.ts`.

```mermaid
flowchart LR
  Q[question] --> C[classify] --> R[retrieve] --> A[answer] --> O["answer + sources"]
  R <--> D[(Qdrant)]
```

1. **classify**: the LLM picks the question type and pulls out the player, opponent or date.
2. **retrieve**: the type decides the Qdrant query. Recent form takes the latest 5 games ordered by date. The others run a similarity search filtered by type, and by opponent and date when the question names them.
3. **answer**: the LLM answers from the retrieved documents only. If they don't contain the answer, it says "I don't have that information."

Classifying first matters because "last 5 games" and "who leads" are about order and ranking, which plain similarity search handles badly. Sending them to a metadata filter or `order_by` gets the right documents.

The documents don't refresh by themselves: re-run the ingest after new games.

## Running it locally

You need Node.js 20+ and pnpm.

```bash
git clone https://github.com/ssharma14/oilers-analytics.git
cd oilers-analytics
cp .env.example .env   # the server reads it in dev

cd server
pnpm install
pnpm dev          # http://localhost:3001

# in another terminal
cd client
pnpm install
pnpm dev
```

Then open http://localhost:5173/oilers-analytic/.

Server tests (Vitest): `cd server && pnpm test`

### Ask

Set `GROQ_API_KEY` in `.env` (free key at [console.groq.com](https://console.groq.com/keys)), then:

```bash
docker compose up -d   # Qdrant at http://localhost:6333 (dashboard at /dashboard)
cd server
pnpm run ingest        # build the season docs and load them into Qdrant
```

Without Qdrant or a Groq key the rest of the dashboard still works, and the Ask box says "Ask is unavailable right now".

## API

GraphQL: `POST /api/graphql`. The schema is in `server/src/graphql/schema.ts`.

Ask: `POST /api/ask` with `{ "question": "..." }` returns the answer and the documents it used. Questions are capped at 300 characters, with a limit of 10 requests a minute per IP.

REST:

| Route | Returns |
| --- | --- |
| `GET /api/initial` | Roster, games, team stats and player stats in one call |
| `GET /api/players` | Oilers roster |
| `GET /api/players/:id` | One player's stats |
| `GET /api/games` | Recent completed games |
| `GET /api/games/:id/shots` | Shots for a game |
| `GET /api/games/:id/scorers` | Goal scorers for a game |
| `GET /api/stats/team` | Team standings and stats |
| `GET /api/stats/corsi/:gameId` | Corsi flow for a game |
| `GET /api/health` | Health check |

## Deploying

- **API**: a Render web service built from this repo. Root directory `server`, build command `pnpm install --frozen-lockfile && pnpm run build`, start command `node dist/index.js`. Environment: `NODE_VERSION=24`, `GROQ_API_KEY`, `QDRANT_URL`, `QDRANT_API_KEY`. Merging to `main` redeploys it.
- **Qdrant**: a Qdrant Cloud cluster. To load or refresh it, run the ingest locally pointed at the cluster: `QDRANT_URL=https://<cluster>.cloud.qdrant.io:6333 pnpm run ingest` (the API key comes from `.env`).
- **Client**: `cd client && pnpm build`, then upload what's in `client/dist/` to the `oilers-analytic` folder of my portfolio site.

## License

MIT

Data comes from the public NHL API. This is a personal project and isn't affiliated with the NHL or the Edmonton Oilers.
