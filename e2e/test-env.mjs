/**
 * Environment of the server the browser tests start. It overrides the shell and any local env file, so that pages
 * rendered on the server cannot reach a real cell or backend: cell addresses and tokens are blank (the app treats
 * that as not configured), and backend origins, which have loopback defaults in development, point at a closed port.
 */
export const STUB_PORT = 3676;
const CLOSED = 'http://127.0.0.1:9';

const CELLS = [
  'ANALYSIS', 'BUDGETS', 'BUSINESS_ASSETS', 'CASH_FLOW', 'CONTENT', 'CRM_LEDGER', 'DECISIONS', 'DIARY', 'FINANCE_ACCOUNTS', 'GOALS',
  'HABITS', 'HEALTH', 'INVESTMENTS', 'LEARNING', 'LIABILITIES', 'OFFERS', 'OPERATING', 'OPPORTUNITIES', 'PROJECTS',
  'RECONCILIATIONS', 'ROLES_SKILLS', 'SUBSCRIPTIONS', 'TASKS', 'TAX', 'TIME', 'TRANSACTIONS',
];
const BACKEND_ORIGINS = [
  'TODAY', 'CLOUD', 'AI_USAGE', 'ACCOUNTS', 'INTEGRATIONS', 'SAAS_CATALOG', 'PRODUCTION_HUB',
];

export const isolatedEnv = {
  ...Object.fromEntries(CELLS.map((name) => [`EMPIRE_${name}_API`, ''])),
  EMPIRE_CELL_TOKEN: '',
  EMPIRE_CRM_LEDGER_TOKEN: '',
  PRODUCTION_HUB_API_TOKEN: '',
  SOLO_WEB_OIDC_ISSUER: '', // sign-in never contacts a real identity provider
  NEXT_PUBLIC_SENTRY_DSN: '',
  NEXT_PUBLIC_POSTHOG_KEY: '',
  ...Object.fromEntries(BACKEND_ORIGINS.map((name) => [`${name}_API_ORIGIN`, CLOSED])),
  KNOWLEDGE_API_ORIGIN: `http://127.0.0.1:${STUB_PORT}`,
};
