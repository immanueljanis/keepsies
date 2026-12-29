export const STATUS = {
  INVALID_INPUT: 400,
  NOT_SIGNED_IN: 401,
  NOT_ALLOWED: 403,
  NOT_FOUND: 404,
  WALLET_NOT_READY: 409,
  TOO_MANY_REQUESTS: 429,
  UPSTREAM_ERROR: 502,
  UNAVAILABLE: 503,
  CONFIG_MISSING: 503,
} as const;

export class Refusal extends Error {
  code: keyof typeof STATUS;
  retryAfter: number | null;
  constructor(code: keyof typeof STATUS, message: string, retryAfter: number | null = null) {
    super(message);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}
