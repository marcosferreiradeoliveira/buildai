import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import SeoHead from "@/components/SeoHead";
import { COMPANY_CNPJ, COMPANY_EMAIL } from "@/config/company";
import { useLanguage } from "@/i18n/LanguageContext";
import { WHATSAPP_QUOTE_URL } from "@/lib/whatsapp";

const sectionTitle = "mt-10 text-xl font-heading font-semibold text-foreground";

const PrivacyPage = () => {
  const { landingContent } = useLanguage();

  return (
    <div className="min-h-screen bg-background">
      <SeoHead
        title="Política de privacidade | BuildAI"
        description="Como a BuildAI trata dados pessoais no site e no atendimento, em conformidade com a LGPD."
        previewImageSrc="/preview.jpeg"
        faviconHref={landingContent.seo.faviconHref}
        canonicalPath="/privacidade"
      />
      <Navbar
        brandName={landingContent.navbar.brandName}
        logoSrc={landingContent.navbar.logoSrc}
        navLinks={landingContent.navbar.navLinks}
        ctaLabel={landingContent.navbar.ctaLabel}
      />
      <main className="container mx-auto max-w-3xl px-4 pb-24 pt-32 text-muted-foreground leading-relaxed">
        <h1 className="text-3xl font-heading font-bold text-foreground">Política de Privacidade</h1>
        <p className="mt-2 text-sm">Última atualização: Novembro de 2026</p>
        <p className="mt-6">
          A BuildAI ("nós", "nosso" ou "Empresa"), sediada no Rio de Janeiro/RJ, respeita a sua privacidade e está comprometida com a transparência e a proteção dos dados pessoais tratados durante a navegação em nosso site (buildai.dev.br) e na utilização de nossos canais de atendimento e produtos.
        </p>
        <p className="mt-4">
          Esta Política de Privacidade descreve como coletamos, utilizamos, armazenamos e protegemos suas informações em conformidade com a Lei Geral de Proteção de Dados Pessoais (LGPD — Lei nº 13.709/2018).
        </p>

        <h2 className={sectionTitle}>1. Controlador dos Dados</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          <li>Nome/Marca: BuildAI</li>
          <li>Responsável pela operação: Marcos Ferreira</li>
          <li>Localização: Rio de Janeiro, RJ — Brasil</li>
          {COMPANY_CNPJ ? <li>CNPJ: {COMPANY_CNPJ}</li> : null}
          <li>
            Canal de contato para assuntos de privacidade (Encarregado/DPO):{" "}
            {COMPANY_EMAIL ? (
              <a href={`mailto:${COMPANY_EMAIL}`} className="text-primary hover:underline">{COMPANY_EMAIL}</a>
            ) : null}
            {COMPANY_EMAIL ? " ou o " : "o "}
            <a href={WHATSAPP_QUOTE_URL} className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">
              WhatsApp oficial +55 21 98501-5148
            </a>
            .
          </li>
        </ul>

        <h2 className={sectionTitle}>2. Quais dados coletamos e como são obtidos</h2>
        <p className="mt-4">
          Coletamos apenas os dados estritamente necessários para prestar nossos serviços, responder às suas solicitações e melhorar a experiência no site:
        </p>
        <p className="mt-4 font-semibold text-foreground">Dados fornecidos diretamente por você:</p>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>Formulário de contato e agendamento: nome, número de telefone/WhatsApp, e-mail, nome da empresa e a descrição do projeto ou problema que você deseja resolver.</li>
          <li>Interações via WhatsApp (atendimento humano e assistente de IA): histórico de mensagens, informações sobre o seu negócio, dúvidas, preferências e dados compartilhados voluntariamente durante o atendimento automatizado ou comercial.</li>
        </ul>
        <p className="mt-4 font-semibold text-foreground">Dados coletados automaticamente durante a navegação:</p>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>Dados de acesso e telemetria: endereço IP, tipo de navegador, dispositivo utilizado, sistema operacional, páginas visitadas, tempo de permanência, origem do tráfego e interações no site.</li>
        </ul>

        <h2 className={sectionTitle}>3. Finalidades e Bases Legais do Tratamento (LGPD)</h2>
        <p className="mt-4">
          Tratamos seus dados pessoais com base nas hipóteses legais previstas no art. 7º da LGPD:
        </p>
        <div className="mt-4 overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="bg-card text-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Finalidade</th>
                <th className="px-4 py-3 font-semibold">Dados utilizados</th>
                <th className="px-4 py-3 font-semibold">Base legal (LGPD)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-border">
                <td className="px-4 py-3 align-top">Atendimento comercial, qualificação e envio de orçamentos (via formulário ou assistente de IA no WhatsApp)</td>
                <td className="px-4 py-3 align-top">Nome, WhatsApp, e-mail, empresa e detalhes do escopo</td>
                <td className="px-4 py-3 align-top">Procedimentos preliminares relacionados a contrato (Art. 7º, V) e legítimo interesse (Art. 7º, IX)</td>
              </tr>
              <tr className="border-t border-border">
                <td className="px-4 py-3 align-top">Execução de projetos, automações e suporte técnico</td>
                <td className="px-4 py-3 align-top">Dados cadastrais, de contato e informações operacionais do projeto</td>
                <td className="px-4 py-3 align-top">Execução de contrato (Art. 7º, V)</td>
              </tr>
              <tr className="border-t border-border">
                <td className="px-4 py-3 align-top">Análise de métricas, desempenho e melhoria do site</td>
                <td className="px-4 py-3 align-top">Dados de navegação e cookies analíticos (Google Analytics)</td>
                <td className="px-4 py-3 align-top">Legítimo interesse (Art. 7º, IX) ou consentimento (Art. 7º, I), quando aplicável</td>
              </tr>
              <tr className="border-t border-border">
                <td className="px-4 py-3 align-top">Cumprimento de obrigações legais, fiscais e regulatórias</td>
                <td className="px-4 py-3 align-top">Dados cadastrais e de faturamento</td>
                <td className="px-4 py-3 align-top">Cumprimento de obrigação legal ou regulatória (Art. 7º, II)</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2 className={sectionTitle}>4. Uso de Inteligência Artificial no Atendimento</h2>
        <p className="mt-4">
          Para agilizar o primeiro contato e entender sua demanda, a BuildAI utiliza um assistente virtual baseado em Inteligência Artificial no WhatsApp:
        </p>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>O assistente analisa as mensagens enviadas para compreender sua necessidade, fazer perguntas de qualificação, apresentar exemplos de projetos e disponibilizar links de agendamento.</li>
          <li>Caso a conversa envolva negociação de valores, reclamações ou solicitação expressa, o atendimento é transferido para um membro humano da nossa equipe.</li>
          <li>Não utilizamos informações confidenciais enviadas por você no atendimento para treinar modelos públicos de Inteligência Artificial.</li>
        </ul>

        <h2 className={sectionTitle}>5. Compartilhamento de Dados e Operadores Tecnológicos</h2>
        <p className="mt-4">
          A BuildAI não vende, aluga ou comercializa seus dados pessoais. Para viabilizar o funcionamento do site, do atendimento e das soluções desenvolvidas, podemos compartilhar dados estritamente necessários com provedores de infraestrutura e tecnologia (operadores), tais como:
        </p>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>Comunicação e mensageria: WhatsApp / Meta (para continuidade do atendimento iniciado no site).</li>
          <li>Análise de tráfego: Google Analytics (para mensuração de audiência e páginas acessadas) e Meta Pixel (para mensuração de campanhas e conversões).</li>
          <li>Provedores de nuvem, banco de dados e IA: Firebase (Firestore), OpenAI, Google (Gemini) e Anthropic (Claude), utilizados como infraestrutura tecnológica para processamento seguro de mensagens e operação dos sistemas.</li>
          <li>Autoridades públicas: mediante requisição judicial ou obrigação legal.</li>
        </ul>
        <p className="mt-4">
          Alguns desses fornecedores possuem servidores localizados fora do Brasil (como nos Estados Unidos). Nesses casos, garantimos que a transferência internacional ocorra apenas para países ou empresas que proporcionem grau de proteção adequado ou mediante cláusulas contratuais padrão, conforme os artigos 33 e seguintes da LGPD.
        </p>

        <h2 className={sectionTitle}>6. Cookies e Tecnologias de Rastreamento</h2>
        <p className="mt-4">
          Nosso site utiliza cookies e tecnologias semelhantes, incluindo o Google Analytics e o Meta Pixel, para entender como os visitantes interagem com as páginas, medir campanhas e aprimorar a navegação.
        </p>
        <p className="mt-4">
          Você pode gerenciar, bloquear ou excluir cookies a qualquer momento diretamente nas configurações do seu navegador. A desativação de cookies analíticos não impede o acesso ao conteúdo institucional do site.
        </p>

        <h2 className={sectionTitle}>7. Armazenamento, Retenção e Segurança</h2>
        <p className="mt-4">
          <span className="font-semibold text-foreground">Retenção:</span> mantemos seus dados pessoais apenas pelo tempo necessário para cumprir as finalidades para as quais foram coletados — como a duração da negociação comercial, a vigência de eventual contrato ou prazos exigidos por lei. Caso não haja contratação ou interesse contínuo, os dados de prospecção poderão ser excluídos mediante solicitação ou revisão periódica.
        </p>
        <p className="mt-4">
          <span className="font-semibold text-foreground">Segurança:</span> adotamos boas práticas técnicas e administrativas (como criptografia em trânsito via HTTPS, controle de acesso restrito e autenticação segura em bancos de dados) para proteger seus dados contra acessos não autorizados, perda, alteração ou divulgação indevida.
        </p>

        <h2 className={sectionTitle}>8. Seus Direitos como Titular de Dados</h2>
        <p className="mt-4">Nos termos do artigo 18 da LGPD, você pode solicitar a qualquer momento:</p>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li><span className="font-semibold text-foreground">Confirmação e acesso:</span> saber se tratamos seus dados e solicitar uma cópia deles.</li>
          <li><span className="font-semibold text-foreground">Correção:</span> atualizar dados incompletos, inexatos ou desatualizados.</li>
          <li><span className="font-semibold text-foreground">Anonimização, bloqueio ou eliminação:</span> solicitar a exclusão de dados desnecessários, excessivos ou tratados em desconformidade com a lei.</li>
          <li><span className="font-semibold text-foreground">Portabilidade:</span> solicitar a transferência de seus dados a outro fornecedor de serviço, observados os segredos comercial e industrial.</li>
          <li><span className="font-semibold text-foreground">Informação sobre compartilhamento:</span> saber com quais entidades públicas ou privadas compartilhamos seus dados.</li>
          <li><span className="font-semibold text-foreground">Revogação do consentimento:</span> retirar o consentimento a qualquer momento, quando essa for a base legal utilizada.</li>
        </ul>
        <p className="mt-4">
          Para exercer qualquer um desses direitos, entre em contato
          {COMPANY_EMAIL ? (
            <>
              {" "}pelo e-mail{" "}
              <a href={`mailto:${COMPANY_EMAIL}`} className="text-primary hover:underline">{COMPANY_EMAIL}</a>
              {" "}ou diretamente pelo nosso canal oficial no{" "}
            </>
          ) : (
            " diretamente pelo nosso canal oficial no "
          )}
          <a href={WHATSAPP_QUOTE_URL} className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
          .
        </p>

        <h2 className={sectionTitle}>9. Escopo e Serviços Desenvolvidos para Clientes (B2B)</h2>
        <p className="mt-4">
          Esta Política aplica-se aos visitantes do site buildai.dev.br e aos leads e clientes da BuildAI. Nos projetos de sistemas sob medida, automações e MicroSaaS (como AlphaCoach e LeadGen AI) desenvolvidos ou licenciados pela BuildAI para empresas clientes, a BuildAI atua, via de regra, como operadora de dados pessoais conforme as instruções do respectivo cliente (controlador), sendo o tratamento regido pelos contratos específicos e políticas de privacidade de cada plataforma.
        </p>

        <h2 className={sectionTitle}>10. Alterações nesta Política</h2>
        <p className="mt-4">
          Podemos atualizar esta Política de Privacidade periodicamente para refletir melhorias em nossos serviços, alterações tecnológicas ou atualizações legislativas. A data da última revisão estará sempre indicada no topo desta página.
        </p>

        <Link to="/" className="mt-10 inline-block text-sm font-semibold text-primary hover:underline">
          Voltar para o início
        </Link>
      </main>
    </div>
  );
};

export default PrivacyPage;
