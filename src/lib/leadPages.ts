import { baseLandingContent, getSegmentLandingContent } from "@/content/landing";
import { getFirestoreDb, isFirebaseConfigured } from "@/lib/firebaseClient";
import { resolveImplementationIdeas } from "@/lib/leadSegmentSolutions";
import {
  isInvalidCity,
  looksLikeScrapedMarketingCopy,
  sanitizeCompanyName,
  summarizePrimaryGoal,
  type LeadSolutionCase,
} from "@/lib/leadWebsiteExtract";
import { LeadImplementationIdea, LeadPageConfig } from "@/types/lead";
import { LandingContent, ProjectItem } from "@/types/landing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  where,
  type DocumentData,
} from "firebase/firestore";

const STORAGE_KEY = "buildai.lead-pages";
const COLLECTION = "lead_pages";

type LeadPageDoc = {
  id: string;
  slug: string;
  segmentSlug: string;
  companyName: string;
  city?: string | null;
  primaryGoal?: string | null;
  needsReview?: boolean | null;
  goalConfidence?: "high" | "low" | "none" | null;
  websiteUrl?: string | null;
  solutionCases?: LeadSolutionCase[] | null;
  implementationIdeas?: LeadImplementationIdea[] | null;
  status?: "draft" | "published" | null;
  createdAt: string;
  publishedAt?: string | null;
  updatedAt?: string;
};

const docToLead = (id: string, data: DocumentData): LeadPageConfig => {
  const row = data as LeadPageDoc;
  const status = row.status === "published" ? "published" : "draft";
  return {
    id: typeof row.id === "string" && row.id ? row.id : id,
    slug: String(row.slug ?? id),
    segmentSlug: String(row.segmentSlug ?? ""),
    companyName: String(row.companyName ?? ""),
    city: row.city ?? undefined,
    primaryGoal: row.primaryGoal ?? undefined,
    needsReview: Boolean(row.needsReview),
    goalConfidence: row.goalConfidence ?? (row.primaryGoal ? "low" : "none"),
    websiteUrl: row.websiteUrl ?? undefined,
    solutionCases: Array.isArray(row.solutionCases) ? row.solutionCases : undefined,
    implementationIdeas: Array.isArray(row.implementationIdeas)
      ? row.implementationIdeas
      : undefined,
    status,
    createdAt: String(row.createdAt ?? new Date().toISOString()),
    publishedAt: row.publishedAt ?? undefined,
  };
};

