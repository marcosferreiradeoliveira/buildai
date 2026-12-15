import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { extractLeadApiPlugin } from "./vite-plugin-extract-lead-api";

const homeDescription =
  "A BuildAI cria soluções sob medida com IA para pequenas e médias empresas: atendente de WhatsApp, geradores de conteúdo e microsistemas.";

const caseTitles = [
  "Comentou, recebeu: DM na hora no Instagram",
  "Lead do anúncio no CRM e no e-mail em minutos",
  "Follow-ups no WhatsApp",
  "Atendente de WhatsApp com IA",
  "LeadGen AI",
  "Green Sky",
  "Vídeos curtos com IA para Reels, Shorts e TikTok",
  "Gerador de carrosséis",
  "NewsGen AI: vídeos com apresentador virtual",
  "Content Factory AI",
  "Conexão Ativa: automação de notícias",
  "Gerador de artes em lote",
  "Relatório de marketing e vendas às 8h, escrito por IA",
  "Radar de licitações públicas com IA",
  "AlphaCoach",
  "Sistemas para escritório de contabilidade",
  "GrowthOS",
];

const withRouteHtml = (
  html: string,
  meta: { title: string; description: string; canonical: string; body: string },
) =>
  html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${meta.title}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${meta.description}$2`)
    .replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, `$1${meta.canonical}$2`)
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, `$1${meta.title}$2`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${meta.description}$2`)
    .replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, `$1${meta.canonical}$2`)
    .replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, `$1${meta.title}$2`)
    .replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, `$1${meta.description}$2`)
    .replace('<div id="root"></div>', `<div id="root">${meta.body}</div>`);

const portfolioHtmlPlugin = (): Plugin => ({
  name: "portfolio-html",
  apply: "build",
  closeBundle() {
    const source = readFileSync(path.resolve(__dirname, "dist/index.html"), "utf8");
    const pages = [
      {
        file: "dist/index.html",
        title: "BuildAI | Microssistemas e sistemas sob medida para PMEs",
        description: homeDescription,
        canonical: "https://buildai.dev.br/",
        body: `<main><h1>Pare o retrabalho com microssistemas e sistemas sob medida</h1><p>${homeDescription}</p><h2>O que a gente resolve</h2><h2>Soluções que já estão rodando</h2>${[
          "Comentou, recebeu: DM na hora no Instagram",
          "Relatório de marketing e vendas às 8h, escrito por IA",
          "Lead do anúncio no CRM e no e-mail em minutos",
          "Radar de licitações públicas com IA",
          "Atendente de WhatsApp com IA",
          "Gerador de carrosséis",
        ]
          .map((title) => `<h3>${title}</h3>`)
          .join("")}</main>`,
      },
      {
        file: "dist/portfolio/index.html",
        title: "Portfólio | BuildAI: microsistemas, sistemas sob medida e IA",
        description: "Cases reais de microsistemas, sistemas sob medida com IA e chatbots de WhatsApp desenvolvidos pela BuildAI.",
        canonical: "https://buildai.dev.br/portfolio",
        body: `<main><h1>Soluções que já estão rodando</h1><h2>Atendimento e vendas</h2><h2>Conteúdo com IA</h2><h2>Sistemas sob medida</h2>${caseTitles
          .map((title) => `<h3>${title}</h3>`)
          .join("")}</main>`,
      },
      {
        file: "dist/privacidade/index.html",
        title: "Política de privacidade | BuildAI",
        description: "Como a BuildAI trata dados pessoais no site e no atendimento, em conformidade com a LGPD.",
        canonical: "https://buildai.dev.br/privacidade",
        body: "<main><h1>Política de Privacidade</h1><p>A BuildAI, sediada no Rio de Janeiro/RJ, descreve nesta página como coleta, utiliza, armazena e protege dados pessoais em conformidade com a LGPD.</p><h2>Controlador dos Dados</h2><h2>Quais dados coletamos e como são obtidos</h2><h2>Uso de Inteligência Artificial no Atendimento</h2><h2>Cookies e Tecnologias de Rastreamento</h2><h2>Seus Direitos como Titular de Dados</h2></main>",
      },
      {
        file: "dist/ebook/index.html",
        title: "50 coisas que eu posso automatizar na minha empresa | BuildAI",
        description:
          "Marque o que dói hoje, escolha 3 e tire do papel. Ebook grátis para donos de PME — atendimento, financeiro, operação, marketing e gestão.",
        canonical: "https://buildai.dev.br/ebook",
        body: "<main><h1>50 coisas que eu posso automatizar na minha empresa</h1><p>Marque o que dói hoje, escolha 3 e tire do papel. Ebook grátis para donos de PME.</p><h2>O que tem dentro</h2><h3>Atendimento e vendas</h3><h3>Financeiro</h3><h3>Operação</h3><h3>Marketing e conteúdo</h3><h3>Gestão e relatórios</h3></main>",
      },
    ];

    for (const page of pages) {
      const file = path.resolve(__dirname, page.file);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, withRouteHtml(source, page));
    }
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), extractLeadApiPlugin(), portfolioHtmlPlugin(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
}));
