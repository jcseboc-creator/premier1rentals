import type { GuestyEnv } from '../../src/lib/guesty/types';
import { mockGuestyFetch } from './mock';

export type Env = GuestyEnv & { TURNSTILE_SECRET: string; GUESTY_MOCK?: string };

/** Real fetch in production; canned Guesty responses when GUESTY_MOCK=1 (local dev only). */
export const guestyFetch = (env: Env): typeof fetch =>
  env.GUESTY_MOCK === '1' ? mockGuestyFetch : (input, init) => fetch(input, init);