const parseStoredLeads = (value: string | null): LeadPageConfig[] => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as LeadPageConfig[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const getLeadPagesLocal = (): LeadPageConfig[] => {
  if (typeof window === "undefined") return [];
  return parseStoredLeads(window.localStorage.getItem(STORAGE_KEY));
};

const getLeadPageBySlugLocal = (slug: string): LeadPageConfig | undefined =>
  getLeadPagesLocal().find((lead) => lead.slug === slug);

const saveLeadPageLocal = (lead: Omit<LeadPageConfig, "id" | "createdAt">): LeadPageConfig => {
  if (typeof window === "undefined") {
    throw new Error("saveLeadPage só pode ser usado no navegador.");
  }

  const leads = getLeadPagesLocal();
  const sameSlugIndex = leads.findIndex((item) => item.slug === lead.slug);

  const persistedLead: LeadPageConfig = {
    id: sameSlugIndex >= 0 ? leads[sameSlugIndex].id : crypto.randomUUID(),
    createdAt: sameSlugIndex >= 0 ? leads[sameSlugIndex].createdAt : new Date().toISOString(),
    ...lead,
  };

  if (sameSlugIndex >= 0) {
    leads[sameSlugIndex] = persistedLead;
  } else {
    leads.unshift(persistedLead);
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
  return persistedLead;
};

export const loadLeadPages = async (): Promise<LeadPageConfig[]> => {
  const db = getFirestoreDb();
  if (db) {
    const snapshot = await getDocs(query(collection(db, COLLECTION), orderBy("createdAt", "desc")));
    return snapshot.docs.map((item) => docToLead(item.id, item.data()));
  }

  return getLeadPagesLocal();
};

export const loadLeadPageBySlug = async (slug: string): Promise<LeadPageConfig | null> => {
  const db = getFirestoreDb();
  if (db) {
    const byId = await getDoc(doc(db, COLLECTION, slug));
    if (byId.exists()) {
      return docToLead(byId.id, byId.data());
    }

    const matched = await getDocs(query(collection(db, COLLECTION), where("slug", "==", slug)));
    const first = matched.docs[0];
    if (!first) return null;
    return docToLead(first.id, first.data());
  }

  return getLeadPageBySlugLocal(slug) ?? null;
};

export const saveLeadPage = async (
  lead: Omit<LeadPageConfig, "id" | "createdAt">,
): Promise<LeadPageConfig> => {
  const db = getFirestoreDb();
  if (db) {
    const ref = doc(db, COLLECTION, lead.slug);
    const existing = await getDoc(ref);
    const now = new Date().toISOString();
    const createdAt = existing.exists()
      ? String((existing.data() as LeadPageDoc).createdAt ?? now)
      : now;
    const id = existing.exists()
      ? String((existing.data() as LeadPageDoc).id ?? lead.slug)
      : crypto.randomUUID();

    const status = lead.status === "published" ? "published" : "draft";
    const payload: LeadPageDoc = {
      id,
      slug: lead.slug,
      segmentSlug: lead.segmentSlug,
      companyName: lead.companyName,
      city: lead.city ?? null,
      primaryGoal: lead.primaryGoal ?? null,
      needsReview: lead.needsReview ?? null,
      goalConfidence: lead.goalConfidence ?? null,
      websiteUrl: lead.websiteUrl ?? null,
      solutionCases: lead.solutionCases?.length ? lead.solutionCases : null,
      implementationIdeas: lead.implementationIdeas?.length ? lead.implementationIdeas : null,
      status,
      createdAt,
      publishedAt: status === "published" ? (lead.publishedAt ?? now) : null,
      updatedAt: now,
    };

    await setDoc(ref, payload, { merge: true });
    return docToLead(lead.slug, payload);
  }

  return saveLeadPageLocal({ ...lead, status: lead.status ?? "draft" });
};

/** Evento leve no Firestore (tenant BuildAI / aicrm). Falha silenciosa. */
export const logProspectionEvent = async (event: {
  type: "lead_generated" | "landing_published" | "email_sent";
  slug?: string;
  companyName?: string;
  meta?: Record<string, string | undefined>;
}): Promise<void> => {
  const db = getFirestoreDb();
  if (!db) return;
  try {
    const id = crypto.randomUUID();
    const { meta, ...rest } = event;
    await setDoc(doc(db, "buildai_prospection_events", id), {
      ...rest,
      ...(meta ? { meta } : {}),
      origem: "prospeccao_landing",
      tenant: "BuildAI",
      createdAt: new Date().toISOString(),
    });
  } catch {
    // não bloqueia o fluxo do admin
  }
};

const removeLeadPageLocal = (slug: string, id?: string) => {
  if (typeof window === "undefined") return;

  const leads = getLeadPagesLocal().filter(
    (item) => item.slug !== slug && (!id || item.id !== id),
  );
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
};

const deleteLeadPageViaServerApi = async (
  lead: Pick<LeadPageConfig, "slug" | "id">,
): Promise<"deleted" | "unavailable"> => {
  if (typeof window === "undefined") return "unavailable";

  const response = await fetch("/api/delete-lead-page", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug: lead.slug, id: lead.id }),
  });

  const raw = await response.text();
  let payload: { error?: string } = {};
  if (raw) {
    try {
      payload = JSON.parse(raw) as { error?: string };
    } catch {
      payload = { error: raw.slice(0, 180) };
    }
  }

  if (response.status === 503) return "unavailable";

  if (!response.ok) {
    throw new Error(payload.error ?? `Falha ao apagar (HTTP ${response.status}).`);
  }

  return "deleted";
};

const deleteLeadPageWithClient = async (lead: Pick<LeadPageConfig, "slug" | "id">): Promise<void> => {
  const db = getFirestoreDb();
  if (!db) throw new Error("Firebase não configurado.");

  if (lead.slug?.trim()) {
    await deleteDoc(doc(db, COLLECTION, lead.slug.trim()));
    return;
  }

  if (lead.id) {
    const matched = await getDocs(query(collection(db, COLLECTION), where("id", "==", lead.id)));
    if (!matched.docs.length) {
      throw new Error("Lead não encontrado no Firebase.");
    }
    await Promise.all(matched.docs.map((item) => deleteDoc(item.ref)));
    return;
  }

  throw new Error("Informe slug ou id do lead.");
};

