'use client';

import { Link, useTranslation } from '@payloadcms/ui';
import { usePathname } from 'next/navigation';

// One arm of the company's mark; the other three are the same arm turned by 90°.
const ARM = 'M208 0 315 83 301 102 242 57 124 210 76 173ZM212 34 109 169 120 177 223 42Z';

function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 418 418" fill="#c89d66" fillRule="evenodd" aria-hidden="true">
      {[0, 90, 180, 270].map((turn) => <path key={turn} d={ARM} transform={`rotate(${turn} 209 209)`} />)}
    </svg>
  );
}

/** First crumb of the header. */
export const BrandIcon = () => <Mark size={22} />;

/** Above the sign-in form. */
export function BrandLogo() {
  const en = useTranslation().i18n.language === 'en';
  return (
    <div className="glk-logo">
      <Mark size={64} />
      <strong>{en ? 'State Leasing Company' : 'Государственная лизинговая компания'}</strong>
      <span>{en ? 'Website administration' : 'Управление сайтом'}</span>
    </div>
  );
}

/** Top of the side menu: the company and the two screens that are not collections. */
export function NavTop() {
  const pathname = usePathname().replace(/\/$/, '');
  const en = useTranslation().i18n.language === 'en';
  const links = [
    { id: 'nav-home', href: '/admin', label: en ? 'Overview' : 'Главная' },
    { id: 'nav-analytics', href: '/admin/analytics', label: en ? 'Site analytics' : 'Аналитика сайта' },
  ];
  return (
    <div className="glk-nav-top">
      <div className="glk-nav-brand">
        <Mark size={30} />
        <span><strong>{en ? 'SLC' : 'ОАО «ГЛК»'}</strong>slc.kg</span>
      </div>
      {links.map((l) => (
        <Link key={l.id} id={l.id} className="nav__link" href={l.href} prefetch={false} aria-current={pathname === l.href ? 'page' : undefined}>
          {pathname === l.href && <div className="nav__link-indicator" />}
          <span className="nav__link-label">{l.label}</span>
        </Link>
      ))}
    </div>
  );
}
