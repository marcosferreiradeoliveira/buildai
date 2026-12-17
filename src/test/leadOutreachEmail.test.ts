import { describe, expect, it } from "vitest";
import { buildOutreachEmail } from "../lib/leadOutreachEmail";

describe("leadOutreachEmail", () => {
  it("cold email: observation + question, no link, no free diagnostic, signed Marcos", () => {
    const email = buildOutreachEmail({
      companyName: "Modus Inovandi",
      contactName: "Ana",
      primaryGoal: "organizar orçamentos e follow-up comercial",
      implementationIdeas: [
        {
          category: "Software sob medida",
          title: "Fila de orçamentos",
          description:
            "Se hoje os orçamentos andam em planilha, um sistema sob medida centraliza status e próximos passos.",
          metric: "Sinal: follow-up manual recorrente",
        },
      ],
      landingUrl: "https://buildai.dev.br/lp/modus-inovandi-tecnologia-ab12",
    });

    expect(email.subject).toContain("Modus Inovandi");
    expect(email.subject).not.toMatch(/diagnóstico/i);
    expect(email.body).toContain("Olá, Ana");
    expect(email.body).toContain("Marcos, da BuildAI");
    expect(email.body).not.toContain("Equipe BuildAI");
    expect(email.body).not.toMatch(/diagnóstico gratuito/i);
    expect(email.body).not.toContain("https://buildai.dev.br/lp/");
    expect(email.body).toMatch(/\?/);
    expect(email.bodyHtml).toContain("Marcos, da BuildAI");
    expect(email.bodyHtml).not.toMatch(/diagnóstico gratuito/i);
  });

  it("falls back without ideas", () => {
    const email = buildOutreachEmail({
      companyName: "Distribuidora Norte",
      segmentSlug: "varejo",
    });

    expect(email.body).toContain("Distribuidora Norte");
    expect(email.body).toContain("Marcos, da BuildAI");
    expect(email.body).not.toContain("https://");
  });
});
