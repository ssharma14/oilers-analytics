import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';

const uri = import.meta.env.DEV
  ? '/api/graphql'
  : 'https://oilers-analytics-api.onrender.com/api/graphql';

export const client = new ApolloClient({
  link: new HttpLink({ uri }),
  cache: new InMemoryCache({
    typePolicies: {
      PlayerStats: { keyFields: ['playerId'] },
      // event ids repeat across games
      Shot: { keyFields: false },
      // otherwise every game's EDM team merges into one object and the scores break
      TeamInfo: { keyFields: false },
      // Trends only asks for corsiPercent, GameDetail for the rest
      Corsi: { merge: true },
    },
  }),
});
