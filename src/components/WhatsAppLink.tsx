import type { ReactNode } from "react";
import { trackWhatsAppClick } from "@/lib/analytics";
import { createWhatsAppUrl, WHATSAPP_QUOTE_URL } from "@/lib/whatsapp";

type WhatsAppLinkProps = {
  children: ReactNode;
  className?: string;
  source: string;
  ariaLabel?: string;
  /** Mensagem limpa pré-preenchida. Sem código, sem pitch de atendente. */
  message?: string;
};

const WhatsAppLink = ({ children, className, source, ariaLabel, message }: WhatsAppLinkProps) => (
  <a
    href={message?.trim() ? createWhatsAppUrl(message) : WHATSAPP_QUOTE_URL}
    target="_blank"
    rel="noopener"
    aria-label={ariaLabel}
    className={className}
    onClick={() => trackWhatsAppClick(source)}
  >
    {children}
  </a>
);

export default WhatsAppLink;
