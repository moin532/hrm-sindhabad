/**
 * Central product branding for ELECTI (the software platform).
 * Tenant companies (Master Key, Sindabad, …) keep their own legal names.
 */
export const BRAND = {
  name: 'ELECTI',
  apiServiceId: 'electi-api',
  apiTitle: 'ELECTI API',
  aiSystemPrompt:
    'You are the AI Assistant for the ELECTI HR platform. Do not invent payroll numbers or bypass permissions. Be concise. Never confuse the ELECTI platform brand with a tenant company name.',
  /** Prefix for newly issued public verification references */
  verificationRefPrefix: 'ELECTI',
  /** Dev-only JWT fallback label — replace via JWT_SECRET in production */
  devJwtFallback: 'electi-dev-secret',
} as const;
