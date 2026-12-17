import { describe, expect, it } from "vitest";
import {
  buildIdeasFromSolutionCases,
  getSegmentImplementationIdeas,
  inferSegmentForIdeas,
  mergeImplementationIdeas,
  resolveImplementationIdeas,
} from "../lib/leadSegmentSolutions";

describe("leadSegmentSolutions", () => {
  it("returns ESG-specific ideas for esg segment", () => {
    const ideas = getSegmentImplementationIdeas("esg", "ESG Soluções");
    expect(ideas.length).toBeGreaterThanOrEqual(3);
    expect(ideas.some((item) => /esg|sustentab/i.test(item.title + item.description))).toBe(true);
  });

  it("pads partial AI ideas to at least 3 with segment fallbacks", () => {
    const merged = mergeImplementationIdeas(
      [
        {
          category: "Automação com IA",
          title: "Automação pontual",
          description:
            "Uma proposta incompleta que a IA retornou quando não havia cases no site do cliente.",
          metric: "Ganho operacional",
        },
      ],
      "esg",
      "ESG Soluções",
    );

    expect(merged.length).toBeGreaterThanOrEqual(3);
    expect(merged[0].title).toBe("Automação pontual");
  });

  it("builds personalized ideas from solution cases", () => {
    const ideas = buildIdeasFromSolutionCases(
      [
        {
          title: "A Bridge3 integra a Rede Brasil do Pacto Global da ONU",
          description: "Atuação em sustentabilidade e impacto social com empresas parceiras.",
        },
      ],
      "Bridge3",
      "Integração com a Rede Brasil do Pacto Global.",
    );

    expect(ideas).toHaveLength(4);
    expect(ideas[0].description).toMatch(/rede brasil|sustentabilidade|se hoje/i);
    expect(ideas[0].description).not.toMatch(/^Para a /i);
    expect(ideas[0].description).not.toMatch(/relacionados a/i);
    expect(ideas[0].description).not.toContain("…");
    expect(ideas[0].metric).toMatch(/Sinal:/);
  });

  it("builds 4 ideas from a single solution case", () => {
    const ideas = buildIdeasFromSolutionCases(
      [{ title: "Jornada Digital ESG", description: "Suporte digital em todas as etapas da jornada ESG." }],
      "ESG Soluções",
    );

    expect(ideas).toHaveLength(4);
    expect(new Set(ideas.map((item) => item.category)).size).toBeGreaterThanOrEqual(3);
    expect(ideas[0].title).toBe("Automação operacional");
    expect(ideas[0].description.toLowerCase()).toContain("jornada digital esg");
    expect(ideas[0].description).not.toMatch(/^Para a /i);
    expect(ideas[0].description).not.toContain("aplicável a");
    expect(ideas[0].description).not.toMatch(/relacionados a/i);
    expect(ideas[0].metric).toMatch(/Sinal:/);
  });

  it("infers esg segment from company name for fallbacks", () => {
    expect(inferSegmentForIdeas("tecnologia", "ESG Soluções", "jornada ESG")).toBe("esg");
  });

  it("infers atacado over varejo for Assaí-like names", () => {
    expect(inferSegmentForIdeas("varejo", "Assaí Atacadista", "lojas")).toBe("atacado");
    const ideas = getSegmentImplementationIdeas("atacado", "Assaí");
    expect(ideas.some((item) => /pedido|estoque|rota|representante/i.test(item.title))).toBe(true);
    expect(ideas.every((item) => !/relacionados a/i.test(item.description))).toBe(true);
  });

  it("ignores cookie and store chrome as solution cases", () => {
    const ideas = buildIdeasFromSolutionCases(
      [
        {
          title: "Performance Cookies",
          description: "These cookies allow us to count visits and traffic sources so we can measure.",
        },
        {
          title: "Loja Assaí Boa Vista-RR",
          description: "Endereço da unidade com CNPJ e Powered by no rodapé da página da loja.",
        },
      ],
      "Assaí",
    );
    expect(ideas).toHaveLength(0);
  });

  it("resolves at least 3 ideas when only one case exists and no stored ideas", () => {
    const ideas = resolveImplementationIdeas({
      solutionCases: [
        { title: "Jornada Digital ESG", description: "Da transmissão do conhecimento à aplicação prática em ESG." },
      ],
      segmentSlug: "tecnologia",
      companyName: "ESG Soluções",
      primaryGoal: "Jornada ESG para organizações.",
    });

    expect(ideas.length).toBeGreaterThanOrEqual(3);
  });
});
