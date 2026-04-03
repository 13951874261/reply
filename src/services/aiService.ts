const DEFAULT_AI_API_BASE_URL = 'http://localhost:5050';
const DEFAULT_LUMINA_API_BASE = 'https://lumina.234124123.xyz';
const DEFAULT_LUMINA_MODEL = 'gemini-2.5-flash';

/** 为 true 时走本机 api_server；默认 false = 浏览器直连 Lumina */
function useLocalProxy(): boolean {
  const v = import.meta.env.VITE_AI_USE_LOCAL_PROXY;
  return v === '1' || v === 'true';
}

/** 避免 fetch 无限挂起 */
async function fetchWithTimeout(
  url: string,
  init: RequestInit | undefined,
  timeoutMs: number,
  timeoutHint: string,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (e) {
    const isAbort =
      (e instanceof DOMException && e.name === 'AbortError') ||
      (e instanceof Error && e.name === 'AbortError');
    if (isAbort) {
      throw new Error(`请求超时（>${timeoutMs / 1000}s）：${timeoutHint}`);
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

function getBaseUrl() {
  return import.meta.env.VITE_AI_API_BASE_URL ?? DEFAULT_AI_API_BASE_URL;
}

/**
 * 直连 Lumina：默认启用（除非 VITE_AI_USE_LOCAL_PROXY=1）。
 * 需 VITE_LUMINA_API_KEY；VITE_LUMINA_API_BASE 可选，默认 DEFAULT_LUMINA_API_BASE。
 */
function getLuminaDirectConfig(): { base: string; key: string } | null {
  if (useLocalProxy()) {
    return null;
  }
  const key = (import.meta.env.VITE_LUMINA_API_KEY ?? '').trim();
  let base = (import.meta.env.VITE_LUMINA_API_BASE ?? DEFAULT_LUMINA_API_BASE).trim().replace(/\/$/, '');
  if (!base) {
    base = DEFAULT_LUMINA_API_BASE;
  }
  if (!key) {
    throw new Error(
      [
        '当前为浏览器直连 Lumina（默认，不经过本机 5050）。',
        '请在 wli-engine-dashboard/.env 中设置 VITE_LUMINA_API_KEY=你的密钥 后执行 npm run dev。',
        '可选：VITE_LUMINA_API_BASE（默认已指向 lumina 网关）。',
        '若必须使用本机 api_server，请设置 VITE_AI_USE_LOCAL_PROXY=1。',
      ].join(' '),
    );
  }
  return { base, key };
}

function defaultModelId(): string {
  return (import.meta.env.VITE_LUMINA_DEFAULT_MODEL ?? DEFAULT_LUMINA_MODEL).trim() || DEFAULT_LUMINA_MODEL;
}

function formatAiError(
  status: number,
  data: Record<string, unknown> | null,
  baseUrl: string,
): string {
  const err = typeof data?.error === 'string' ? data.error : '';
  const hint = typeof data?.hint === 'string' ? data.hint : '';
  const fragment =
    typeof data?.response === 'string' && data.response ? `\n片段: ${data.response.slice(0, 500)}` : '';
  const parts = [`HTTP ${status}`, err || 'AI 引擎调用失败', hint, fragment].filter(Boolean);
  if (status === 0 || Number.isNaN(status)) {
    return `无法连接 ${baseUrl}（服务是否已启动？防火墙/地址是否与 VITE_AI_API_BASE_URL 一致？）`;
  }
  return parts.join('\n');
}

async function readSseChatCompletion(body: ReadableStream<Uint8Array>): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const obj = JSON.parse(payload) as {
          choices?: Array<{
            delta?: { content?: string };
            message?: { content?: string };
          }>;
        };
        const choice = obj.choices?.[0];
        const d = choice?.delta?.content;
        if (typeof d === 'string') full += d;
        const mc = choice?.message?.content;
        if (typeof mc === 'string') full += mc;
      } catch {
        /* ignore bad chunk */
      }
    }
  }
  return full;
}

export type LuminaModelRow = {
  id: string;
  owned_by?: string;
};

