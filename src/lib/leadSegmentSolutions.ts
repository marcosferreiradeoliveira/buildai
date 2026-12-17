import type { LeadImplementationIdea, LeadSolutionCase } from "./leadWebsiteExtract";
import {
  buildPersonalizedIdeaCopy,
  derivePersonalizationHint,
  extractShortGoalHint,
  formatIdeaDescriptionForDisplay,
  isUsablePersonalizationHint,
  sanitizeImplementationIdea,
} from "./leadIdeaFormatting";
import { sanitizeCompanyName, summarizePrimaryGoal } from "./leadWebsiteExtract";

/** Ajusta segmento para fallbacks quando o slug heurístico não reflete o negócio (ex: ESG). */
export const inferSegmentForIdeas = (
  segmentSlug: string | undefined,
  companyName: string,
  primaryGoal?: string,
): string | undefined => {
  const text = `${companyName} ${primaryGoal ?? ""} ${segmentSlug ?? ""}`.toLowerCase();
  if (/\besg\b|sustentab|governança|governanca|carbono|emiss/i.test(text)) return "esg";
  if (
    /atacad|distribuidor|distribui[cç][aã]o|wholesale|cash\s*&?\s*carry|representante/i.test(text)
  ) {
    return "atacado";
  }
  return segmentSlug;
};

export const IMPLEMENTATION_SEGMENT_SLUGS = [
  "educacao",
  "saude",
  "atacado",
  "varejo",
  "tecnologia",
  "juridico",
  "comunicacao",
  "esg",
] as const;

