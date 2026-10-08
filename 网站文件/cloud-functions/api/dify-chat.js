const DEFAULT_DIFY_API_BASE_URL = "https://api.dify.ai/v1";
const DEFAULT_ALLOWED_ORIGINS = [
  "https://awjh.design",
  "http://127.0.0.1:4183",
  "http://localhost:4183",
];
const MAX_BODY_BYTES = 16 * 1024;
const MAX_QUERY_LENGTH = 500;
const MAX_ID_LENGTH = 160;
const DEFAULT_TIMEOUT_MS = 55_000;
const MAX_TIMEOUT_MS = 55_000; // The deployment grants 60 seconds; leave time to return a safe error.
const DEFAULT_RATE_LIMIT_MAX = 10;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
const rateLimitBuckets = new Map();

function setting(env, name, fallback = "") {
  const value = env?.[name];
  return value == null ? fallback : String(value).trim();
}

function boundedInteger(value, fallback, minimum, maximum) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.min(Math.max(parsed, minimum), maximum) : fallback;
}

function allowedOrigins(env) {
  const configured = setting(env, "ALLOWED_ORIGINS")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return new Set(configured.length ? configured : DEFAULT_ALLOWED_ORIGINS);
}

function responseHeaders(origin, env) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
  };
  if (origin && allowedOrigins(env).has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(status, body, origin, env, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...responseHeaders(origin, env), ...extraHeaders },
  });
}

function inputError(code) {
  return Object.assign(new Error(code), { code });
}

async function readJsonBody(request) {
  const declaredSize = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredSize) && declaredSize > MAX_BODY_BYTES) {
    throw inputError("REQUEST_TOO_LARGE");
  }

  // Makers Cloud Functions expose a Web Request. Its body stream is not
  // consistently readable with getReader(); request.text() is the supported API.
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    throw inputError("REQUEST_TOO_LARGE");
  }

  let data;
  try {
    data = JSON.parse(raw || "{}");
  } catch {
    throw inputError("INVALID_JSON");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw inputError("INVALID_INPUT");
  }
  return data;
}

function cleanString(value, { required = false, maximum = MAX_ID_LENGTH } = {}) {
  if (value == null || value === "") {
    if (required) throw inputError("INVALID_INPUT");
    return "";
  }
  if (typeof value !== "string") throw inputError("INVALID_INPUT");
  const cleaned = value.trim();
  if ((required && !cleaned) || cleaned.length > maximum) throw inputError("INVALID_INPUT");
  return cleaned;
}

function consumeRateLimit(key, env, now = Date.now()) {
  const windowMs = boundedInteger(
    setting(env, "RATE_LIMIT_WINDOW_MS"), DEFAULT_RATE_LIMIT_WINDOW_MS, 10_000, 3_600_000,
  );
  const limit = boundedInteger(
    setting(env, "RATE_LIMIT_MAX_REQUESTS"), DEFAULT_RATE_LIMIT_MAX, 1, 100,
  );
  const current = rateLimitBuckets.get(key);
  if (!current || now - current.startedAt >= windowMs) {
    rateLimitBuckets.set(key, { startedAt: now, count: 1 });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (current.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - current.startedAt)) / 1000)),
    };
  }
  current.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

function cleanupRateLimits(env, now = Date.now()) {
  if (rateLimitBuckets.size < 500) return;
  const windowMs = boundedInteger(
    setting(env, "RATE_LIMIT_WINDOW_MS"), DEFAULT_RATE_LIMIT_WINDOW_MS, 10_000, 3_600_000,
  );
  for (const [key, value] of rateLimitBuckets) {
    if (now - value.startedAt > 2 * windowMs) rateLimitBuckets.delete(key);
  }
}

function apiMode(env) {
  const mode = setting(env, "DIFY_API_MODE", setting(env, "DIFY_API_TYPE", "chat")).toLowerCase();
  return ["workflow", "flow"].includes(mode) ? "workflow" : "chat";
}

function queryWithConciseGreeting(query) {
  // Match the entire message so a greeting before a business question does not
  // shorten the answer or change that question's meaning.
  if (!/^\s*(?:你好|您好|嗨|hi|hello|早上好|早安|上午好|中午好|下午好|晚上好|晚安)[\s?!？！。.]*$/i.test(query)) return query;
  return `${query}\n\n【仅针对本次纯问候的回复要求】` +
    "请用最多50个汉字简短回应，表明身份为魏佳豪的作品集助手，并邀请访客提出项目或岗位问题。" +
    "不要以第一人称“我”指代魏佳豪，不展开能力或项目细节。";
}

