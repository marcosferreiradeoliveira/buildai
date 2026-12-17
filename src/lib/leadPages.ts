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
  websiteUrl?: string | null;
  solutionCases?: LeadSolutionCase[] | null;
  implementationIdeas?: LeadImplementationIdea[] | null;
  createdAt: string;
  updatedAt?: string;
};

const docToLead = (id: string, data: DocumentData): LeadPageConfig => {
  const row = data as LeadPageDoc;
  return {
    id: typeof row.id === "string" && row.id ? row.id : id,
    slug: String(row.slug ?? id),
    segmentSlug: String(row.segmentSlug ?? ""),
    companyName: String(row.companyName ?? ""),
    city: row.city ?? undefined,
    primaryGoal: row.primaryGoal ?? undefined,
    websiteUrl: row.websiteUrl ?? undefined,
    solutionCases: Array.isArray(row.solutionCases) ? row.solutionCases : undefined,
    implementationIdeas: Array.isArray(row.implementationIdeas)
      ? row.implementationIdeas
      : undefined,
    createdAt: String(row.createdAt ?? new Date().toISOString()),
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

    const payload: LeadPageDoc = {
      id,
      slug: lead.slug,
      segmentSlug: lead.segmentSlug,
      companyName: lead.companyName,
      city: lead.city ?? null,
      primaryGoal: lead.primaryGoal ?? null,
      websiteUrl: lead.websiteUrl ?? null,
      solutionCases: lead.solutionCases?.length ? lead.solutionCases : null,
      implementationIdeas: lead.implementationIdeas?.length ? lead.implementationIdeas : null,
      createdAt,
      updatedAt: now,
    };

    await setDoc(ref, payload, { merge: true });
    return docToLead(lead.slug, payload);
  }

  return saveLeadPageLocal(lead);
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
    return `Identificamos oportunidades de IA e automação para a ${companyName}${cityLabel}, com foco em ${pitch.toLowerCase()}.`;
  }

  return `Diagnóstico gratuito com implementações de IA e automação sugeridas para a ${companyName}, sem compromisso.`;
};

export const createLeadSlug = (segmentSlug: string, companyName: string): string => {
  const normalizedCompany = companyName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  const normalizedSegment = segmentSlug
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  return `${normalizedCompany || "empresa"}-${normalizedSegment || "segmento"}`;
};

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
  const cleanGoalForLabels =
    lead.primaryGoal?.trim() && !/!\[|blob:/i.test(lead.primaryGoal)
      ? lead.primaryGoal.trim()
      : "";
  const objectiveLabel = cleanGoalForLabels ? ` com foco em ${cleanGoalForLabels}` : "";

  content.prospectCompanyName = companyName;

  content.seo.title = `Diagnóstico gratuito de IA — ${companyName} | BuildAI`;
  content.seo.description = `Diagnóstico gratuito de uso de IA da BuildAI para ${companyName}${cityLabel}: oportunidades de automação e software sob medida para o caso de vocês.`;
  content.seo.previewImageSrc = buildai.seo.previewImageSrc;
  content.seo.faviconHref = buildai.seo.faviconHref;

  content.navbar.brandName = buildai.navbar.brandName;
  content.navbar.logoSrc = buildai.navbar.logoSrc;
  content.navbar.navLinks = [
    { label: "Implementações", href: "#implementacoes" },
    { label: "Portfólio", href: "#portfolio" },
    { label: "Serviços", href: "#servicos" },
    { label: "Processo", href: "#build-in-public" },
    { label: "Tecnologias", href: "#tech-stack" },
    { label: "Contato", href: "#contato" },
  ];
  content.navbar.ctaLabel = "Agendar diagnóstico";

  content.hero.badge = "Diagnóstico gratuito de IA";
  content.hero.title = "Diagnóstico de uso de IA para";
  content.hero.highlightedText = companyName;
  content.hero.titleSuffix = undefined;

  content.hero.description = buildLeadHeroDescription(companyName, safeCity, lead.primaryGoal);
  content.hero.primaryCtaLabel = "Pedir orçamento no WhatsApp";
  content.hero.secondaryCtaLabel = "Ver cases";

  content.services.description = `A BuildAI recomenda para a ${companyName}${cityLabel} soluções de IA e automação alinhadas às metas do negócio.`;

  content.implementationIdeas = {
    eyebrow: "Diagnóstico gratuito",
    title: "Oportunidades de IA para",
    highlightedText: companyName,
    description: `Implementações sugeridas pela BuildAI com base no contexto da ${companyName}:`,
    items: buildImplementationIdeas(lead),
  };

  content.portfolio = {
    ...buildai.portfolio,
    eyebrow: "Portfólio BuildAI",
    title: "Confira nosso",
    highlightedText: "portfólio",
    description: "Cases reais que a BuildAI já entregou em automação, MicroSaaS e software sob medida.",
    backgroundImageSrc: undefined,
  };

  content.contact.title = "Pronto para transformar a";
  content.contact.highlightedText = companyName;
  content.contact.description = `Converse com a BuildAI e veja como aplicar IA e automação na ${companyName}${objectiveLabel}.`;
  content.contact.submitLabel = "Quero conversar com a BuildAI";
  content.contact.copyrightName = buildai.contact.copyrightName;

  return content;
};
