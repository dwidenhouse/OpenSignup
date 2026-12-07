import type { CatalogLocale } from '@/i18n/config';
import { getServerTranslator } from '@/i18n/server';
import { SUPPORT_EMAIL, SUPPORT_MAILTO, operatorLabel } from '@/lib/site-config';

export function HelpContact({ locale }: { locale: CatalogLocale }) {
  const t = getServerTranslator(locale, 'site.help');
  // No address when the instance hides it: point at the operator by name.
  if (SUPPORT_EMAIL === null || SUPPORT_MAILTO === null) {
    return (
      <p className="text-sm text-ink-muted">{t('contactHidden', { operator: operatorLabel() })}</p>
    );
  }
  return (
    <p className="text-sm text-ink-muted">
      {t.rich('contact', {
        email: SUPPORT_EMAIL,
        link: (chunks) => (
          <a href={SUPPORT_MAILTO} className="text-brand underline">
            {chunks}
          </a>
        ),
      })}
    </p>
  );
}