function queryWithVerifiedHubeiContext(query) {
  // This narrow addition covers field-level Hubei follow-ups such as
  // “它在数据结构化阶段处理哪些字段？” without changing the visitor's displayed question.
  if (/CRM|招商银行|对公|财资云|小招猫|C4D|三维视觉|3D|AI\s*数据自动化/i.test(query)) return query;
  const namesHubeiProject = /湖北|招聘助手/.test(query);
  const asksAboutDataFields = /数据结构化|岗位字段|字段|Schema|OCR|清洗|映射|提取|薪资.*区间|经验.*区间/i.test(query);
  const refersToDataFieldFollowUp = /数据结构化.*字段|字段.*数据结构化|岗位字段/.test(query);
  if (!((namesHubeiProject && asksAboutDataFields) || refersToDataFieldFollowUp)) return query;

  return `${query}\n\n【作品集已核实资料，仅用于当前问题确实涉及湖北招聘助手时】\n` +
    "数据结构化阶段处理的字段包括：企业、岗位、薪资、学历、经验、招聘要求；后续进行字段清洗，并映射到岗位 Schema。" +
    "原作品中明确确认的英文键名只有 company_name（企业）和 job_title（岗位）。薪资与经验会转换为区间；" +
    "其他字段的英文键名尚未确认，不要自行编造。如果当前对话讨论的是其他项目，请忽略这段资料。";
}

function upstreamPayload({ query, conversationId, user }, env) {
  const groundedQuery = queryWithConciseGreeting(queryWithVerifiedHubeiContext(query));
  if (apiMode(env) === "workflow") {
    const inputField = setting(env, "DIFY_INPUT_FIELD", "query") || "query";
    return {
      inputs: { [inputField]: groundedQuery },
      response_mode: "blocking",
      user,
      files: [],
    };
  }
  return {
    inputs: {},
    query: groundedQuery,
    response_mode: "blocking",
    conversation_id: conversationId,
    user,
    files: [],
  };
}

function answerFrom(data) {
  const candidates = [
    data?.answer,
    data?.data?.answer,
    data?.result,
    data?.output,
    data?.data?.text,
    data?.data?.outputs?.answer,
    data?.data?.outputs?.text,
    data?.message,
  ];
  return candidates.find((value) => typeof value === "string" && value.trim())?.trim() || "";
}

function removeThinkBlocks(answer) {
  const tags = /<\/?think\b[^>]*>/gi;
  let depth = 0;
  let keepFrom = 0;
  let result = "";
  let match;

  while ((match = tags.exec(answer)) !== null) {
    if (!match[0].startsWith("</")) {
      if (depth === 0) result += answer.slice(keepFrom, match.index);
      depth += 1;
    } else {
      // A malformed/unclosed block has no reliable boundary between private
      // reasoning and the final answer. Return no answer instead of guessing.
      if (depth === 0) return "";
      depth -= 1;
      if (depth === 0) {
        result += "\n";
        keepFrom = tags.lastIndex;
      }
    }
  }

  if (depth !== 0) return "";
  return (result + answer.slice(keepFrom)).trim();
}

function identifierFrom(data, name) {
  const candidates = [data?.[name], data?.data?.[name], data?.result?.[name], data?.data?.outputs?.[name]];
  return candidates.find((value) => typeof value === "string") || "";
}

function upstreamError(status) {
  if (status === 429) {
    return { status: 429, code: "AI_BUSY", message: "AI服务当前请求较多，请稍后再试。" };
  }
  if ([400, 404, 422].includes(status)) {
    return { status: 502, code: "AI_REQUEST_FAILED", message: "AI服务暂时无法处理这个问题，请换一种问法后重试。" };
  }
  return { status: 502, code: "AI_SERVICE_UNAVAILABLE", message: "AI助手暂时无法连接，请稍后重试。" };
}

