/** Well-known AI services that speak the OpenAI chat format. Free plans first, then credits and paid. Model names change often, so the box stays editable. */
export interface AiPreset {
  key: string;
  name: string;
  baseUrl: string;
  models: string[];
  keys: string;
  note: string;
}

const preset = (key: string, name: string, baseUrl: string, models: string[], keys: string, note: string): AiPreset => ({ key, name, baseUrl, models, keys, note });

export const AI_PRESETS: AiPreset[] = [
  preset("gemini", "Google AI Studio (Gemini)", "https://generativelanguage.googleapis.com/v1beta/openai", ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash"], "aistudio.google.com/apikey", "Has a free plan."),
  preset("groq", "Groq", "https://api.groq.com/openai/v1", ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"], "console.groq.com/keys", "Has a free plan."),
  preset("openrouter", "OpenRouter", "https://openrouter.ai/api/v1", ["openrouter/free", "nvidia/nemotron-3.5-super-vl:free", "google/gemma-4-26b-a4b-it:free", "z-ai/glm-5.3:free"], "openrouter.ai/keys", "Free models: 50 requests a day, 1000 after buying 10 credits."),
  preset("cloudflare", "Cloudflare Workers AI", "https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1", ["@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/google/gemma-4-26b-a4b-it"], "dash.cloudflare.com (AI, Workers AI)", "Has a free daily allowance. Put your Account ID in the address."),
  preset("sambanova", "SambaNova", "https://api.sambanova.ai/v1", ["gpt-oss-120b", "gemma-4-31B-it"], "cloud.sambanova.ai", "Asks for a payment method."),
  preset("nvidia", "NVIDIA NIM", "https://integrate.api.nvidia.com/v1", ["nvidia/nemotron-3.5-super-vl-120b-a12b", "nvidia/nemotron-3.5-lightning-30b-a3b", "nvidia/nemotron-3-ultra-550b-a55b"], "build.nvidia.com", "Free for trying out."),
  preset("zai", "Z.ai", "https://api.z.ai/api/paas/v4", ["glm-4.7-flash", "GLM-4.5-Flash", "GLM-4.6V-Flash"], "z.ai", "Has free models."),
  preset("cohere", "Cohere", "https://api.cohere.ai/compatibility/v1", ["command-a-plus-05-2026"], "dashboard.cohere.com/api-keys", "Free trial key."),
  preset("vaaya", "Vaaya", "https://vaaya.ai/api/llm/v1", [], "vaaya.ai", "Type the model name they give you."),
  preset("alibaba", "Alibaba Qwen (Singapore)", "https://dashscope-intl.aliyuncs.com/compatible-mode/v1", ["qwen3.8-max", "qwen4-max", "qwen-plus-2025-01-25"], "alibabacloud.com (Model Studio)", "Runs on credits."),
  preset("scaleway", "Scaleway", "https://api.scaleway.ai/v1", ["mistral-small-3.2-24b-instruct-2506"], "console.scaleway.com", "Runs on credits."),
  preset("cerebras", "Cerebras", "https://api.cerebras.ai/v1", ["gpt-oss-120b", "qwen-3.8-27b"], "cloud.cerebras.ai", "Paid."),
  preset("mistral", "Mistral", "https://api.mistral.ai/v1", ["mistral-small-latest"], "console.mistral.ai/api-keys", "Paid."),
  preset("together", "Together AI", "https://api.together.ai/v1", ["Prism-ML/Ternary-Bonsai-27B"], "api.together.ai", "Paid."),
];
