import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/lib/site-config';

/**
 * The instance's contact address as a mailto link. Renders nothing when the
 * instance hides it; callers pick their own wording for that case.
 */
export function ContactEmail() {
  if (SUPPORT_EMAIL === null || SUPPORT_MAILTO === null) return null;
  return (
    <a href={SUPPORT_MAILTO} className="text-brand underline">
      {SUPPORT_EMAIL}
    </a>
  );
}
