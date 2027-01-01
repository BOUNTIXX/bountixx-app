/**
 * Which model each AI provider runs, kept in one place because providers retire
 * models. Override with GROQ_MODEL or GEMINI_MODEL instead of changing code.
 */
export const GROQ_MODEL = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-3.6-flash";

export const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
export const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

/** Short thinking keeps replies quick and inside the free plan's per-minute token limit. */
export const GROQ_REASONING = GROQ_MODEL.startsWith("openai/gpt-oss")
  ? { reasoning_effort: "low", include_reasoning: false }
  : {};

/** Thinking counts toward a reply's limit, so even a one-line verdict needs room. */
export const SHORT_REPLY_TOKENS = 1024;
