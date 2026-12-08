/**
 * El nombre de algo, enlazado a su página si quien mira puede abrirla (7/12). El `href` lo
 * decide `staffLinks` (`lib/nav/staff-links.ts`): sin él, el nombre se pinta igual, en texto.
 */

import type { Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function EntityLink({
  href,
  className,
  children,
}: {
  href: string | null;
  className?: string;
  children: ReactNode;
}) {
  if (!href) return <span className={className}>{children}</span>;
  return (
    <Link
      href={href as Route}
      className={cn('text-text-link underline underline-offset-4', className)}
    >
      {children}
    </Link>
  );
}