export async function fetchLuminaModels(): Promise<LuminaModelRow[]> {
  const direct = getLuminaDirectConfig();

  if (direct) {
    const response = await fetchWithTimeout(
      `${direct.base}/v1/models`,
      { method: 'GET', headers: { Authorization: `Bearer ${direct.key}` } },
      35_000,
      `请确认 ${direct.base} 可访问；若浏览器报 CORS，需在网关放行当前页面来源，或改用 VITE_AI_USE_LOCAL_PROXY=1 + 本机 api_server。`,
    );
    if (!response.ok) {
      const t = await response.text();
      throw new Error(`Lumina GET /v1/models HTTP ${response.status}: ${t.slice(0, 800)}`);
    }
    let data: Record<string, unknown>;
    try {
      data = (await response.json()) as Record<string, unknown>;
    } catch {
      throw new Error('模型列表响应不是 JSON');
    }
    const rows = data.data;
    if (!Array.isArray(rows)) {
      throw new Error('模型列表格式异常：缺少 data 数组');
    }
    return rows
      .filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object')
      .map((item) => {
        const id = typeof item.id === 'string' ? item.id : '';
        const owned_by = typeof item.owned_by === 'string' ? item.owned_by : undefined;
        return { id, owned_by };
      })
      .filter((row) => row.id.length > 0);
  }

  const baseUrl = getBaseUrl().replace(/\/$/, '');
  let response: Response;
  try {
    response = await fetchWithTimeout(
      `${baseUrl}/api/ai/models`,
      { method: 'GET' },
      35_000,
      `请确认本机已启动 api_server（默认 5050），且 ${baseUrl} 与 VITE_AI_API_BASE_URL 一致。`,
    );
  } catch (e) {
    if (e instanceof Error && e.message.includes('请求超时')) {
      throw e;
    }
    throw new Error(formatAiError(0, null, baseUrl));
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new Error(
      `HTTP ${response.status}：模型列表响应不是 JSON。请确认 ${baseUrl} 已启动 api_server。`,
    );
  }

  if (!response.ok || data?.status !== 'success') {
    throw new Error(formatAiError(response.status, data, baseUrl));
  }

  const rows = data?.data;
  if (!Array.isArray(rows)) {
    throw new Error('模型列表格式异常：缺少 data 数组');
  }

  return rows
    .filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object')
    .map((item) => {
      const id = typeof item.id === 'string' ? item.id : '';
      const owned_by = typeof item.owned_by === 'string' ? item.owned_by : undefined;
      return { id, owned_by };
    })
    .filter((row) => row.id.length > 0);
}

export type TestAiOptions = {
  model?: string;
  temperature?: number;
  /** 默认 true；直连时走流式解析 */
  stream?: boolean;
};

