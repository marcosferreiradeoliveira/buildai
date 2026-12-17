import { sanitizeCompanyName } from "./leadWebsiteExtract";
import { resolveImplementationIdeas } from "./leadSegmentSolutions";
import { cleanIdeaTitleForDisplay } from "./leadIdeaFormatting";
import type { LeadImplementationIdea, LeadSolutionCase } from "@/types/lead";

export type OutreachEmailInput = {
  companyName: string;
  contactName?: string;
  segmentSlug?: string;
  primaryGoal?: string;
  implementationIdeas?: LeadImplementationIdea[];
  solutionCases?: LeadSolutionCase[];
  /** Só use no follow-up — e-mail frio NÃO inclui link. */
  landingUrl?: string;
  includeLandingLink?: boolean;
  newsHighlight?: string;
};

export type OutreachEmail = {
  subject: string;
  body: string;
  bodyHtml: string;
};

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const wrapEmailHtml = (inner: string): string =>
  `<!DOCTYPE html><html><body style="margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.65;color:#1e293b;background:#ffffff;"><div style="max-width:600px;padding:8px 4px;">${inner}</div></body></html>`;

const pickObservation = (input: OutreachEmailInput, company: string): string => {
  const goal = input.primaryGoal?.trim();
  if (goal && goal.length >= 20) {
    return `Olhando a operação da ${company}, notei um ponto que costuma travar quando ${goal.charAt(0).toLowerCase()}${goal.slice(1).replace(/\.$/, "")}.`;
  }
  const idea = input.implementationIdeas?.[0] ?? resolveImplementationIdeas({
    solutionCases: input.solutionCases,
    segmentSlug: input.segmentSlug,
    companyName: company,
    primaryGoal: input.primaryGoal,
  })[0];
  if (idea) {
    const title = cleanIdeaTitleForDisplay(idea.title);
    return `Na ${company}, um processo que costuma ficar manual — ligado a ${title.toLowerCase()} — costuma consumir tempo da equipe sem aparecer no dia a dia.`;
  }
  return `Na ${company}, processos que ainda andam no WhatsApp, planilha ou e-mail costumam virar gargalo quando o volume sobe.`;
};

const pickQuestion = (input: OutreachEmailInput): string => {
  const idea = input.implementationIdeas?.[0];
  if (idea?.title) {
    return `Hoje isso ainda passa por alguém da equipe no dia a dia, ou já tem algum fluxo combinado?`;
  }
  return `Como vocês acompanham isso hoje na prática?`;
};

/** Primeira mensagem fria: observação + pergunta. Sem link, sem pitch, sem diagnóstico. */
export const buildOutreachEmail = (input: OutreachEmailInput): OutreachEmail => {
  const company = sanitizeCompanyName(input.companyName) || "sua empresa";
  const contact = input.contactName?.trim();
  const greeting = contact ? `Olá, ${contact},` : `Olá,`;
  const greetingHtml = contact
    ? `Olá, <strong>${escapeHtml(contact)}</strong>,`
    : `Olá,`;

  const observation = pickObservation(input, company);
  const question = pickQuestion(input);

  const followUp =
    input.includeLandingLink && input.landingUrl
      ? `\n\nSe fizer sentido, depois alinhamos uma conversa de 30 min com o Marcos — posso te mandar o material que montamos.`
      : `\n\nSe fizer sentido, o próximo passo é uma conversa de 30 min com o Marcos.`;

  const followUpHtml =
    input.includeLandingLink && input.landingUrl
      ? `<p style="margin:0 0 20px;">Se fizer sentido, depois alinhamos uma conversa de 30 min com o Marcos — posso te mandar o material que montamos.</p>`
      : `<p style="margin:0 0 20px;">Se fizer sentido, o próximo passo é uma conversa de 30 min com o Marcos.</p>`;

  const body = `${greeting}

${observation}

${question}${followUp}

Abraço,
Marcos, da BuildAI`;

  const bodyHtml = wrapEmailHtml(`
<p style="margin:0 0 16px;">${greetingHtml}</p>
<p style="margin:0 0 16px;">${escapeHtml(observation)}</p>
<p style="margin:0 0 16px;">${escapeHtml(question)}</p>
${followUpHtml}
<p style="margin:0;">Abraço,<br><strong>Marcos, da BuildAI</strong></p>
`);

  return {
    subject: `${company} — uma dúvida rápida`,
    body: body.replace(/\n{3,}/g, "\n\n").trim(),
    bodyHtml,
  };
};

export const buildMailtoUrl = (to: string | undefined, subject: string, body: string): string => {
  const params = new URLSearchParams();
  params.set("subject", subject);
  params.set("body", body);
  const address = to?.trim() ?? "";
  return address ? `mailto:${address}?${params.toString()}` : `mailto:?${params.toString()}`;
};
