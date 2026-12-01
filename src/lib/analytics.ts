declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

/** Mesmo ID do snippet em index.html; env opcional para override. */
export const GA4_MEASUREMENT_ID =
  import.meta.env.VITE_GA_MEASUREMENT_ID?.trim() || "G-1MHT8QP7FC";

/** Mesmo ID do Meta Pixel em index.html; env opcional para override. */
export const META_PIXEL_ID =
  import.meta.env.VITE_META_PIXEL_ID?.trim() || "1458632146373575";

export const getGa4MeasurementId = (): string => GA4_MEASUREMENT_ID;

export const isGa4Enabled = (): boolean => Boolean(GA4_MEASUREMENT_ID);

const shouldTrackPath = (path: string): boolean => !path.startsWith("/admin");

const getGtag = (): ((...args: unknown[]) => void) | undefined => {
  if (typeof window === "undefined") return undefined;
  return typeof window.gtag === "function" ? window.gtag : undefined;
};

const getFbq = (): ((...args: unknown[]) => void) | undefined => {
  if (typeof window === "undefined") return undefined;
  return typeof window.fbq === "function" ? window.fbq : undefined;
};

/** Pageview em navegações SPA (a carga inicial é enviada pelos snippets no index.html). */
export const trackPageView = (path: string): void => {
  if (!shouldTrackPath(path)) return;

  const gtag = getGtag();
  if (gtag) {
    gtag("event", "page_view", {
      send_to: GA4_MEASUREMENT_ID,
      page_path: path,
      page_location: `${window.location.origin}${path}`,
      page_title: document.title,
    });
  }

  const fbq = getFbq();
  if (fbq) {
    fbq("track", "PageView");
  }
};

export const trackEvent = (
  eventName: string,
  params?: Record<string, string | number | boolean>,
): void => {
  const gtag = getGtag();
  if (gtag) {
    gtag("event", eventName, params);
  }
};

/** Clique em qualquer link ou ação que abre o WhatsApp. */
export const trackWhatsAppClick = (source: string): void => {
  trackEvent("whatsapp_click", { source });

  const fbq = getFbq();
  if (!fbq) return;

  // Formulário → Contact; demais CTAs de WhatsApp → Lead.
  if (source === "contact_form") {
    fbq("track", "Contact", { content_name: source });
    return;
  }
  fbq("track", "Lead", { content_name: source });
};
