import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';

// Relative URL in development (proxied by Vite), absolute URL in production.
const uri = import.meta.env.DEV
  ? '/api/graphql'
  : 'https://oilers-analytics-api.onrender.com/api/graphql';

export const client = new ApolloClient({
  link: new HttpLink({ uri }),
  cache: new InMemoryCache({
    typePolicies: {
      // The NHL player landing has no `id`, only `playerId`.
      PlayerStats: { keyFields: ['playerId'] },
      // Event ids restart in every game, so they can't identify a shot.
      Shot: { keyFields: false },
      // Without this, every game's Oilers team (id 22) becomes one cached
      // object, and the game picker shows the wrong scores.
      TeamInfo: { keyFields: false },
    },
  }),
});
