import { MessageCircle } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import {
  BUSINESS_WHATSAPP_DISPLAY,
  WHATSAPP_COPY,
  buildGeneralMessage,
  buildWhatsAppUrl,
} from '../lib/whatsapp';

export function WhatsAppWidget() {
  const { lang } = useLanguage();
  const copy = WHATSAPP_COPY[lang];

  return (
    <div className="fixed bottom-5 left-5 z-40">
      <a
        href={buildWhatsAppUrl(buildGeneralMessage(lang))}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${copy.widgetAria} (${BUSINESS_WHATSAPP_DISPLAY})`}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#1B5E3A] text-[#F5EFE4] border border-[#B18A4A]/70 shadow-lg hover:bg-[#14472B] transition-colors text-xs sm:text-sm font-medium"
      >
        <MessageCircle className="w-4 h-4 shrink-0" />
        <span>{copy.navChipLabel}</span>
      </a>
    </div>
  );
}
