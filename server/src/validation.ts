import type { Request, Response, NextFunction } from 'express';

// NHL ids are plain positive integers; seasons look like 20262027.
const ID = /^\d{1,12}$/;
const SEASON = /^(\d{8}|now)$/;

// Rejects anything that isn't a numeric id before it reaches the NHL API
// (and the cache), e.g. /api/games/abc or /api/games/../standings.
export function requireNumericParam(name: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const value = req.params[name];
    if (typeof value !== 'string' || !ID.test(value)) {
      res.status(400).json({ error: `Invalid ${name}` });
      return;
    }
    next();
  };
}

// The season query is optional; when present it must be like 20262027.
export function parseSeason(value: unknown): string | null {
  if (value === undefined || value === '') return 'now';
  return typeof value === 'string' && SEASON.test(value) ? value : null;
}

// Optional numeric query value with a fallback, e.g. ?player1=8478402.
export function parseIdQuery(value: unknown, fallback: number): number | null {
  if (value === undefined || value === '') return fallback;
  return typeof value === 'string' && ID.test(value) ? Number(value) : null;
}
