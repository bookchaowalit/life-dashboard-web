/** Chapter-specific labs, keyed by chapter slug. Each starts its lab and returns a cleanup function. */
import { initLabs as ch00 } from './chapters/00-auth-architecture/labs.js';

export const LABS: Record<string, () => () => void> = {
  '00-auth-architecture': ch00,
};
