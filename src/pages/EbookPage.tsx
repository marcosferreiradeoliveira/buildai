import { FormEvent, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import SeoHead from "@/components/SeoHead";
import { trackEvent } from "@/lib/analytics";

const PDF_URL = "/ebook/50-coisas.pdf";
const CONVERTLY_URL = "https://convertlynow.web.app/buildai";
const OG_IMAGE = "/ebook/og-cover.jpg";

const CHAPTERS = [
  {
    title: "Atendimento e vendas",
    description: "10 itens: gargalo no comercial, como o sistema responde e o sinal de que precisa.",
  },
  {
    title: "Financeiro",
    description: "10 itens: cobrança, conciliação e rotina financeira que ainda dependem de alguém.",
  },
  {
    title: "Operação",
    description: "10 itens: processos internos, handoff entre equipes e retrabalho no dia a dia.",
  },
  {
    title: "Marketing e conteúdo",
    description: "10 itens: posts, leads e campanhas que travam sem um fluxo claro.",
  },
  {
    title: "Gestão e relatórios",
    description: "10 itens: números espalhados, painéis manuais e o que a manhã deveria trazer pronto.",
  },
] as const;

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

type FormState = {
  name: string;
  email: string;
  whatsapp: string;
  consent: boolean;
};

const emptyForm: FormState = {
  name: "",
  email: "",
  whatsapp: "",
  consent: false,
};

const EbookPage = () => {
  const [params] = useSearchParams();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const utms = useMemo(
    () => ({
      utmSource: params.get("utm_source")?.trim() || undefined,
      utmMedium: params.get("utm_medium")?.trim() || undefined,
      utmCampaign: params.get("utm_campaign")?.trim() || undefined,
      utmContent: params.get("utm_content")?.trim() || undefined,
      utmTerm: params.get("utm_term")?.trim() || undefined,
    }),
    [params],
  );

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/ebook-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          whatsapp: form.whatsapp || undefined,
          consent: form.consent,
          ...utms,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        ok?: boolean;
        pdfUrl?: string;
      };

      if (!response.ok && response.status !== 200) {
        setError(payload.error || "Não foi possível enviar. Tente de novo.");
        setSubmitting(false);
        return;
      }

      if (response.status === 400) {
        setError(payload.error || "Confira os campos e tente de novo.");
        setSubmitting(false);
        return;
      }

      trackEvent("ebook_lead_submit", {
        source: "landing_ebook",
        ...(utms.utmSource ? { utm_source: utms.utmSource } : {}),
        ...(utms.utmMedium ? { utm_medium: utms.utmMedium } : {}),
        ...(utms.utmCampaign ? { utm_campaign: utms.utmCampaign } : {}),
      });

      if (typeof window.fbq === "function") {
        window.fbq("track", "Lead", { content_name: "landing_ebook" });
      }

      setDone(true);
    } catch {
      // Soft-fail: still unlock download
      trackEvent("ebook_lead_submit", { source: "landing_ebook", offline: true });
      setDone(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070A12] text-[#F0F0F0]">
      <SeoHead
        title="50 coisas que eu posso automatizar na minha empresa | BuildAI"
        description="Marque o que dói hoje, escolha 3 e tire do papel. Ebook grátis para donos de PME — atendimento, financeiro, operação, marketing e gestão."
        previewImageSrc={OG_IMAGE}
        faviconHref="/favicon.png"
        canonicalPath="/ebook"
      />

      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link to="/" className="text-sm font-semibold tracking-wide text-[#40C0F0]">
            BuildAI
          </Link>
          <a
            href={CONVERTLY_URL}
            className="text-sm text-[#F0F0F0]/80 transition hover:text-[#40C0F0]"
            target="_blank"
            rel="noopener noreferrer"
          >
            Construa agora o seu
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:pt-14">
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
          <img
            src="/marcos.webp"
            alt="Marcos Ferreira, BuildAI"
            width={96}
            height={96}
            className="h-24 w-24 shrink-0 rounded-full object-cover ring-2 ring-[#40C0F0]/40"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#40C0F0]">Ebook grátis</p>
            <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">
              50 coisas que eu posso automatizar na minha empresa
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[#F0F0F0]/80 sm:text-lg">
              Marque o que dói hoje, escolha 3 e tire do papel. Ebook grátis para donos de PME.
            </p>
            <p className="mt-2 text-sm text-[#F0F0F0]/55">Por Marcos Ferreira · BuildAI · 38 páginas</p>
          </div>
        </div>

        <section className="mt-12">
          <h2 className="text-lg font-semibold text-[#40C0F0]">O que tem dentro</h2>
          <p className="mt-2 text-sm text-[#F0F0F0]/70">
            Cinco capítulos, 10 itens cada. Em cada um: o gargalo, como o sistema resolve e o sinal de que precisa.
          </p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {CHAPTERS.map((chapter, index) => (
              <li
                key={chapter.title}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left"
              >
                <span className="text-xs font-semibold text-[#40C0F0]">Capítulo {index + 1}</span>
                <h3 className="mt-1 font-semibold">{chapter.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#F0F0F0]/65">{chapter.description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12 rounded-2xl border border-[#40C0F0]/25 bg-[#0B1220] p-5 sm:p-8">
          {done ? (
            <div className="text-center">
              <h2 className="text-2xl font-bold">Pronto — o ebook é seu</h2>
              <p className="mt-3 text-[#F0F0F0]/75">
                Baixe o PDF agora. Se quiser, continue na página do Convertly para montar o seu fluxo.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <a
                  href={PDF_URL}
                  download
                  className="inline-flex items-center justify-center rounded-full bg-[#40C0F0] px-6 py-3 text-sm font-semibold text-[#070A12] transition hover:brightness-110"
                  onClick={() => trackEvent("ebook_pdf_download", { source: "landing_ebook" })}
                >
                  Baixar o PDF
                </a>
                <a
                  href={CONVERTLY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-full border border-[#40C0F0]/50 px-6 py-3 text-sm font-semibold text-[#40C0F0] transition hover:bg-[#40C0F0]/10"
                >
                  Construa agora o seu
                </a>
              </div>
              <p className="mt-6 text-xs text-[#F0F0F0]/45">
                Link permanente:{" "}
                <a href={PDF_URL} className="underline decoration-[#40C0F0]/40 hover:text-[#40C0F0]">
                  buildai.dev.br{PDF_URL}
                </a>
              </p>
            </div>
          ) : (
            <>
              <h2 className="text-xl font-bold sm:text-2xl">Receba o ebook grátis</h2>
              <p className="mt-2 text-sm text-[#F0F0F0]/70">
                Nome e e-mail bastam. WhatsApp é opcional. O PDF também fica em URL permanente depois do cadastro.
              </p>
              <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
                <div>
                  <label htmlFor="ebook-name" className="mb-1.5 block text-sm font-medium">
                    Nome
                  </label>
                  <input
                    id="ebook-name"
                    name="name"
                    required
                    autoComplete="name"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full rounded-xl border border-white/15 bg-[#070A12] px-4 py-3 text-[#F0F0F0] outline-none ring-[#40C0F0] placeholder:text-[#F0F0F0]/35 focus:ring-2"
                    placeholder="Seu nome"
                  />
                </div>
                <div>
                  <label htmlFor="ebook-email" className="mb-1.5 block text-sm font-medium">
                    E-mail
                  </label>
                  <input
                    id="ebook-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full rounded-xl border border-white/15 bg-[#070A12] px-4 py-3 text-[#F0F0F0] outline-none ring-[#40C0F0] placeholder:text-[#F0F0F0]/35 focus:ring-2"
                    placeholder="voce@empresa.com"
                  />
                </div>
                <div>
                  <label htmlFor="ebook-whatsapp" className="mb-1.5 block text-sm font-medium">
                    WhatsApp <span className="font-normal text-[#F0F0F0]/45">(opcional)</span>
                  </label>
                  <input
                    id="ebook-whatsapp"
                    name="whatsapp"
                    type="tel"
                    autoComplete="tel"
                    value={form.whatsapp}
                    onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value }))}
                    className="w-full rounded-xl border border-white/15 bg-[#070A12] px-4 py-3 text-[#F0F0F0] outline-none ring-[#40C0F0] placeholder:text-[#F0F0F0]/35 focus:ring-2"
                    placeholder="21 98501-5148"
                  />
                </div>
                <label className="flex items-start gap-3 text-left text-sm text-[#F0F0F0]/75">
                  <input
                    type="checkbox"
                    required
                    checked={form.consent}
                    onChange={(e) => setForm((f) => ({ ...f, consent: e.target.checked }))}
                    className="mt-1 h-4 w-4 rounded border-white/30 bg-[#070A12] text-[#40C0F0] focus:ring-[#40C0F0]"
                  />
                  <span>
                    Concordo com o tratamento dos meus dados conforme a{" "}
                    <Link to="/privacidade" className="text-[#40C0F0] underline underline-offset-2">
                      Política de Privacidade
                    </Link>
                    , para receber o ebook e comunicações da BuildAI.
                  </span>
                </label>
                {error ? <p className="text-sm text-red-300">{error}</p> : null}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-[#40C0F0] px-6 py-3.5 text-sm font-semibold text-[#070A12] transition hover:brightness-110 disabled:opacity-60"
                >
                  {submitting ? "Enviando…" : "Quero o ebook grátis"}
                </button>
              </form>
              <p className="mt-4 text-center text-sm text-[#F0F0F0]/55">
                Ou{" "}
                <a href={CONVERTLY_URL} className="text-[#40C0F0] hover:underline" target="_blank" rel="noopener noreferrer">
                  construa agora o seu
                </a>{" "}
                no Convertly.
              </p>
            </>
          )}
        </section>
      </main>

      <footer className="border-t border-white/10 py-8 text-center text-xs text-[#F0F0F0]/45">
        <p>
          © {new Date().getFullYear()} BuildAI ·{" "}
          <Link to="/privacidade" className="hover:text-[#40C0F0]">
            Privacidade
          </Link>
        </p>
      </footer>
    </div>
  );
};

export default EbookPage;
