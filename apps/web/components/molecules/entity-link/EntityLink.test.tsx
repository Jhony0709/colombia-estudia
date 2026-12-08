/** @jest-environment node */
/**
 * EntityLink (7/12): el nombre enlazado si hay a dónde ir; si no, el mismo texto sin enlace.
 */

import { renderToStaticMarkup } from 'react-dom/server';
import { EntityLink } from './EntityLink';

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({
    href,
    className,
    children,
  }: {
    href: string;
    className?: string;
    children: React.ReactNode;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

it('con `href` es un enlace subrayado', () => {
  const html = renderToStaticMarkup(<EntityLink href="/personas/PER-0007">Laura Gómez</EntityLink>);
  expect(html).toMatch(/^<a href="\/personas\/PER-0007" class="text-text-link underline/);
  expect(html).toContain('Laura Gómez');
});

it('sin `href` es texto, con las mismas clases de quien lo pone', () => {
  expect(
    renderToStaticMarkup(
      <EntityLink href={null} className="xl:hidden">
        Laura Gómez
      </EntityLink>
    )
  ).toBe('<span class="xl:hidden">Laura Gómez</span>');
});
