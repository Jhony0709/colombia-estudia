/**
 * Route capability guard verification.
 * SSOT: plan/02-fundaciones.md §10
 *
 * Ensures every API route either:
 * - Has capability check (`capability:` or `withCapability(`)
 * - Is explicitly listed in PUBLIC_ROUTES with justification
 */

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..', '..', '..', 'app', 'api');

/**
 * Public routes with justification.
 * If a route is deleted or renamed, the test fails until the list is updated.
 * If a route gains capability protection, remove it from this list.
 */
const PUBLIC_ROUTES = new Map([
  ['health/route.ts', 'health check sin sesión'],
  ['auth/login/route.ts', 'endpoint de login'],
  ['auth/logout/route.ts', 'endpoint de logout'],
  // App móvil (27/11): la sesión por token; ver reference/03-ui/movil.md «Sesión».
  ['auth/token/route.ts', 'login de la app; mismo límite por correo que el login'],
  ['auth/token/mfa/route.ts', 'segundo factor de la app; Bearer aal1 de su propio login'],
  ['auth/refresh/route.ts', 'renovar con el refreshToken; límite por IP'],
  ['auth/magic-link/route.ts', 'magic link sin sesión'],
  ['auth/recover/route.ts', 'recuperación sin sesión'],
  ['auth/reset/route.ts', 'reset con token de sesión (no capability)'],
  [
    'auth/register/route.ts',
    'registro público (Fase B, 23/9); límite por IP en lib/http/rate-limit.ts',
  ],
  ['auth/mfa/enroll/route.ts', 'MFA requiere sesión, no capability'],
  ['auth/mfa/verify/route.ts', 'MFA requiere sesión, no capability'],
  ['auth/mfa/factors/route.ts', 'MFA requiere sesión, no capability'],
  ['invitations/[token]/route.ts', 'token = credencial'],
  ['invitations/[token]/accept/route.ts', 'token = credencial'],
  ['invitations/[token]/request-new/route.ts', 'público por diseño'],
  ['me/route.ts', 'comprueba ctx.person a mano; Deuda: migrar a capability'],
  ['me/profile/route.ts', 'exige sesión; solo los datos propios (personId de la sesión)'],
  // Notificaciones: el contrato dice "cualquiera" (endpoints.md:34) porque cada quien
  // ve y marca LAS SUYAS. Lo que filtra no es un permiso sino el `personId` de la
  // sesión, que entra en el `where`; una capacidad no añadiría nada y daría a entender
  // que hay algo que un rol puede o no puede hacer aquí.
  ['notifications/route.ts', 'exige sesión; filtra por el personId del contexto'],
  [
    'notifications/[notificationId]/read/route.ts',
    'exige sesión; el personId del contexto va en el where del UPDATE',
  ],
  ['notifications/read-all/route.ts', 'exige sesión; solo marca las propias'],
  ['push/devices/route.ts', 'exige sesión; registra y borra el teléfono propio'],
  // Catálogo del estudiante (25/9): quien no tiene matrícula no tiene ninguna capacidad
  // (`resolveCapabilities`: STUDENT se resuelve por matrículas), y es justo quien se inscribe.
  // Lo que filtra es el `personId` del contexto y que la cohorte sea OPEN + FREE (catalog.service).
  [
    'learn/catalog/[cohortId]/enroll/route.ts',
    'exige sesión; se inscribe a sí mismo y solo en cohortes abiertas de programas gratuitos',
  ],
  // 6/10: pedir la matrícula de un curso de pago. No matricula; avisa al equipo.
  [
    'learn/catalog/[cohortId]/request/route.ts',
    'exige sesión; avisa al equipo de su propia solicitud y solo en cohortes abiertas de pago',
  ],
  // 6/10: pedir que habiliten el siguiente componente de la propia matrícula.
  [
    'learn/enrollments/[enrollmentId]/modules/[moduleId]/request/route.ts',
    'exige sesión; solo la matrícula propia (personId de la sesión) y un componente LOCKED',
  ],
  // 11/10: la opinión al terminar un componente de la propia matrícula.
  [
    'learn/enrollments/[enrollmentId]/modules/[moduleId]/feedback/route.ts',
    'exige sesión; solo la matrícula propia (personId de la sesión) y un componente terminado',
  ],
  // Fases 5 y 6 (19/9): tres rutas que se autentican por otra cosa que una capacidad.
  [
    'certificates/[code]/route.ts',
    'verificación pública de constancias (endpoints.md:49); límite por IP en lib/http/rate-limit.ts',
  ],
  [
    'learn/assessments/[assignmentId]/request/route.ts',
    'exige sesión; solo el examen propio (personId de la sesión) y detenido sin intentos',
  ],
  ['webhooks/bold/route.ts', 'firma de Bold (x-bold-signature), no sesión'],
  ['webhooks/whatsapp/route.ts', 'firma X-Hub-Signature-256 de Meta, no sesión'],
  ['jobs/daily/route.ts', 'CRON_SECRET en Authorization: Bearer, no sesión'],
  ['jobs/waiting-chats/route.ts', 'CRON_SECRET en Authorization: Bearer, no sesión'],
]);

function walk(dir: string, out: string[] = []): string[] {
  let entries: string[] = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walk(full, out);
    } else if (entry === 'route.ts') {
      out.push(full);
    }
  }
  return out;
}

const CAPABILITY_PATTERN = /capability\s*:|withCapability\s*\(/;

describe('route capability guard', () => {
  const routes = walk(ROOT);

  it('finds at least one route', () => {
    expect(routes.length).toBeGreaterThan(0);
  });

  describe('PUBLIC_ROUTES entries exist on disk', () => {
    it.each([...PUBLIC_ROUTES.keys()])('%s exists', (routeKey) => {
      const fullPath = join(ROOT, routeKey);
      expect(existsSync(fullPath)).toBe(true);
    });
  });

  describe('public routes do not have capability protection', () => {
    it.each([...PUBLIC_ROUTES.entries()])('%s (%s) has no capability', (routeKey) => {
      const fullPath = join(ROOT, routeKey);
      if (!existsSync(fullPath)) {
        // Already caught by "exists on disk" test
        return;
      }
      const source = readFileSync(fullPath, 'utf8');
      // If someone adds capability protection, remove from PUBLIC_ROUTES
      expect(CAPABILITY_PATTERN.test(source)).toBe(false);
    });
  });

  describe('protected routes have capability', () => {
    const protectedRoutes = routes.filter((routePath) => {
      const rel = relative(ROOT, routePath);
      return !PUBLIC_ROUTES.has(rel);
    });

    it.each(protectedRoutes)('%s has capability or withCapability', (routePath) => {
      const source = readFileSync(routePath, 'utf8');
      expect(CAPABILITY_PATTERN.test(source)).toBe(true);
    });
  });
});
