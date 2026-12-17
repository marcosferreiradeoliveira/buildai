import {
  filterValidCases,
  isInvalidCity,
  isInvalidCompanyName,
  isSiteChromeOrNoise,
  resolveBusinessPrimaryGoal,
  sanitizeCompanyName,
  type LeadImplementationIdea,
  type LeadSolutionCase,
  type LeadWebsiteExtract,
} from "./leadWebsiteExtract";

const ALLOWED_SEGMENTS = [
  "educacao",
  "saude",
  "atacado",
  "varejo",
  "tecnologia",
  "juridico",
  "comunicacao",
  "esg",
] as const;

const ALLOWED_CATEGORIES = [
  "Automação com IA",
  "MicroSaaS",
  "IA generativa",
  "Software sob medida",
] as const;

const MAX_INPUT_CHARS = 14_000;

const normalizeCompanyName = (
  aiName: string | undefined,
  fallback: LeadWebsiteExtract,
): string | undefined => {
  const trimmed = aiName?.trim();
  if (trimmed) {
    const cleaned = sanitizeCompanyName(trimmed);
    if (!isInvalidCompanyName(cleaned)) return cleaned;
  }
  if (fallback.companyName) {
    const cleaned = sanitizeCompanyName(fallback.companyName);
    if (!isInvalidCompanyName(cleaned)) return cleaned;
  }
  return undefined;
};

export type LeadAiExtractInput = {
  websiteUrl: string;
  pageText: string;
  fallback: LeadWebsiteExtract;
};

type AiLeadPayload = {
  companyName?: string;
  city?: string;
  primaryGoal?: string;
  segmentSlug?: string;
  solutionCases?: Array<{ title?: string; description?: string }>;
  implementationIdeas?: Array<{
    title?: string;
    category?: string;
    description?: string;
    metric?: string;
  }>;
};

