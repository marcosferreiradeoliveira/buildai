import { countValidSolutionCases } from "./leadSegmentSolutions";

export type ImplementationIdeasPromptContext = {
  companyName: string;
  segmentSlug?: string;
  primaryGoal?: string;
  websiteUrl: string;
  solutionCases?: Array<{ title: string; description: string }>;
  pageText?: string;
};

const stripHtmlToText = (html: string): string =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const buildImplementationIdeasUserPrompt = (
  ctx: ImplementationIdeasPromptContext,
): string => {
  const hasCases = countValidSolutionCases(ctx.solutionCases) > 0;
  const casesBlock =
    hasCases ?
      ctx.solutionCases!
        .slice(0, 6)
        .map((item, index) => `${index + 1}. ${item.title} — ${item.description.slice(0, 160)}`)
        .join("\n")
    : "Nenhuma frente operacional estruturada encontrada.";

  const siteExcerpt = ctx.pageText ? stripHtmlToText(ctx.pageText).slice(0, 8_000) : "";

  return [
    `Empresa: ${ctx.companyName}`,
    `Segmento: ${ctx.segmentSlug ?? "não informado"}`,
    `Site: ${ctx.websiteUrl}`,
    `Objetivo de negócio (se confiável): ${ctx.primaryGoal ?? "não informado — revisar"}`,
    "",
    "Frentes operacionais identificadas (não copie literalmente):",
    casesBlock,
    "",
    siteExcerpt ? `Trecho do site (ignore cookies/menu/privacidade/vitrine):\n${siteExcerpt}` : "",
  ]
    .filter(Boolean)
    .join("\n");
};

export const buildImplementationIdeasSystemPrompt = (
  _ctx: ImplementationIdeasPromptContext,
): string => `Você é consultor da BuildAI. Posicionamento: sistema sob medida para PMEs. WhatsApp é só canal de conversa, nunca o produto pitchado.

Gere exatamente 3 implementationIdeas.

Cada proposta:
- title: curto (dor ou sistema)
- description: dor provável + como o sistema resolve, em linguagem CONDICIONAL ("se hoje vocês fazem X na mão…")
- metric: sinal de necessidade (sem %, sem economia inventada, sem prazo/preço)
- category: "Automação com IA" | "MicroSaaS" | "IA generativa" | "Software sob medida"

PROIBIDO:
- citar trecho literal do site / slogans / cookies / Meta Ads / Lei Rouanet / PRONAC
- prometer ganho, economia, ROI, número inventado
- genérico tipo "automatizar operações relacionados a…"
- oferecer "atendente de WhatsApp" como produto principal

Priorize alvos de outbound: distribuidora/atacado, franquia/rede, contabilidade média.

Responda APENAS JSON: { "implementationIdeas": [ { "category", "title", "description", "metric" }, ... ] }`;
