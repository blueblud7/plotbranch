const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

function getApiBaseUrl(): string {
  if (typeof window === 'undefined') return API_BASE_URL;
  const { hostname } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return 'http://localhost:8000';
  return `http://${hostname}:8000`;
}

/** Map creativity level (1–5) to OpenAI temperature */
function creativityToTemperature(level: number): number {
  const map: Record<number, number> = { 1: 0.3, 2: 0.6, 3: 0.9, 4: 1.2, 5: 1.5 };
  return map[Math.round(level)] ?? 0.9;
}

/**
 * Shared AI streaming helper for SSE chat endpoint.
 * Accumulates text and calls onChunk with the full accumulated text.
 */
export async function streamAIContent(
  params: {
    projectId: string;
    chapterId?: string;
    chapterContent?: string;
    message: string;
    action?: string;
    creativity?: number; // 1–5, default 3
  },
  onChunk: (text: string) => void,
): Promise<string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') || '' : '';
  const baseUrl = getApiBaseUrl();

  const temperature = creativityToTemperature(params.creativity ?? 3);

  const res = await fetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      project_id: params.projectId,
      chapter_id: params.chapterId,
      chapter_content: params.chapterContent || '',
      message: params.message,
      action: params.action,
      temperature,
    }),
  });

  const reader = res.body?.getReader();
  if (!reader) throw new Error('no stream');
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const payload = line.slice(6).trim();
        if (payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload);
          if (parsed.text) {
            accumulated += parsed.text;
            onChunk(accumulated);
          }
        } catch { /* skip malformed */ }
      }
    }
  }
  return accumulated;
}