export async function testAiPrompt(prompt: string, options?: TestAiOptions): Promise<string> {
  const trimmedPrompt = prompt.trim();
  if (!trimmedPrompt) {
    throw new Error('prompt 不能为空');
  }

  const direct = getLuminaDirectConfig();

  if (direct) {
    const modelId = (options?.model && options.model.trim()) || defaultModelId();
    const useStream = options?.stream !== false;
    const payload: Record<string, unknown> = {
      model: modelId,
      messages: [{ role: 'user', content: trimmedPrompt }],
      stream: useStream,
    };
    if (options?.temperature != null) {
      payload.temperature = options.temperature;
    }

    const response = await fetchWithTimeout(
      `${direct.base}/v1/chat/completions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${direct.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      },
      300_000,
      `请确认 Lumina 可访问；若 CORS 拦截，请改用 VITE_AI_USE_LOCAL_PROXY=1 并启动 api_server。`,
    );

    if (!response.ok) {
      const t = await response.text();
      throw new Error(`Lumina chat HTTP ${response.status}: ${t.slice(0, 1200)}`);
    }

    if (!useStream) {
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (typeof content !== 'string') {
        throw new Error('非流式响应缺少 choices[0].message.content');
      }
      return content;
    }

    if (!response.body) {
      throw new Error('流式响应无 body');
    }
    return readSseChatCompletion(response.body);
  }

  const baseUrl = getBaseUrl().replace(/\/$/, '');
  const body: Record<string, unknown> = { prompt: trimmedPrompt };
  if (options?.model != null && options.model !== '') {
    body.model = options.model;
  }
  if (options?.temperature != null) {
    body.temperature = options.temperature;
  }
  if (options?.stream != null) {
    body.stream = options.stream;
  }

  let response: Response;
  try {
    response = await fetchWithTimeout(
      `${baseUrl}/api/ai/analyze`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      300_000,
      `请确认本机已启动 api_server，且 ${baseUrl} 正确。`,
    );
  } catch (e) {
    if (e instanceof Error && e.message.includes('请求超时')) {
      throw e;
    }
    throw new Error(formatAiError(0, null, baseUrl));
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new Error(
      `HTTP ${response.status}：响应不是 JSON。请确认地址为 AI 服务 ${baseUrl}，且已运行 api_server。`,
    );
  }

  if (response.ok && data?.status === 'success' && typeof data.response === 'string') {
    return data.response;
  }

  throw new Error(formatAiError(response.status, data, baseUrl));
}

export type TestAiMultimodalOptions = {
  model?: string;
  temperature?: number;
};

/**
 * 浏览器直连 Lumina 的多模态调用：传入图片 dataURL（data:image/...;base64,...）。
 * 仅在直连模式下启用；走本机代理时建议由后端实现多模态转发（避免密钥进入前端包）。
 */
export async function testAiMultimodal(
  textPrompt: string,
  imageDataUrls: string[],
  options?: TestAiMultimodalOptions,
): Promise<string> {
  const trimmedPrompt = textPrompt.trim();
  if (!trimmedPrompt) {
    throw new Error('prompt 不能为空');
  }

  const direct = getLuminaDirectConfig();
  if (!direct) {
    throw new Error('当前为本机代理模式，暂未实现多模态转发。请改为浏览器直连 Lumina，或在后端补齐该能力。');
  }

  const modelId = (options?.model && options.model.trim()) || defaultModelId();
  const base = `${direct.base}/v1/chat/completions`;

  const tooLarge = imageDataUrls.find((u) => u.length > 8_000_000);
  if (tooLarge) {
    throw new Error('图片过大（dataURL 超过约 8MB）。请压缩图片或减少分辨率后重试。');
  }

  const build = (mode: 'openai' | 'openai_flat' | 'images_field'): Record<string, unknown> => {
    const common: Record<string, unknown> = {
      model: modelId,
      stream: false,
    };
    if (options?.temperature != null) {
      common.temperature = options.temperature;
    }

    if (mode === 'images_field') {
      // 部分网关用 images 字段（非标准 OpenAI，但有些兼容层这么做）
      return {
        ...common,
        messages: [{ role: 'user', content: trimmedPrompt }],
        images: imageDataUrls,
      };
    }

    const imageParts =
      mode === 'openai_flat'
        ? imageDataUrls.map((url) => ({ type: 'image_url', image_url: url }))
        : imageDataUrls.map((url) => ({ type: 'image_url', image_url: { url } }));

    return {
      ...common,
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: trimmedPrompt }, ...imageParts],
        },
      ],
    };
  };

  const attempt = async (payload: Record<string, unknown>) => {
    const response = await fetchWithTimeout(
      base,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${direct.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      },
      300_000,
      `请确认 Lumina 可访问；若 CORS 拦截，请改用 VITE_AI_USE_LOCAL_PROXY=1 并启动 api_server。`,
    );
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`Lumina multimodal chat HTTP ${response.status}: ${text.slice(0, 2000)}`);
    }
    const data = JSON.parse(text) as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string') {
      throw new Error('多模态响应缺少 choices[0].message.content');
    }
    return content;
  };

  try {
    return await attempt(build('openai'));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // 422 通常是网关 schema 校验失败或模型不支持图片；尝试两种兼容格式
    if (msg.includes('HTTP 422')) {
      try {
        return await attempt(build('openai_flat'));
      } catch {
        return await attempt(build('images_field'));
      }
    }
    throw e;
  }

  // unreachable
}