export const deleteLeadPage = async (lead: Pick<LeadPageConfig, "slug" | "id">): Promise<void> => {
  const normalizedSlug = lead.slug.trim();
  if (!normalizedSlug) throw new Error("Slug inválido.");

  if (isFirebaseConfigured()) {
    const viaApi = await deleteLeadPageViaServerApi(lead);
    if (viaApi === "deleted") {
      removeLeadPageLocal(normalizedSlug, lead.id);
      return;
    }

    await deleteLeadPageWithClient(lead);
    removeLeadPageLocal(normalizedSlug, lead.id);
    return;
  }

  if (typeof window === "undefined") {
    throw new Error("deleteLeadPage só pode ser usado no navegador.");
  }

  removeLeadPageLocal(normalizedSlug, lead.id);
};

export { isFirebaseConfigured };

/** @deprecated use isFirebaseConfigured */
export const isSupabaseConfigured = isFirebaseConfigured;

/** Frase completa para o hero — sem reticências nem corte no meio. */
const toHeroGoalLine = (goal: string | undefined): string | null => {
  if (!goal?.trim() || /!\[|blob:/i.test(goal)) return null;

  const clean = goal.trim().replace(/…+/g, "").trim();
  const sentences = clean.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [];

  if (sentences.length > 0) {
    const first = sentences[0];
    return first.length >= 20 ? first : null;
  }

  if (/[.!?]$/.test(clean) && clean.length >= 20) return clean;

  return null;
};

export const buildLeadHeroDescription = (
  companyName: string,
  city: string | undefined,
  primaryGoal: string | undefined,
): string => {
  const cityLabel = city && !isInvalidCity(city) ? ` em ${city}` : "";
  const goal = toHeroGoalLine(primaryGoal);

  if (goal && !looksLikeScrapedMarketingCopy(goal)) {
    const pitch = summarizePrimaryGoal(goal, 140).replace(/\.$/, "");
    return `Para a ${companyName}${cityLabel}, o gargalo mais provável hoje é ${pitch.toLowerCase()}. Abaixo, três sistemas sob medida que a BuildAI pode construir.`;
  }

  return `Para a ${companyName}${cityLabel}, montamos três propostas de sistema sob medida a partir da operação — sem pitch de WhatsApp, sem promessa genérica.`;
};

const randomSlugSuffix = (): string => Math.random().toString(36).slice(2, 6);

const slugifyPart = (value: string): string =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** Preview estável (sem sufixo). */
export const createLeadSlugBase = (segmentSlug: string, companyName: string): string =>
  `${slugifyPart(companyName) || "empresa"}-${slugifyPart(segmentSlug) || "segmento"}`;

/** Slug público com sufixo aleatório curto (não enumera a lista de leads). */
export const createLeadSlug = (segmentSlug: string, companyName: string): string =>
  `${createLeadSlugBase(segmentSlug, companyName)}-${randomSlugSuffix()}`;

const toProjectItems = (ideas: LeadImplementationIdea[]): ProjectItem[] =>
  ideas.map((item) => ({
    title: item.title,
    category: item.category,
    description: item.description,
    metric: item.metric,
  }));

const buildImplementationIdeas = (lead: LeadPageConfig): ProjectItem[] =>
  toProjectItems(
    resolveImplementationIdeas({
      implementationIdeas: lead.implementationIdeas,
      solutionCases: lead.solutionCases,
      segmentSlug: lead.segmentSlug,
      companyName: sanitizeCompanyName(lead.companyName),
      primaryGoal: lead.primaryGoal,
    }),
  );

export const buildLandingContentFromLead = (lead: LeadPageConfig): LandingContent => {
  const segmentTemplate = getSegmentLandingContent(lead.segmentSlug) ?? baseLandingContent;
  const content: LandingContent = JSON.parse(JSON.stringify(segmentTemplate));
  const buildai = baseLandingContent;
  const companyName = sanitizeCompanyName(lead.companyName);
  const safeCity = lead.city && !isInvalidCity(lead.city) ? lead.city : undefined;
  const cityLabel = safeCity ? ` em ${safeCity}` : "";
  const ideas = buildImplementationIdeas(lead).slice(0, 3);

  content.prospectCompanyName = companyName;
  content.showTrustSections = false;

  content.seo.title = `Sistema sob medida para ${companyName} | BuildAI`;
  content.seo.description = `Propostas de sistema sob medida da BuildAI para a ${companyName}${cityLabel}.`;
  content.seo.previewImageSrc = buildai.seo.previewImageSrc;
  content.seo.faviconHref = buildai.seo.faviconHref;
  content.seo.noIndex = true;

  content.navbar.brandName = buildai.navbar.brandName;
  content.navbar.logoSrc = buildai.navbar.logoSrc;
  content.navbar.navLinks = [
    { label: "Propostas", href: "#implementacoes" },
    { label: "Portfólio", href: "#portfolio" },
    { label: "Contato", href: "#contato" },
  ];
  content.navbar.ctaLabel = "Construa agora o seu";

  content.hero.badge = "Sistema sob medida para PMEs";
  content.hero.title = "Propostas para";
  content.hero.highlightedText = companyName;
  content.hero.titleSuffix = undefined;
  content.hero.description = buildLeadHeroDescription(companyName, safeCity, lead.primaryGoal);
  content.hero.primaryCtaLabel = "Construa agora o seu";
  content.hero.secondaryCtaLabel = "Ver propostas";
  content.hero.compact = true;
  content.hero.whatsappMessage = `Olá, Marcos. Vi as propostas para a ${companyName} e quero conversar.`;
  // Propostas na primeira tela (pills), não stats genéricos da home.
  content.hero.stats = ideas.slice(0, 3).map((item) => ({
    value: item.title.slice(0, 48),
    label: "",
  }));

  content.services = {
    eyebrow: "Sob medida",
    title: "O que a BuildAI constrói para",
    highlightedText: companyName,
    description: `Sistemas encaixados na operação da ${companyName}${cityLabel} — WhatsApp só como canal de conversa com o Marcos, nunca como o produto.`,
    items: [
      {
        title: "Sistema sob medida",
        description: "Fluxo interno, painéis e regras da operação — no lugar de planilha e retrabalho.",
        tag: "Operação",
      },
      {
        title: "Integração entre ferramentas",
        description: "Se hoje os dados passam de mão em mão, o sistema liga as pontas sem inventar processo.",
        tag: "Integração",
      },
      {
        title: "Acompanhamento com o Marcos",
        description: "Escopo combinado junto, construção acompanhada, entrega no que importa para a equipe.",
        tag: "Parceria",
      },
    ],
  };

  content.implementationIdeas = {
    eyebrow: "Propostas",
    title: "Sistemas sob medida para",
    highlightedText: companyName,
    description: `Três caminhos possíveis — linguagem condicional, sem promessa de ganho:`,
    items: ideas,
  };

  // Sem cronograma inventado na landing do lead.
  content.process = {
    ...buildai.process,
    eyebrow: "Como trabalhamos",
    title: "Conversa, escopo,",
    highlightedText: "construção",
    description:
      "Começa com 30 min com o Marcos. Escopo combinado. Sem prazo ou preço inventados nesta página.",
    timeline: [
      {
        date: "1",
        title: "Conversa",
        description: "Entende a operação e o gargalo real.",
        status: "done",
      },
      {
        date: "2",
        title: "Escopo",
        description: "Define o sistema sob medida — o que entra e o que fica de fora.",
        status: "active",
      },
      {
        date: "3",
        title: "Construção",
        description: "Entregas acompanhadas. Você vê o sistema nascer.",
        status: "upcoming",
      },
    ],
  };

  content.portfolio = {
    ...buildai.portfolio,
    eyebrow: "Portfólio BuildAI",
    title: "Confira nosso",
    highlightedText: "portfólio",
    description: "Cases reais de automação, MicroSaaS e software sob medida.",
    backgroundImageSrc: undefined,
    items: buildai.portfolio.items.filter((item) => !/whatsapp|atendente/i.test(item.title)),
  };

  content.contact.title = "Construa agora o sistema da";
  content.contact.highlightedText = companyName;
  content.contact.description = `Conversa direta no WhatsApp com o Marcos — sem pitch automático.`;
  content.contact.submitLabel = "Construa agora o seu";
  content.contact.copyrightName = buildai.contact.copyrightName;

  return content;
};