const segmentTemplates: Record<string, (company: string) => LeadImplementationIdea[]> = {
  esg: (c) => [
    {
      category: "MicroSaaS",
      title: "Painel de jornada e indicadores ESG",
      description: `Plataforma para a ${c} consolidar métricas ambientais, sociais e de governança, com trilhas por cliente e alertas de compliance.`,
      metric: "Visão única da jornada ESG por conta",
    },
    {
      category: "Automação com IA",
      title: "Coleta e validação de dados ESG",
      description: `Fluxos com IA para a ${c} captar, classificar e validar evidências e indicadores de sustentabilidade com menos trabalho manual.`,
      metric: "Menos retrabalho na consolidação de dados",
    },
    {
      category: "IA generativa",
      title: "Relatórios e comunicação ESG",
      description: `Geração assistida de relatórios, respostas a questionários e materiais de sustentabilidade para a ${c} em múltiplos formatos.`,
      metric: "Mais entregas documentais no mesmo prazo",
    },
    {
      category: "Software sob medida",
      title: "Portal do cliente ESG",
      description: `Ambiente digital para a ${c} e seus clientes acompanharem etapas, documentos e status da jornada de sustentabilidade.`,
      metric: "Transparência e engajamento do cliente",
    },
  ],
  juridico: (c) => [
    {
      category: "Automação com IA",
      title: "Triagem inteligente de demandas",
      description: `Classificação e priorização automática de relatos recebidos pela ${c}, com IA identificando tema, urgência e próximo passo.`,
      metric: "Atendimento mais rápido com menos esforço manual",
    },
    {
      category: "MicroSaaS",
      title: "Base de conhecimento assistida",
      description: `Portal para a ${c} consultar legislação, precedentes e respostas padronizadas com busca semântica.`,
      metric: "Respostas consistentes em escala",
    },
    {
      category: "IA generativa",
      title: "Assistente de orientação",
      description: `Chatbot com IA que orienta usuários com linguagem clara e encaminha casos complexos para especialistas da ${c}.`,
      metric: "Mais alcance sem aumentar fila humana",
    },
  ],
  educacao: (c) => [
    {
      category: "Automação com IA",
      title: "Funil de matrículas com IA",
      description: `Captação, qualificação e follow-up de leads educacionais para a ${c}, com respostas automáticas e scoring de intenção.`,
      metric: "Mais matrículas com menos trabalho manual",
    },
    {
      category: "MicroSaaS",
      title: "Painel pedagógico e operacional",
      description: `Dashboard para a ${c} unificar indicadores de evasão, turmas, metas e tarefas entre equipes.`,
      metric: "Decisão baseada em dados em tempo real",
    },
    {
      category: "IA generativa",
      title: "Conteúdo educacional em escala",
      description: `Geração assistida de materiais e comunicados para a ${c} personalizados por perfil de aluno.`,
      metric: "Mais comunicação com o mesmo time",
    },
  ],
  comunicacao: (c) => [
    {
      category: "Automação com IA",
      title: "Operação de jobs e briefings",
      description: `Fluxos para a ${c} receber briefings, aprovar pautas e distribuir tarefas com resumos gerados por IA.`,
      metric: "Menos retrabalho na operação diária",
    },
    {
      category: "MicroSaaS",
      title: "Painel de campanhas e clientes",
      description: `Produto digital para a ${c} acompanhar entregas, status e métricas por conta em um só lugar.`,
      metric: "Visibilidade ponta a ponta",
    },
    {
      category: "IA generativa",
      title: "Content Factory",
      description: `Pautas, roteiros e adaptações multicanal com IA para a ${c} aumentar volume sem expandir equipe.`,
      metric: "Mais entregas no mesmo prazo",
    },
  ],
  tecnologia: (c) => [
    {
      category: "MicroSaaS",
      title: "Produto digital complementar",
      description: `Módulo ou painel para a ${c} estender a oferta atual com assinatura, métricas de uso e onboarding automatizado.`,
      metric: "Nova linha de receita recorrente",
    },
    {
      category: "Automação com IA",
      title: "Suporte e onboarding com IA",
      description: `Agentes para a ${c} responder dúvidas técnicas, triar tickets e guiar usuários no produto.`,
      metric: "Menor carga no time de suporte",
    },
    {
      category: "Software sob medida",
      title: "Integrações e APIs sob medida",
      description: `Conectores e fluxos personalizados para a ${c} integrar sistemas legados e parceiros com confiabilidade.`,
      metric: "Operação conectada ponta a ponta",
    },
  ],
  saude: (c) => [
    {
      category: "Automação com IA",
      title: "Agendamento e triagem com IA",
      description: `Fluxos para a ${c} qualificar demandas, agendar consultas e reduzir no-show com lembretes inteligentes.`,
      metric: "Agenda mais cheia e organizada",
    },
    {
      category: "MicroSaaS",
      title: "Painel clínico-operacional",
      description: `Dashboard para a ${c} acompanhar filas, indicadores e satisfação em tempo real.`,
      metric: "Gestão baseada em dados",
    },
    {
      category: "IA generativa",
      title: "Comunicação com pacientes",
      description: `Mensagens e orientações personalizadas para a ${c} manter engajamento entre consultas.`,
      metric: "Melhor experiência do paciente",
    },
  ],
  atacado: (c) => [
    {
      category: "Software sob medida",
      title: "Pedidos e cotação B2B",
      description: `Se hoje a ${c} ainda fecha pedido por planilha, WhatsApp ou telefone, um sistema sob medida centraliza cotação, aprovação e status para o comprador e o representante.`,
      metric: "Sinal: pedido ainda sobe por conversa ou planilha",
    },
    {
      category: "MicroSaaS",
      title: "Estoque, rota e entrega",
      description: `Se a operação da ${c} separa estoque, rota e entrega em planilhas diferentes, um painel único evita ruptura e atraso sem inventar processo.`,
      metric: "Sinal: ruptura ou atraso só aparece tarde demais",
    },
    {
      category: "Automação com IA",
      title: "Carteira do representante",
      description: `Se o time comercial da ${c} revisita cliente na mão, um fluxo com IA prioriza carteira, alerta ruptura de visita e prepara o próximo contato.`,
      metric: "Sinal: carteira vive na cabeça do representante",
    },
  ],
  varejo: (c) => [
    {
      category: "Automação com IA",
      title: "Funil de vendas e recuperação",
      description: `Se a ${c} ainda qualifica e reativa lead na mão, um fluxo com IA organiza captura e follow-up no canal que o time já usa.`,
      metric: "Sinal: lead esfria sem dono claro",
    },
    {
      category: "MicroSaaS",
      title: "Painel de estoque e pedidos",
      description: `Se pedidos e estoque da ${c} ainda andam em planilha, um painel único mostra o que falta e o que já saiu.`,
      metric: "Sinal: estoque e pedido em planilhas separadas",
    },
    {
      category: "IA generativa",
      title: "Catálogo e fichas de produto",
      description: `Se a ${c} ainda escreve descrição e variação de produto na mão, a IA acelera o catálogo mantendo o tom da marca.`,
      metric: "Sinal: catálogo trava no texto manual",
    },
  ],
};

const genericTemplates = (c: string): LeadImplementationIdea[] => [
  {
    category: "Automação com IA",
    title: "Processos e triagem com IA",
    description: `Se a ${c} ainda tria demandas repetidas na mão, um fluxo com IA organiza fila e handoff para o time.`,
    metric: "Sinal: fila e handoff ainda manuais",
  },
  {
    category: "MicroSaaS",
    title: "Produto digital sob medida",
    description: `Se a operação da ${c} ainda vive em planilhas espalhadas, um sistema sob medida centraliza o que o time precisa ver.`,
    metric: "Sinal: operação espalhada em planilhas",
  },
  {
    category: "IA generativa",
    title: "Copiloto de conteúdo e análise",
    description: `Se a ${c} ainda produz texto e análise do zero a cada vez, a IA acelera rascunhos mantendo o tom da equipe.`,
    metric: "Sinal: produção ainda 100% manual",
  },
];

