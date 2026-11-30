/**
 * Tests for route protection rules.
 */

import { isProtected, isValidNextUrl, sanitizeNextUrl } from '@/lib/authz/routes';

describe('isProtected', () => {
  describe('public routes', () => {
    it.each([
      '/auth/login',
      '/auth/callback',
      '/auth/logout',
      '/auth/recuperar',
      '/auth/restablecer/abc123',
      '/invitacion/token123',
      '/invitacion/some-long-token-here',
      '/certificado/abc123',
      '/api/health',
      '/api/auth/recover',
      '/api/auth/callback',
      '/api/invitations/token123/accept',
      '/api/certificates/abc123',
      '/api/webhooks/bold',
      '/api/jobs/daily',
      // La portada (19/9): pública sin sesión; con sesión redirige (app/page.tsx).
      '/',
      // Registro público (Fase B, 23/9): con sesión redirige (app/(public)/registro/page.tsx).
      '/registro',
      '/api/auth/register',
      // SEO-01 (11/10): sin esto el middleware los mandaba al login.
      '/robots.txt',
      '/sitemap.xml',
      '/politica-de-datos',
      '/eliminar-datos',
    ])('%s is NOT protected', (path) => {
      expect(isProtected(path)).toBe(false);
    });
  });

  describe('protected routes', () => {
    it.each([
      '/robots.txt.bak',
      '/ingresar',
      '/inicio',
      '/aprender',
      '/aprender/tema/123',
      '/aprender/examen/456',
      '/aprender/resultados',
      '/aprender/mi-cuenta',
      '/contenido',
      '/contenido/temas/123',
      '/cohortes',
      '/cohortes/123',
      '/personas',
      '/cartera',
      '/admin/institucion',
      '/admin/auditoria',
      '/api/me',
      '/api/learn/cohort',
      '/api/learn/lessons/123',
      '/api/content/lessons',
      '/api/billing/payments',
      '/notificaciones',
    ])('%s IS protected', (path) => {
      expect(isProtected(path)).toBe(true);
    });
  });
});

describe('isValidNextUrl', () => {
  describe('valid URLs', () => {
    it.each([
      '/',
      '/aprender',
      '/aprender/tema/123',
      '/contenido?tab=lessons',
      '/admin/auditoria#section',
      '/path/with/many/segments',
    ])('%s is valid', (url) => {
      expect(isValidNextUrl(url)).toBe(true);
    });
  });

  describe('invalid URLs', () => {
    it('rejects null', () => {
      expect(isValidNextUrl(null)).toBe(false);
    });

    it('rejects undefined', () => {
      expect(isValidNextUrl(undefined)).toBe(false);
    });

    it('rejects empty string', () => {
      expect(isValidNextUrl('')).toBe(false);
    });

    it('rejects protocol-relative URL (//evil.com)', () => {
      expect(isValidNextUrl('//evil.com')).toBe(false);
    });

    it('rejects protocol-relative with path (//evil.com/path)', () => {
      expect(isValidNextUrl('//evil.com/path')).toBe(false);
    });

    it('rejects https URL', () => {
      expect(isValidNextUrl('https://evil.com')).toBe(false);
    });

    it('rejects http URL', () => {
      expect(isValidNextUrl('http://evil.com')).toBe(false);
    });

    it('rejects URL without leading slash', () => {
      expect(isValidNextUrl('aprender')).toBe(false);
    });

    it('rejects URL with scheme in path', () => {
      expect(isValidNextUrl('/redirect?url=https://evil.com')).toBe(false);
    });

    it('rejects tab, newline and other control characters (31/10)', () => {
      for (const url of ['/\t/evil.com', '/\n/evil.com', '/\r/evil.com', '/\u0000/evil.com']) {
        expect(isValidNextUrl(url)).toBe(false);
      }
      // Codificados siguen siendo una ruta propia: el navegador no los decodifica al resolver.
      expect(isValidNextUrl('/%09/evil.com')).toBe(true);
    });

    it('rejects URL with backslash', () => {
      expect(isValidNextUrl('/path\\..\\evil')).toBe(false);
    });
  });
});

describe('sanitizeNextUrl', () => {
  it('returns valid URL unchanged', () => {
    expect(sanitizeNextUrl('/aprender/tema/123')).toBe('/aprender/tema/123');
  });

  it('returns "/" for invalid URL', () => {
    expect(sanitizeNextUrl('//evil.com')).toBe('/ingresar');
  });

  it('returns "/" for null', () => {
    expect(sanitizeNextUrl(null)).toBe('/ingresar');
  });

  it('returns "/" for undefined', () => {
    expect(sanitizeNextUrl(undefined)).toBe('/ingresar');
  });
});
