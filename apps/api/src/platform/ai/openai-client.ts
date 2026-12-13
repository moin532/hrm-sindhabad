/**
 * Thin OpenAI-compatible chat client shared by the AI assistant.
 *
 * - Classifies provider failures (`quota`, `invalid_key`, `rate_limit`, `model`, `unavailable`)
 *   so the UI can tell the administrator exactly what is wrong instead of a generic error.
 * - Retries transient failures (429 rate-limit, 5xx, network) with a short back-off.
 * - Falls back to `gpt-4o-mini` once if the configured model is not available to the key.
 */

export type AiFailReason =
  | 'not_configured'
  | 'quota'
  | 'invalid_key'
  | 'rate_limit'
  | 'model'
  | 'unavailable'
  | 'unknown';

export class AiProviderError extends Error {
  constructor(
    public readonly reason: AiFailReason,
    message: string,
    public readonly httpStatus?: number,
  ) {
    super(message);
    this.name = 'AiProviderError';
  }
}

export type ChatCompletion = {
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: Array<{
        id: string;
        type: 'function';
        function: { name: string; arguments: string };
      }>;
    };
  }>;
};

const FALLBACK_MODEL = 'gpt-4o-mini';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function classify(status: number, code: string, message: string): AiFailReason {
  const hay = `${code} ${message}`.toLowerCase();
  if (status === 401 || hay.includes('invalid_api_key') || hay.includes('incorrect api key')) {
    return 'invalid_key';
  }
  if (hay.includes('insufficient_quota') || hay.includes('billing') || hay.includes('exceeded your current quota')) {
    return 'quota';
  }
  if (status === 429) return 'rate_limit';
  if (status === 404 || hay.includes('model_not_found') || hay.includes('does not exist')) {
    return 'model';
  }
  if (status >= 500) return 'unavailable';
  return 'unknown';
}

export function describeFailure(reason: AiFailReason): { en: string; ar: string } {
  switch (reason) {
    case 'not_configured':
      return {
        en: 'No OpenAI API key is configured on the server (OPENAI_API_KEY).',
        ar: 'لم يتم ضبط مفتاح OpenAI على الخادم (OPENAI_API_KEY).',
      };
    case 'quota':
      return {
        en: 'The OpenAI account has no remaining credit / quota. Top up the billing balance or use a new API key.',
        ar: 'رصيد حساب OpenAI منتهٍ أو تجاوز الحصة المسموحة. اشحن الرصيد أو استخدم مفتاح API جديداً.',
      };
    case 'invalid_key':
      return {
        en: 'The OpenAI API key was rejected (invalid or revoked). Replace OPENAI_API_KEY on the server.',
        ar: 'تم رفض مفتاح OpenAI (غير صالح أو ملغى). استبدل OPENAI_API_KEY على الخادم.',
      };
    case 'rate_limit':
      return {
        en: 'The AI provider is rate-limiting requests right now. Please try again in a moment.',
        ar: 'مزوّد الذكاء الاصطناعي يحدّ من الطلبات حالياً. حاول مرة أخرى بعد قليل.',
      };
    case 'model':
      return {
        en: 'The configured AI model is not available for this API key (OPENAI_MODEL).',
        ar: 'نموذج الذكاء الاصطناعي المضبوط غير متاح لهذا المفتاح (OPENAI_MODEL).',
      };
    case 'unavailable':
      return {
        en: 'The AI provider could not be reached or is temporarily down.',
        ar: 'تعذّر الوصول إلى مزوّد الذكاء الاصطناعي أو أنه متوقف مؤقتاً.',
      };
    default:
      return {
        en: 'The AI provider returned an unexpected error.',
        ar: 'أعاد مزوّد الذكاء الاصطناعي خطأً غير متوقع.',
      };
  }
}

