# Oilers Analytics

A dashboard for Edmonton Oilers games, built on the public NHL API. Pick a recent game and see where the shots came from, how possession swung, and how players compare.

Live: [sshrishti.com/oilers-analytic](https://sshrishti.com/oilers-analytic/)

## What's on the dashboard

- Shot map: every shot in the game plotted on a rink (D3)
- Game flow: Corsi differential over the game, always from the Oilers' side, home or away
- Player comparison: radar chart of goals, assists, points, shots, +/- and TOI for two players
- Team stats: standings, goals for and against, record
- Scorers for the selected game

## How it's built

| Part | Folder | Stack |
| --- | --- | --- |
| Front end | `client/` | React 19, TypeScript, Vite, Apollo Client, D3, Chart.js, Tailwind |
| API | `server/` | Node, Express 5, TypeScript, Apollo Server, node-cache |

The server pulls data from `api-web.nhle.com`, caches it with node-cache, and serves it two ways: a GraphQL endpoint at `/api/graphql` (what the client uses) and the older REST routes. Both read from the same service code in `server/src/services/gameData.ts`, so they return the same numbers.

Corsi counts every shot attempt (on goal, missed and blocked) by the team that took it. Shootouts aren't counted.

## Running it locally

You need Node.js 20+ and pnpm.

```bash
git clone https://github.com/ssharma14/oilers-analytics.git
cd oilers-analytics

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

## API

GraphQL: `POST /api/graphql`. The schema is in `server/src/graphql/schema.ts`.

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

The client build (`cd client && pnpm build`, output in `client/dist/`) is served as static files from my portfolio site. The API runs on Render.

## License

MIT

Data comes from the public NHL API. This is a personal project and isn't affiliated with the NHL or the Edmonton Oilers.
