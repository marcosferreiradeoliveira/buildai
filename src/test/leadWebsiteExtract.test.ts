import { describe, expect, it } from "vitest";
import {
  extractCasesFromWebsiteHtml,
  normalizeWebsiteUrl,
  parseLeadFromWebsiteHtml,
  sanitizeCompanyName,
  sanitizeMarkdownText,
} from "@/lib/leadWebsiteExtract";
import { parseImplementationIdeas } from "@/lib/leadWebsiteExtractAi";

describe("leadWebsiteExtract", () => {
  it("normalizes urls without protocol", () => {
    expect(normalizeWebsiteUrl("alter.com.br")).toBe("https://alter.com.br");
  });

  it("extracts company and description from html metadata", () => {
    const html = `
      <html>
        <head>
          <title>Alter Educação | Plataforma de ensino</title>
          <meta property="og:site_name" content="Alter Educação" />
          <meta name="description" content="Soluções digitais para escolas em São Paulo." />
        </head>
      </html>
    `;

    const result = parseLeadFromWebsiteHtml(html, "https://alter.com.br");

    expect(result.companyName).toBe("Alter Educação");
    expect(result.primaryGoal).toContain("Soluções digitais");
    expect(result.segmentSlug).toBe("educacao");
    expect(result.city).toBe("São Paulo");
    expect(result.solutionCases).toEqual([]);
  });

  it("never uses cookie banner text as primary goal", () => {
    const html = `
      <html>
        <head>
          <title>Oráculo Cultural</title>
          <meta property="og:site_name" content="Oráculo Cultural" />
          <meta name="description" content="Cookies e medição (Meta Ads) Usamos o pixel Meta para campanhas." />
        </head>
        <body><p>Aceitar todos os cookies. Política de privacidade.</p></body>
      </html>
    `;

    const result = parseLeadFromWebsiteHtml(html, "https://oraculo.example");
    expect(result.primaryGoal ?? "").not.toMatch(/cookie|meta\s*ads|pixel/i);
    expect(result.needsReview).toBe(true);
  });

  it("extracts cases from portfolio sections as possible solutions", () => {
    const html = `
      <section id="portfolio">
        <h2>Cases</h2>
        <h3>Plataforma de Matrículas</h3>
        <p>Automatizamos captação e conversão de alunos com fluxos omnichannel para escolas de médio e grande porte.</p>
        <h3>Retenção Acadêmica</h3>
        <p>Painel preditivo com alertas de evasão e recomendações de intervenção para coordenadores pedagógicos.</p>
      </section>
    `;

    const cases = extractCasesFromWebsiteHtml(html, "https://alter.com.br");

    expect(cases.length).toBeGreaterThanOrEqual(2);
    expect(cases[0]?.title).toContain("Matrículas");
    expect(cases[0]?.description.length).toBeGreaterThan(20);
  });

  it("rejects consumer FAQ articles as portfolio cases", () => {
    const html = `
      <h3>Direito ao arrependimento de compra ou serviço</h3>
      <p>O direito de arrependimento vale, em regra, para contratações feitas fora do estabelecimento comercial, conforme o Código de Defesa do Consumidor artigo 49.</p>
      <h3>Qual seu problema de consumo?</h3>
      <p>Digite seu problema de consumo Ordenar por relevância.</p>
    `;

    const cases = extractCasesFromWebsiteHtml(html, "https://idc.org.br");
    expect(cases).toEqual([]);
  });

  it("does not infer city from em regra", () => {
    const html = `
      <html>
        <head><title>IDC</title></head>
        <body><p>O direito vale, em regra, para contratações em São Paulo.</p></body>
      </html>
    `;
    const result = parseLeadFromWebsiteHtml(html, "https://idc.org.br");
    expect(result.city).toBe("São Paulo");
  });

  it("infers juridico segment for consumer defense sites", () => {
    const html = `
      <html>
        <head>
          <title>Instituto de Defesa de Consumidores</title>
          <meta name="description" content="Defesa do consumidor e orientação jurídica." />
        </head>
      </html>
    `;
    const result = parseLeadFromWebsiteHtml(html, "https://idc.org.br");
    expect(result.segmentSlug).toBe("juridico");
  });

  it("parses AI implementation ideas with valid shape", () => {
    const ideas = parseImplementationIdeas([
      {
        category: "Automação com IA",
        title: "Triagem de demandas do consumidor",
        description:
          "Classificação automática de relatos recebidos pelo instituto, com priorização por tema e urgência para a equipe jurídica.",
        metric: "Menos tempo na triagem manual",
      },
      {
        category: "MicroSaaS",
        title: "Base de conhecimento jurídica",
        description:
          "Portal com busca semântica em legislação e orientações para padronizar respostas da equipe de defesa do consumidor.",
        metric: "Respostas consistentes em escala",
      },
    ]);

    expect(ideas).toHaveLength(2);
    expect(ideas[0]?.category).toBe("Automação com IA");
    expect(ideas[0]?.title).toContain("Triagem");
  });

  it("rejects Home as company name and uses hostname brand", () => {
    const html = `
      <html>
        <head><title>Home</title></head>
        <body><p>ESG e sustentabilidade corporativa.</p></body>
      </html>
    `;

    const result = parseLeadFromWebsiteHtml(html, "https://www.esgexpert.com.br");
    expect(result.companyName?.toLowerCase()).not.toBe("home");
    expect(result.companyName).toBeTruthy();
  });

  it("keeps short operational goals and marks marketing fluff for review", () => {
    const operational = parseLeadFromWebsiteHtml(
      `
      <html>
        <head>
          <title>Norte Atacado</title>
          <meta property="og:site_name" content="Norte Atacado" />
          <meta name="description" content="Distribuição B2B de alimentos secos para varejo no Sul, com pedido e entrega programada." />
        </head>
      </html>
    `,
      "https://norteatacado.com.br",
    );
    expect(operational.primaryGoal).toMatch(/distribui|B2B|varejo/i);
    expect(operational.needsReview).toBe(false);

    const fluff = parseLeadFromWebsiteHtml(
      `
      <html>
        <head>
          <title>ESG Expert</title>
          <meta name="description" content="Da transmissão do conhecimento à aplicação prática em ESG, sua organização terá acesso a suporte digital de especialistas em todas as etapas da jornada ESG. Oferecemos todas as ferramentas necessárias para evoluir." />
        </head>
      </html>
    `,
      "https://esgexpert.com.br",
    );
    expect(fluff.primaryGoal).toBeUndefined();
    expect(fluff.needsReview).toBe(true);
  });

  it("rejects first-person marketing meta as primary goal", () => {
    const html = `
      <html>
        <head>
          <title>Contsimples</title>
          <meta name="description" content="A Contsimples &eacute; um escrit&oacute;rio de contabilidade online que disp&otilde;e de uma plataforma digital exclusiva." />
        </head>
      </html>
    `;

    const result = parseLeadFromWebsiteHtml(html, "https://contsimples.com.br");
    expect(result.primaryGoal).toBeUndefined();
    expect(result.needsReview).toBe(true);
  });

  it("strips numbered page titles from company name", () => {
    expect(sanitizeCompanyName("08 Página de Vendas Modus Inovandi")).toBe("Modus Inovandi");

    const html = `
      <html>
        <head>
          <title>08 Página de Vendas Modus Inovandi</title>
          <meta property="og:site_name" content="08 Página de Vendas Modus Inovandi" />
        </head>
      </html>
    `;

    const result = parseLeadFromWebsiteHtml(html, "https://modusinovandi.com.br");
    expect(result.companyName).toBe("Modus Inovandi");
  });

  it("strips markdown images and bold fragments from jina-like text", () => {
    const dirty =
      "![Image 1](blob:http://localhost/x) **Relevância, impacto.** **Temos as palavras certas**";
    const clean = sanitizeMarkdownText(dirty);

    expect(clean).not.toContain("![");
    expect(clean).not.toContain("blob:");
    expect(clean).toContain("Relevância, impacto.");
  });

  it("strips leading article from company name", () => {
    expect(sanitizeCompanyName("A Move Social")).toBe("Move Social");
  });

  it("keeps brand on both sides of an em dash", () => {
    expect(sanitizeCompanyName("TESTE — Assaí")).toBe("TESTE — Assaí");
    expect(sanitizeCompanyName("Assaí | Home")).toBe("Assaí");
  });

  it("rejects nav chrome as primary goal", () => {
    const html = `
      <html>
        <head>
          <title>Assaí Atacadista</title>
          <meta property="og:site_name" content="Assaí Atacadista" />
          <meta name="description" content="Pular para o conteúdo principal Buscar Cadastre-se ENGLISH Quem somos Nossas lojas" />
        </head>
      </html>
    `;
    const result = parseLeadFromWebsiteHtml(html, "https://example-assai.test");
    expect(result.primaryGoal).toBeUndefined();
    expect(result.needsReview).toBe(true);
    expect(result.segmentSlug).toBe("atacado");
  });

  it("rejects cookie and footer chrome as portfolio cases", () => {
    const html = `
      <html><body>
        <article><h2>Performance Cookies</h2><p>These cookies allow us to count visits and traffic sources so we can measure and improve the performance of our site checkbox accept.</p></article>
        <article><h2>CNPJ e Powered by</h2><p>Todos os direitos reservados. CNPJ 00.000.000/0001-00. Powered by VTEX commerce platform footer links.</p></article>
      </body></html>
    `;
    const cases = extractCasesFromWebsiteHtml(html, "https://example-assai.test");
    expect(cases.every((item) => !/cookie|cnpj|powered by/i.test(item.title))).toBe(true);
    expect(cases.every((item) => !/cookie|cnpj|powered by/i.test(item.description))).toBe(true);
  });
});