export default async function onRequest(context) {
  const { request, env = {} } = context;
  const origin = request.headers.get("origin") || "";

  if (origin && !allowedOrigins(env).has(origin)) {
    return jsonResponse(403, { code: "ORIGIN_NOT_ALLOWED", message: "当前来源不允许访问AI服务。" }, "", env);
  }
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: responseHeaders(origin, env) });
  }
  if (request.method === "GET") {
    return jsonResponse(200, {
      status: "ok",
      configured: Boolean(setting(env, "DIFY_API_KEY")),
    }, origin, env);
  }
  if (request.method !== "POST") {
    return jsonResponse(405, { code: "METHOD_NOT_ALLOWED", message: "仅支持POST请求。" }, origin, env, {
      Allow: "GET, POST, OPTIONS",
    });
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return jsonResponse(415, { code: "UNSUPPORTED_MEDIA_TYPE", message: "请求格式必须为JSON。" }, origin, env);
  }

  let input;
  try {
    input = await readJsonBody(request);
  } catch (error) {
    if (error.code === "REQUEST_TOO_LARGE") {
      return jsonResponse(413, { code: "REQUEST_TOO_LARGE", message: "问题内容过长，请缩短后再试。" }, origin, env);
    }
    if (error.code === "INVALID_INPUT") {
      return jsonResponse(400, { code: "INVALID_INPUT", message: `请输入1至${MAX_QUERY_LENGTH}个字符的问题。` }, origin, env);
    }
    return jsonResponse(400, { code: "INVALID_JSON", message: "请求内容格式不正确。" }, origin, env);
  }

  let query;
  let conversationId;
  let user;
  try {
    query = cleanString(input.query, { required: true, maximum: MAX_QUERY_LENGTH });
    conversationId = cleanString(input.conversation_id, { maximum: MAX_ID_LENGTH });
    user = cleanString(input.user, { required: true, maximum: MAX_ID_LENGTH });
  } catch {
    return jsonResponse(400, { code: "INVALID_INPUT", message: `请输入1至${MAX_QUERY_LENGTH}个字符的问题。` }, origin, env);
  }

  cleanupRateLimits(env);
  const clientIp = typeof context.clientIp === "string" ? context.clientIp.trim() : "";
  const ipLimit = clientIp ? consumeRateLimit(`ip:${clientIp}`, env) : { allowed: true, retryAfterSeconds: 0 };
  const userLimit = consumeRateLimit(`user:${user}`, env);
  if (!ipLimit.allowed || !userLimit.allowed) {
    const retryAfterSeconds = Math.max(ipLimit.retryAfterSeconds, userLimit.retryAfterSeconds);
    return jsonResponse(429, { code: "RATE_LIMITED", message: "提问速度有点快，请稍后再试。" }, origin, env, {
      "Retry-After": String(retryAfterSeconds),
    });
  }

  const apiKey = setting(env, "DIFY_API_KEY");
  if (!apiKey) {
    return jsonResponse(503, { code: "SERVICE_NOT_CONFIGURED", message: "AI助手尚未完成服务配置，请稍后再试。" }, origin, env);
  }

  const baseUrl = setting(env, "DIFY_API_BASE_URL", DEFAULT_DIFY_API_BASE_URL).replace(/\/+$/, "");
  const endpoint = apiMode(env) === "workflow" ? "/workflows/run" : "/chat-messages";
  const timeoutMs = boundedInteger(
    setting(env, "DIFY_REQUEST_TIMEOUT_MS"), DEFAULT_TIMEOUT_MS, 5_000, MAX_TIMEOUT_MS,
  );
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const upstream = await fetch(`${baseUrl}${endpoint}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(upstreamPayload({ query, conversationId, user }, env)),
      signal: controller.signal,
    });
    if (!upstream.ok) {
      const mapped = upstreamError(upstream.status);
      return jsonResponse(mapped.status, { code: mapped.code, message: mapped.message }, origin, env);
    }
    const data = await upstream.json();
    const answer = removeThinkBlocks(answerFrom(data));
    if (!answer) {
      return jsonResponse(502, {
        code: "INVALID_AI_RESPONSE",
        message: "AI助手返回了无法识别的内容，请稍后重试。",
      }, origin, env);
    }
    return jsonResponse(200, {
      answer,
      conversation_id: identifierFrom(data, "conversation_id"),
      message_id: identifierFrom(data, "message_id"),
    }, origin, env);
  } catch (error) {
    if (error?.name === "AbortError") {
      return jsonResponse(504, { code: "AI_TIMEOUT", message: "AI回答超时，请重新尝试。" }, origin, env);
    }
    return jsonResponse(502, { code: "AI_SERVICE_UNAVAILABLE", message: "AI助手暂时无法连接，请稍后重试。" }, origin, env);
  } finally {
    clearTimeout(timer);
  }
}