export const getSegmentImplementationIdeas = (
  segmentSlug: string | undefined,
  companyName: string,
): LeadImplementationIdea[] => {
  const slug = segmentSlug?.toLowerCase() ?? "";
  const factory = segmentTemplates[slug];
  return factory ? factory(companyName) : genericTemplates(companyName);
};

export const countValidSolutionCases = (
  cases: Array<{ title: string }> | undefined,
): number =>
  (cases ?? []).filter((item) => item.title.length >= 8 && !item.title.includes("![")).length;

export const mergeImplementationIdeas = (
  ideas: LeadImplementationIdea[],
  segmentSlug: string | undefined,
  companyName: string,
  minCount = 3,
  primaryGoal?: string,
): LeadImplementationIdea[] => {
  const seen = new Set(ideas.map((item) => item.title.toLowerCase()));
  const merged = [...ideas];
  const segment = inferSegmentForIdeas(segmentSlug, companyName, primaryGoal);

  for (const fallback of getSegmentImplementationIdeas(segment, companyName)) {
    if (merged.length >= minCount) break;
    const key = fallback.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(fallback);
  }

  return merged.slice(0, 4);
};

/** Gera até 4 propostas a partir dos cases do site (com 1 case, varia os templates). */
export const buildIdeasFromSolutionCases = (
  cases: LeadSolutionCase[] | undefined,
  companyName: string,
  primaryGoal?: string,
): LeadImplementationIdea[] => {
  const valid = (cases ?? []).filter((item) => {
    if (item.title.length < 8 || item.title.includes("![")) return false;
    const blob = `${item.title} ${item.description}`;
    // Cases de chrome/vitrine não alimentam proposta.
    if (/cookie|cnpj|powered by|compre online|pular para|cadastre/i.test(blob)) return false;
    return true;
  });
  if (!valid.length) return [];

  const goalHint = extractShortGoalHint(primaryGoal);

  const blueprints: Array<{
    category: string;
    title: string;
    kind: "automacao" | "painel" | "ia" | "hub";
  }> = [
    { category: "Automação com IA", title: "Automação operacional", kind: "automacao" },
    { category: "MicroSaaS", title: "Painel de gestão", kind: "painel" },
    { category: "IA generativa", title: "Produção assistida por IA", kind: "ia" },
    { category: "Software sob medida", title: "Hub de entregas", kind: "hub" },
  ];

  const ideas: LeadImplementationIdea[] = [];
  for (let i = 0; i < 4; i++) {
    const source = valid[i % valid.length];
    const rawHint =
      derivePersonalizationHint(source, companyName) ??
      (i === 0 ? goalHint : null);
    const hint = isUsablePersonalizationHint(rawHint) ? rawHint : null;
    const blueprint = blueprints[i];
    const copy = buildPersonalizedIdeaCopy(companyName, hint, blueprint.kind);
    ideas.push({
      category: blueprint.category,
      title: blueprint.title,
      description: copy.description,
      metric: copy.metric,
    });
  }

  return ideas;
};

export const resolveImplementationIdeas = (input: {
  implementationIdeas?: LeadImplementationIdea[];
  solutionCases?: LeadSolutionCase[];
  segmentSlug?: string;
  companyName: string;
  primaryGoal?: string;
}): LeadImplementationIdea[] => {
  const companyName = sanitizeCompanyName(input.companyName);
  const { segmentSlug, primaryGoal, solutionCases } = input;

  const polish = (ideas: LeadImplementationIdea[]) =>
    ideas.map((idea) => {
      const sanitized = sanitizeImplementationIdea(idea, companyName);
      return {
        ...sanitized,
        description: formatIdeaDescriptionForDisplay(sanitized.description, companyName),
      };
    });

  if (input.implementationIdeas?.length) {
    return polish(
      mergeImplementationIdeas(
        input.implementationIdeas,
        segmentSlug,
        companyName,
        3,
        primaryGoal,
      ),
    );
  }

  const fromCases = buildIdeasFromSolutionCases(solutionCases, companyName, primaryGoal);
  if (fromCases.length) {
    return polish(mergeImplementationIdeas(fromCases, segmentSlug, companyName, 3, primaryGoal));
  }

  return polish(
    getSegmentImplementationIdeas(
      inferSegmentForIdeas(segmentSlug, companyName, primaryGoal),
      companyName,
    ),
  );
};
