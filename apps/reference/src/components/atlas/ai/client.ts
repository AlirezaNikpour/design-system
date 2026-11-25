import type { AiSettings } from './settings';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  system: string;
  messages: ChatMessage[];
}

interface StreamOptions {
  signal?: AbortSignal;
  onDelta: (text: string) => void;
}

const MAX_OUTPUT_TOKENS = 1200;

function trimSlash(url: string) {
  return url.replace(/\/+$/, '');
}

async function failure(response: Response): Promise<Error> {
  let detail: string;
  try {
    const body = (await response.json()) as {
      error?: { message?: string } | string;
      message?: string;
    };
    detail =
      typeof body.error === 'string' ? body.error : (body.error?.message ?? body.message ?? '');
  } catch {
    detail = response.statusText;
  }
  if (response.status === 401 || response.status === 403)
    return new Error(`The provider rejected the key (${response.status}). ${detail}`.trim());
  return new Error(`AI request failed (${response.status}). ${detail}`.trim());
}

/** Reads a `text/event-stream` body and yields each `data:` payload. */
async function* sseData(response: Response): AsyncGenerator<string> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline = buffer.indexOf('\n');
    while (newline !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line.startsWith('data:')) yield line.slice(5).trim();
      newline = buffer.indexOf('\n');
    }
  }
  const rest = buffer.trim();
  if (rest.startsWith('data:')) yield rest.slice(5).trim();
}

async function streamOpenAi(settings: AiSettings, request: ChatRequest, options: StreamOptions) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (settings.apiKey.trim()) headers.authorization = `Bearer ${settings.apiKey.trim()}`;
  const response = await fetch(`${trimSlash(settings.baseUrl)}/chat/completions`, {
    method: 'POST',
    headers,
    signal: options.signal,
    body: JSON.stringify({
      model: settings.model,
      stream: true,
      max_tokens: MAX_OUTPUT_TOKENS,
      messages: [{ role: 'system', content: request.system }, ...request.messages],
    }),
  });
  if (!response.ok) throw await failure(response);
  let text = '';
  for await (const data of sseData(response)) {
    if (data === '[DONE]') break;
    try {
      const json = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }> };
      const delta = json.choices?.[0]?.delta?.content;
      if (delta) {
        text += delta;
        options.onDelta(text);
      }
    } catch {
      // Ignore keep-alive or malformed chunks
    }
  }
  return text;
}

async function streamAnthropic(settings: AiSettings, request: ChatRequest, options: StreamOptions) {
  const response = await fetch(`${trimSlash(settings.baseUrl)}/v1/messages`, {
    method: 'POST',
    signal: options.signal,
    headers: {
      'content-type': 'application/json',
      'x-api-key': settings.apiKey.trim(),
      'anthropic-version': '2023-06-01',
      // Required for calls made straight from a browser with the user's own key
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: settings.model,
      max_tokens: MAX_OUTPUT_TOKENS,
      stream: true,
      system: request.system,
      messages: request.messages,
    }),
  });
  if (!response.ok) throw await failure(response);
  let text = '';
  for await (const data of sseData(response)) {
    try {
      const json = JSON.parse(data) as { type?: string; delta?: { type?: string; text?: string } };
      if (json.type === 'content_block_delta' && json.delta?.text) {
        text += json.delta.text;
        options.onDelta(text);
      }
    } catch {
      // Ignore pings
    }
  }
  return text;
}

/** Streams a chat completion directly from the browser to the configured provider. */
export function streamChat(
  settings: AiSettings,
  request: ChatRequest,
  options: StreamOptions,
): Promise<string> {
  return settings.provider === 'anthropic'
    ? streamAnthropic(settings, request, options)
    : streamOpenAi(settings, request, options);
}