export function isAiConfigured() {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

type Args = {
  messages: unknown[];
  tools?: unknown[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  /** Max attempts for transient failures (default 3). */
  attempts?: number;
};

async function requestOnce(model: string, args: Args): Promise<ChatCompletion> {
  const base = (process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/+$/, '');
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: args.temperature ?? 0.2,
        messages: args.messages,
        ...(args.maxTokens ? { max_tokens: args.maxTokens } : {}),
        ...(args.tools?.length ? { tools: args.tools, tool_choice: 'auto' } : {}),
      }),
      signal: AbortSignal.timeout(args.timeoutMs ?? 60_000),
    });
  } catch (err) {
    throw new AiProviderError(
      'unavailable',
      `Network error: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  if (!res.ok) {
    let code = '';
    let message = '';
    try {
      const j = (await res.json()) as { error?: { code?: string; message?: string; type?: string } };
      code = String(j.error?.code ?? j.error?.type ?? '');
      message = String(j.error?.message ?? '');
    } catch {
      /* ignore */
    }
    throw new AiProviderError(
      classify(res.status, code, message),
      `OpenAI HTTP ${res.status}${code ? ` (${code.slice(0, 80)})` : ''}`,
      res.status,
    );
  }
  return (await res.json()) as ChatCompletion;
}

export async function chatCompletion(args: Args): Promise<ChatCompletion> {
  if (!isAiConfigured()) throw new AiProviderError('not_configured', 'OPENAI_API_KEY is not set');
  const configured = (process.env.OPENAI_MODEL ?? FALLBACK_MODEL).trim() || FALLBACK_MODEL;
  const attempts = Math.max(1, args.attempts ?? 3);
  let model = configured;
  let last: AiProviderError | null = null;

  for (let i = 0; i < attempts; i++) {
    try {
      return await requestOnce(model, args);
    } catch (err) {
      const e = err instanceof AiProviderError ? err : new AiProviderError('unknown', String(err));
      last = e;
      if (e.reason === 'model' && model !== FALLBACK_MODEL) {
        model = FALLBACK_MODEL;
        continue;
      }
      // Only transient problems are worth retrying.
      if (e.reason === 'rate_limit' || e.reason === 'unavailable') {
        if (i < attempts - 1) await sleep(700 * (i + 1));
        continue;
      }
      throw e;
    }
  }
  throw last ?? new AiProviderError('unknown', 'AI request failed');
}

export type ProviderHealth = {
  configured: boolean;
  model: string;
  ok: boolean;
  reason?: AiFailReason;
  message?: { en: string; ar: string };
  checkedAt: string;
};

let healthCache: { at: number; value: ProviderHealth } | null = null;

/** Live check of the provider (cached for 60 s so the status badge never hammers OpenAI). */
export async function probeProvider(force = false): Promise<ProviderHealth> {
  const model = process.env.OPENAI_MODEL ?? FALLBACK_MODEL;
  if (!isAiConfigured()) {
    return {
      configured: false,
      model,
      ok: false,
      reason: 'not_configured',
      message: describeFailure('not_configured'),
      checkedAt: new Date().toISOString(),
    };
  }
  if (!force && healthCache && Date.now() - healthCache.at < 60_000) return healthCache.value;
  let value: ProviderHealth;
  try {
    await chatCompletion({
      messages: [{ role: 'user', content: 'ping' }],
      maxTokens: 1,
      timeoutMs: 15_000,
      attempts: 1,
    });
    value = { configured: true, model, ok: true, checkedAt: new Date().toISOString() };
  } catch (err) {
    const reason = err instanceof AiProviderError ? err.reason : 'unknown';
    value = {
      configured: true,
      model,
      ok: false,
      reason,
      message: describeFailure(reason),
      checkedAt: new Date().toISOString(),
    };
  }
  healthCache = { at: Date.now(), value };
  return value;
}

/** Called when a live request fails so the next status check reflects reality immediately. */
export function invalidateHealth() {
  healthCache = null;
}