const stripHtmlToText = (html: string): string =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const buildPageTextForAi = (html: string, extract: LeadWebsiteExtract): string => {
  const plain = stripHtmlToText(html);
  const casesSummary = extract.solutionCases
    .slice(0, 6)
    .map((item, index) => `${index + 1}. ${item.title}`)
    .join("\n");

  const header = [
    `URL: ${extract.websiteUrl}`,
    extract.rawTitle ? `Título: ${extract.rawTitle}` : "",
    extract.rawDescription ? `Meta: ${extract.rawDescription}` : "",
    extract.companyName ? `Empresa (heurística): ${extract.companyName}` : "",
    extract.segmentSlug ? `Segmento sugerido: ${extract.segmentSlug}` : "",
    casesSummary ? `Cases no site:\n${casesSummary}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const body = plain.slice(0, MAX_INPUT_CHARS);
  return `${header}\n\nConteúdo:\n${body}`;
};

export const getOpenAiApiKey = (): string | undefined => {
  const key = process.env.OPENAI_API_KEY?.trim();
  return key || undefined;
};

const parseAiCases = (items: AiLeadPayload["solutionCases"], websiteUrl: string): LeadSolutionCase[] => {
  if (!Array.isArray(items)) return [];

  const mapped = items
    .map((item) => ({
      title: typeof item.title === "string" ? item.title.trim() : "",
      description: typeof item.description === "string" ? item.description.trim() : "",
      category: "Identificado por IA",
      sourceUrl: websiteUrl,
    }))
    .filter((item) => item.title && item.description);

  return filterValidCases(mapped).slice(0, 4);
};

const normalizeCategory = (value: string | undefined): string => {
  const trimmed = value?.trim() ?? "";
  const match = ALLOWED_CATEGORIES.find((c) => c.toLowerCase() === trimmed.toLowerCase());
  return match ?? "Software sob medida";
};

export const parseImplementationIdeas = (
  items: AiLeadPayload["implementationIdeas"],
): LeadImplementationIdea[] => {
  if (!Array.isArray(items)) return [];

  const bannedGain =
    /\d+\s*%|economize|economia de|roi|faturamento|aumente suas vendas|garanta|promessa|em \d+ dias/i;
  const bannedGeneric = /automatizar opera[cç][oõ]es relacionados? a/i;
  const bannedLiteralVitrine = /veja como um projeto|lei rouanet|\bpronac\b|cookie|meta ads/i;

  const parsed = items
    .map((item) => ({
      title: typeof item.title === "string" ? item.title.trim() : "",
      category: normalizeCategory(item.category),
      description: typeof item.description === "string" ? item.description.trim() : "",
      metric: typeof item.metric === "string" ? item.metric.trim() : "Sinal: processo manual recorrente",
    }))
    .filter(
      (item) =>
        item.title.length >= 8 &&
        item.title.length <= 90 &&
        item.description.length >= 40 &&
        item.description.length <= 320 &&
        item.metric.length >= 8 &&
        item.metric.length <= 120 &&
        !bannedGain.test(`${item.title} ${item.description} ${item.metric}`) &&
        !bannedGeneric.test(item.description) &&
        !bannedLiteralVitrine.test(`${item.title} ${item.description}`) &&
        !isSiteChromeOrNoise(`${item.title} ${item.description}`),
    );

  const seen = new Set<string>();
  const unique: LeadImplementationIdea[] = [];
  for (const item of parsed) {
    const key = item.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
    if (unique.length >= 3) break;
  }

  return unique;
};

const normalizeAiPayload = (payload: AiLeadPayload, fallback: LeadWebsiteExtract): LeadWebsiteExtract => {
  const segmentSlug = ALLOWED_SEGMENTS.includes(
    payload.segmentSlug?.toLowerCase() as (typeof ALLOWED_SEGMENTS)[number],
  )
    ? payload.segmentSlug!.toLowerCase()
    : fallback.segmentSlug;

  const solutionCases = parseAiCases(payload.solutionCases, fallback.websiteUrl);
  const implementationIdeas = parseImplementationIdeas(payload.implementationIdeas);

  const companyName = normalizeCompanyName(payload.companyName, fallback) ?? fallback.companyName;
  const goalResolved = resolveBusinessPrimaryGoal([payload.primaryGoal, fallback.primaryGoal]);

  return {
    ...fallback,
    companyName,
    city:
      payload.city?.trim() && !isInvalidCity(payload.city) ? payload.city.trim() : fallback.city,
    primaryGoal: goalResolved.primaryGoal,
    needsReview: goalResolved.needsReview,
    goalConfidence: goalResolved.goalConfidence,
    segmentSlug,
    solutionCases: solutionCases.length ? solutionCases : fallback.solutionCases,
    implementationIdeas: implementationIdeas.length
      ? implementationIdeas
      : fallback.implementationIdeas,
  };
};

const SYSTEM_PROMPT = `Você extrai dados de sites B2B para a BuildAI (sistemas sob medida para PMEs).
IGNORE totalmente: banner de cookies, privacidade, menu, rodapé, slogans, texto de vitrine ao cliente final, Meta Ads/pixel, Lei Rouanet/PRONAC, "veja como um projeto é avaliado".
FOQUE só em operação interna: o que vende, para quem (B2B), canais, equipe/filiais, catálogo, agendamento, orçamento, entrega, cobrança.

Responda APENAS JSON válido com:
- companyName: nome REAL da marca (nunca Home/Menu/Contato)
- city (sede explícita ou null)
- primaryGoal: objetivo de NEGÓCIO inferido em 1 frase (terceira pessoa). Se não houver confiança, use null — NUNCA cookie, medição, privacidade ou slogan.
- segmentSlug (${ALLOWED_SEGMENTS.join("|")})
- solutionCases (0 a 3): frentes reais de operação/serviço (não FAQ, não vitrine B2C genérica)
- implementationIdeas (exatamente 3): sistema sob medida que a BuildAI construiria.
  Cada item: category (${ALLOWED_CATEGORIES.map((c) => `"${c}"`).join("|")}), title (curto), description (dor provável + como o sistema resolve, linguagem CONDICIONAL: "se hoje vocês fazem X na mão..."; NUNCA cite trecho literal do site; NUNCA prometa ganho/%, economia, prazo ou preço), metric (sinal de necessidade, sem número inventado).
Prospecção fria prioriza: distribuidora/atacado, franquia/rede, contabilidade média — não clínica/escola pequena.
NÃO invente cases. Varie categorias.`;

export const enrichLeadExtractWithAi = async (
  input: LeadAiExtractInput,
): Promise<LeadWebsiteExtract> => {
  const apiKey = getOpenAiApiKey();
  if (!apiKey) return input.fallback;

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const userContent = buildPageTextForAi(input.pageText, input.fallback);

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error("OpenAI lead extract failed:", response.status, errText.slice(0, 300));
    return input.fallback;
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) return input.fallback;

  try {
    const parsed = JSON.parse(content) as AiLeadPayload;
    return normalizeAiPayload(parsed, input.fallback);
  } catch {
    return input.fallback;
  }
};
