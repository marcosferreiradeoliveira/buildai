import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import SeoHead from "@/components/SeoHead";
import HubspotLeadsSection from "@/components/HubspotLeadsSection";
import LeadOutreachEmailModule from "@/components/LeadOutreachEmailModule";
import { landingContentBySegment } from "@/content/landing";
import {
  createLeadSlug,
  createLeadSlugBase,
  deleteLeadPage,
  isFirebaseConfigured,
  loadLeadPages,
  logProspectionEvent,
  saveLeadPage,
} from "@/lib/leadPages";
import { LeadGoalConfidence, LeadImplementationIdea, LeadPageConfig, LeadSolutionCase } from "@/types/lead";
import type { HubspotLead } from "@/types/hubspot";
import { useToast } from "@/hooks/use-toast";
import { fetchLeadFromWebsite } from "@/lib/fetchLeadFromWebsite";
import { resolveHubspotWebsiteUrl } from "@/lib/hubspotWebsite";
import type { LeadWebsiteExtract } from "@/lib/leadWebsiteExtract";

const AdminLeadGeneratorPage = () => {
  const [segmentSlug, setSegmentSlug] = useState("educacao");
  const [companyName, setCompanyName] = useState("");
  const [city, setCity] = useState("");
  const [primaryGoal, setPrimaryGoal] = useState("");
  const [needsReview, setNeedsReview] = useState(true);
  const [goalConfidence, setGoalConfidence] = useState<LeadGoalConfidence>("none");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [solutionCases, setSolutionCases] = useState<LeadSolutionCase[]>([]);
  const [implementationIdeas, setImplementationIdeas] = useState<LeadImplementationIdea[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [extractingHubspotId, setExtractingHubspotId] = useState<string | null>(null);
  const [leads, setLeads] = useState<LeadPageConfig[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [publishingSlug, setPublishingSlug] = useState<string | null>(null);
  const [contactName, setContactName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [lastSavedSlug, setLastSavedSlug] = useState<string | null>(null);
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const knownSegments = useMemo(() => Object.keys(landingContentBySegment), []);
  const previewSlug = createLeadSlugBase(segmentSlug, companyName || "empresa");
  const appOrigin = typeof window !== "undefined" ? window.location.origin : "";

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setListLoading(true);
      try {
        const data = await loadLeadPages();
        if (!cancelled) setLeads(data);
      } catch (err) {
        if (!cancelled) {
          toast({
            title: "Não foi possível carregar os leads",
            description: err instanceof Error ? err.message : "Verifique o Firebase e as variáveis de ambiente.",
            variant: "destructive",
          });
          setLeads([]);
        }
      } finally {
        if (!cancelled) setListLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const gmail = searchParams.get("gmail");
    if (!gmail) return;

    if (gmail === "connected") {
      toast({
        title: "Gmail conectado",
        description: "Você já pode criar rascunhos e enviar e-mails pelo admin.",
      });
    } else if (gmail === "error") {
      toast({
        title: "Falha ao conectar Gmail",
        description: `Erro: ${searchParams.get("reason") ?? "desconhecido"}`,
        variant: "destructive",
      });
    }

    searchParams.delete("gmail");
    searchParams.delete("reason");
    setSearchParams(searchParams, { replace: true });
  }, [searchParams, setSearchParams, toast]);

  const applyExtractedData = (data: LeadWebsiteExtract) => {
    if (data.companyName) setCompanyName(data.companyName);
    if (data.city) setCity(data.city);
    setPrimaryGoal(data.primaryGoal?.trim() ?? "");
    setNeedsReview(Boolean(data.needsReview ?? !data.primaryGoal?.trim()));
    setGoalConfidence(data.goalConfidence ?? (data.primaryGoal ? "low" : "none"));
    if (data.segmentSlug) setSegmentSlug(data.segmentSlug);
    setSolutionCases(data.solutionCases ?? []);
    setImplementationIdeas((data.implementationIdeas ?? []).slice(0, 3));
  };

  const runWebsiteExtraction = async (
    url: string,
    options?: { hubspotLeadId?: string; sourceLabel?: string },
  ) => {
    const trimmed = url.trim();
    if (!trimmed) {
      toast({
        title: "Informe o site do lead",
        description: "Cole a URL do site para buscar nome, descrição e segmento sugerido.",
        variant: "destructive",
      });
      return;
    }

    setWebsiteUrl(trimmed);
    setExtracting(true);
    if (options?.hubspotLeadId) setExtractingHubspotId(options.hubspotLeadId);

    try {
      const { data, warnings } = await fetchLeadFromWebsite(trimmed);
      applyExtractedData(data);

      const ideasCount = data.implementationIdeas?.length ?? 0;
      const warningText = warnings.length ? ` ${warnings.join(" ")}` : "";
      const label = options?.sourceLabel ?? data.companyName ?? "Lead";

      toast({
        title: options?.hubspotLeadId ? "HubSpot + site importados" : "Informações importadas",
        description: ideasCount
          ? `${label}: ${ideasCount} proposta(s) gerada(s) a partir de ${trimmed}.`
          : `${label}: dados importados de ${trimmed}, mas propostas com IA não foram geradas.${warningText || " Verifique OPENAI_API_KEY na Vercel (Production) e faça redeploy."}`,
        variant: ideasCount ? "default" : warnings.length ? "destructive" : "default",
      });
    } catch (err) {
      toast({
        title: "Não foi possível puxar o site",
        description: err instanceof Error ? err.message : "Verifique a URL e tente novamente.",
        variant: "destructive",
      });
    } finally {
      setExtracting(false);
      setExtractingHubspotId(null);
    }
  };

  const handleExtractFromWebsite = async () => {
    await runWebsiteExtraction(websiteUrl);
  };

  const handleSelectHubspotLead = async (lead: HubspotLead) => {
    if (lead.company) setCompanyName(lead.company);
    else if (lead.name) setCompanyName(lead.name);
    if (lead.name) setContactName(lead.name);
    if (lead.email) setRecipientEmail(lead.email);
    if (lead.city) setCity(lead.city);
    if (lead.jobTitle) {
      setPrimaryGoal((current) => current || `Contato: ${lead.jobTitle}`);
    }

    const url = resolveHubspotWebsiteUrl({ website: lead.website, email: lead.email });
    if (!url) {
      toast({
        title: "Lead aplicado sem site",
        description:
          "Não foi possível inferir URL (sem website no HubSpot e e-mail genérico tipo Gmail). Preencha o site manualmente.",
        variant: "destructive",
      });
      return;
    }

    await runWebsiteExtraction(url, {
      hubspotLeadId: lead.id,
      sourceLabel: lead.company ?? lead.name,
    });
  };

  const handleDeleteLead = async (lead: LeadPageConfig) => {
    const confirmed = window.confirm(
      `Apagar a landing de "${lead.companyName}"?\n\n/lp/${lead.slug}\n\nEsta ação não pode ser desfeita.`,
    );
    if (!confirmed) return;

    setDeletingSlug(lead.slug);
    try {
      await deleteLeadPage(lead);
      setLeads(await loadLeadPages());
      toast({
        title: "Landing apagada",
        description: `A página /lp/${lead.slug} foi removida do banco.`,
      });
    } catch (err) {
      toast({
        title: "Erro ao apagar",
        description: err instanceof Error ? err.message : "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setDeletingSlug(null);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!segmentSlug.trim() || !companyName.trim()) {
      toast({
        title: "Campos obrigatórios",
        description: "Preencha segmento e nome da empresa.",
      });
      return;
    }

    try {
      const slug = createLeadSlug(segmentSlug, companyName);
      const persisted = await saveLeadPage({
        slug,
        segmentSlug: segmentSlug.trim().toLowerCase(),
        companyName: companyName.trim(),
        city: city.trim() || undefined,
        primaryGoal: primaryGoal.trim() || undefined,
        needsReview,
        goalConfidence,
        websiteUrl: websiteUrl.trim() || undefined,
        solutionCases: solutionCases.length ? solutionCases : undefined,
        implementationIdeas: implementationIdeas.length
          ? implementationIdeas.slice(0, 3)
          : undefined,
        status: "draft",
      });

      setLastSavedSlug(persisted.slug);
      setLeads(await loadLeadPages());
      void logProspectionEvent({
        type: "lead_generated",
        slug: persisted.slug,
        companyName: persisted.companyName,
      });

      toast({
        title: "Rascunho salvo",
        description: `Não público até revisão. Prefixo /lp/${previewSlug}-••••`,
      });
    } catch (err) {
      toast({
        title: "Erro ao salvar",
        description: err instanceof Error ? err.message : "Tente novamente.",
        variant: "destructive",
      });
    }
  };

  const handlePublishLead = async (lead: LeadPageConfig) => {
    setPublishingSlug(lead.slug);
    try {
      const published = await saveLeadPage({
        ...lead,
        status: "published",
        publishedAt: new Date().toISOString(),
        needsReview: false,
      });
      setLeads(await loadLeadPages());
      void logProspectionEvent({
        type: "landing_published",
        slug: published.slug,
        companyName: published.companyName,
      });
      toast({
        title: "Landing publicada",
        description: `/lp/${published.slug} no ar (noindex).`,
      });
    } catch (err) {
      toast({
        title: "Falha ao publicar",
        description: err instanceof Error ? err.message : "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setPublishingSlug(null);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SeoHead
        title="Admin | BuildAI"
        description="Área interna da BuildAI. Desenvolvimento de apps, sistemas sob medida e automação com IA."
        previewImageSrc="/preview.jpeg"
        faviconHref="/favicon.png"
      />
      <div className="container mx-auto max-w-5xl px-4 py-10">
        <div className="mb-8">
          <p className="text-xs uppercase tracking-wider text-primary">Admin</p>
          <h1 className="mt-2 text-3xl font-heading font-bold">Gerador de Landing por Lead</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Extrai operação interna, gera até 3 propostas e salva como{" "}
            <strong>rascunho</strong>. Só publica depois da revisão humana.
          </p>
          {!isFirebaseConfigured() ? (
            <p className="mt-3 text-sm text-amber-600 dark:text-amber-500">
              Firebase não configurado: usando armazenamento local do navegador. Defina{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">VITE_FIREBASE_*</code> em{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">.env.local</code>.
            </p>
          ) : null}
        </div>

        <HubspotLeadsSection
          onSelectLead={(lead) => void handleSelectHubspotLead(lead)}
          extractingLeadId={extractingHubspotId}
        />

        <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-card p-6 md:p-8 space-y-5">
          <div className="rounded-xl border border-dashed border-primary/30 bg-primary/5 p-4 space-y-3">
            <label htmlFor="websiteUrl" className="block text-sm font-medium">
              Site do lead
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="websiteUrl"
                type="url"
                value={websiteUrl}
                onChange={(event) => setWebsiteUrl(event.target.value)}
                placeholder="https://empresa.com.br"
                className="w-full flex-1 rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:border-primary/50"
              />
              <button
                type="button"
                disabled={extracting}
                onClick={() => void handleExtractFromWebsite()}
                className="rounded-lg border border-primary/40 bg-background px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary/10 transition disabled:opacity-60"
              >
                {extracting ? "Buscando…" : "Puxar informações"}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Usa IA (OpenAI na API) para preencher campos e gerar a seção &quot;O que podemos implementar&quot;
              com propostas sob medida para o negócio.
            </p>
          </div>

          {implementationIdeas.length > 0 ? (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-3">
              <p className="text-sm font-medium">
                O que podemos implementar ({implementationIdeas.length}) — exibido na landing
              </p>
              <ul className="space-y-2 max-h-64 overflow-y-auto">
                {implementationIdeas.map((item) => (
                  <li key={item.title} className="rounded-lg border border-border px-3 py-2 text-sm">
                    <p className="text-[10px] uppercase tracking-wider text-primary font-semibold">
                      {item.category}
                    </p>
                    <p className="font-medium mt-1">{item.title}</p>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                    <p className="text-xs gradient-text font-semibold mt-1">{item.metric}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {solutionCases.length > 0 ? (
            <div className="rounded-xl border border-border bg-background/60 p-4 space-y-3">
              <p className="text-sm font-medium text-muted-foreground">
                Cases no site ({solutionCases.length}) — referência interna, não vão para a seção de implementação
              </p>
              <ul className="space-y-2 max-h-56 overflow-y-auto">
                {solutionCases.map((item) => (
                  <li key={item.title} className="rounded-lg border border-border px-3 py-2 text-sm">
                    <p className="font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="segmentSlug" className="mb-2 block text-sm font-medium">
                Segmento
              </label>
              <input
                id="segmentSlug"
                list="segments"
                value={segmentSlug}
                onChange={(event) => setSegmentSlug(event.target.value)}
                placeholder="educacao"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:border-primary/50"
              />
              <datalist id="segments">
                {knownSegments.map((segment) => (
                  <option key={segment} value={segment} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="companyName" className="mb-2 block text-sm font-medium">
                Nome da empresa
              </label>
              <input
                id="companyName"
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                placeholder="Escola Alpha"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:border-primary/50"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="city" className="mb-2 block text-sm font-medium">
                Cidade (opcional)
              </label>
              <input
                id="city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="São Paulo"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:border-primary/50"
              />
            </div>

            <div>
              <label htmlFor="primaryGoal" className="mb-2 block text-sm font-medium">
                Objetivo de negócio{" "}
                {needsReview || goalConfidence !== "high" ? (
                  <span className="text-amber-600 dark:text-amber-400">(revisar)</span>
                ) : null}
              </label>
              <input
                id="primaryGoal"
                value={primaryGoal}
                onChange={(event) => {
                  setPrimaryGoal(event.target.value);
                  setNeedsReview(!event.target.value.trim());
                  setGoalConfidence(event.target.value.trim() ? "high" : "none");
                }}
                placeholder="vazio se não houver confiança — nunca cookie/slogan"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:border-primary/50"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Confiança: {goalConfidence}
                {needsReview ? " · marcado para revisão" : ""}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background/50 p-4 space-y-2 text-sm">
            <p className="font-medium">Revisão — extraído × inferido × final</p>
            <p className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Site:</span> {websiteUrl || "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Inferido (objetivo):</span>{" "}
              {primaryGoal || (
                <span className="text-amber-600 dark:text-amber-400">vazio — revisar</span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Propostas finais:</span>{" "}
              {implementationIdeas.length
                ? implementationIdeas.map((i) => i.title).join(" · ")
                : "nenhuma"}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="contactName" className="mb-2 block text-sm font-medium">
                Nome do contato (e-mail)
              </label>
              <input
                id="contactName"
                value={contactName}
                onChange={(event) => setContactName(event.target.value)}
                placeholder="Ana Silva"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:border-primary/50"
              />
            </div>
            <div>
              <label htmlFor="recipientEmail" className="mb-2 block text-sm font-medium">
                E-mail do contato
              </label>
              <input
                id="recipientEmail"
                type="email"
                value={recipientEmail}
                onChange={(event) => setRecipientEmail(event.target.value)}
                placeholder="contato@empresa.com.br"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:border-primary/50"
              />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-background/60 px-4 py-3 text-sm">
            <span className="text-muted-foreground">Slug (sufixo aleatório na gravação): </span>
            <span className="font-medium text-primary">/lp/{previewSlug}-••••</span>
            {lastSavedSlug ? (
              <p className="mt-1 text-xs text-muted-foreground">Último rascunho: /lp/{lastSavedSlug}</p>
            ) : null}
          </div>

          <button
            type="submit"
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 transition"
          >
            Salvar rascunho (não publica)
          </button>
        </form>

        <LeadOutreachEmailModule
          companyName={companyName}
          contactName={contactName}
          recipientEmail={recipientEmail}
          segmentSlug={segmentSlug}
          primaryGoal={primaryGoal}
          implementationIdeas={implementationIdeas}
          solutionCases={solutionCases}
          landingUrl={
            lastSavedSlug ? `${appOrigin}/lp/${lastSavedSlug}` : undefined
          }
        />

        <div className="mt-10">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-heading font-semibold">Páginas geradas</h2>
            <span className="text-xs rounded-full border border-border px-2.5 py-1 text-muted-foreground">
              {leads.length} {leads.length === 1 ? "página" : "páginas"}
            </span>
          </div>
          <div className="mt-4 space-y-3">
            {listLoading ? (
              <p className="text-sm text-muted-foreground">Carregando…</p>
            ) : leads.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma página gerada ainda.</p>
            ) : (
              leads.map((lead) => (
                <div
                  key={lead.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3 md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <p className="font-medium">
                      {lead.companyName}{" "}
                      <span
                        className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          lead.status === "published"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                        }`}
                      >
                        {lead.status === "published" ? "publicada" : "rascunho"}
                      </span>
                      {lead.needsReview ? (
                        <span className="ml-1 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-destructive/10 text-destructive">
                          revisar
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Segmento: {lead.segmentSlug} · Criada em{" "}
                      {new Date(lead.createdAt).toLocaleDateString("pt-BR")}
                    </p>
                    {lead.status === "published" ? (
                      <a
                        href={`${appOrigin}/lp/${lead.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-block text-xs text-primary hover:underline break-all"
                      >
                        {`${appOrigin}/lp/${lead.slug}`}
                      </a>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">
                        /lp/{lead.slug} · 404 até aprovar
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    {lead.status !== "published" ? (
                      <button
                        type="button"
                        disabled={publishingSlug === lead.slug}
                        className="text-sm text-primary hover:underline disabled:opacity-50"
                        onClick={() => void handlePublishLead(lead)}
                      >
                        {publishingSlug === lead.slug ? "Publicando…" : "Aprovar e publicar"}
                      </button>
                    ) : (
                      <Link to={`/lp/${lead.slug}`} className="text-sm text-primary hover:underline">
                        Abrir página
                      </Link>
                    )}
                    {lead.status === "published" ? (
                      <button
                        type="button"
                        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                        onClick={async () => {
                          await navigator.clipboard.writeText(`${appOrigin}/lp/${lead.slug}`);
                          toast({
                            title: "Link copiado",
                            description: `URL /lp/${lead.slug} copiada.`,
                          });
                        }}
                      >
                        Copiar link
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={deletingSlug === lead.slug}
                      className="text-sm text-destructive hover:text-destructive/80 transition-colors disabled:opacity-50"
                      onClick={() => void handleDeleteLead(lead)}
                    >
                      {deletingSlug === lead.slug ? "Apagando…" : "Rejeitar / apagar"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminLeadGeneratorPage;
