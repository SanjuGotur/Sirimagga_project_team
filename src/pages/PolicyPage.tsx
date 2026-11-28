import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Mail, MessageCircle } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { POLICY_TRANSLATIONS } from '../i18n/catalogTranslations';
import {
  BUSINESS_EMAIL,
  BUSINESS_WHATSAPP_DISPLAY,
  buildGeneralMessage,
  buildWhatsAppUrl,
} from '../lib/whatsapp';

export function PolicyPage({ forcedType }: { forcedType?: string }) {
  const { type } = useParams<{ type?: string }>();
  const { lang, t } = useLanguage();
  const key = forcedType || type || 'shipping';
  const langPolicies = POLICY_TRANSLATIONS[lang] || POLICY_TRANSLATIONS.en;
  const policy = langPolicies[key] || langPolicies.shipping;

  useEffect(() => {
    document.title = `${policy.title} | SIRIMAGGA`;
  }, [policy.title]);

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <header className="border-b border-[#B18A4A]/30 pb-4">
        <p className="text-xs uppercase tracking-[0.14em] text-[#651D2D] font-medium">
          SIRIMAGGA · {t.footer.customerCare}
        </p>
        <h1 className="font-serif-display text-3xl font-semibold text-[#332821] mt-1">
          {policy.title}
        </h1>
      </header>

      <div className="space-y-6">
        {policy.sections.map((sec) => (
          <section
            key={sec.heading}
            className="bg-[#FAF6EE] border border-[#B18A4A]/25 rounded-lg p-6 space-y-2"
          >
            <h2 className="font-serif-display text-lg font-semibold text-[#332821]">
              {sec.heading}
            </h2>
            <p className="text-sm text-[#332821]/85 leading-relaxed">{sec.body}</p>
          </section>
        ))}

        {key === 'contact' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <a
              href={buildWhatsAppUrl(buildGeneralMessage(lang))}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3.5 bg-[#1B5E3A] text-[#F5EFE4] rounded-lg p-5 hover:bg-[#14472B] transition-colors"
            >
              <MessageCircle className="w-6 h-6 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-[#F5EFE4]/80">
                  {t.footer.whatsappConcierge}
                </p>
                <p className="font-mono-code text-base font-semibold mt-0.5">
                  {BUSINESS_WHATSAPP_DISPLAY}
                </p>
              </div>
            </a>

            <a
              href={`mailto:${BUSINESS_EMAIL}`}
              className="flex items-center gap-3.5 bg-[#651D2D] text-[#F5EFE4] rounded-lg p-5 hover:bg-[#4F1522] transition-colors"
            >
              <Mail className="w-6 h-6 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-[#F5EFE4]/80">Gmail</p>
                <p className="text-base font-semibold truncate mt-0.5">{BUSINESS_EMAIL}</p>
              </div>
            </a>
          </section>
        )}
      </div>
    </main>
  );
}
