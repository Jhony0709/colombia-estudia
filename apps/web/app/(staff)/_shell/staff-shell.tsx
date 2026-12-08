/**
 * El marco del personal: barra lateral con el conmutador de espacios, avisos y tema. Lo usan
 * los grupos `(staff)` y `(admin)` (4/10): eran dos copias y la de admin había perdido el
 * conmutador, así que Institución y Políticas no decían en qué espacio estaba uno.
 */

import { cookies } from 'next/headers';
import { requireStaffSession } from '@/lib/authz/staff';
import { getRequestContext } from '@/lib/authz/request-context';
import { SideNav } from '@/components/organisms/side-nav';
import { THEME_COOKIE, toTheme } from '@/lib/theme/theme';
import { buildStaffNav } from '@/lib/nav/staff-nav';
import { buildSpaces } from '@/lib/nav/spaces';
import { countUnread } from '@/features/notifications/server/notifications.service';
import { countWaitingConversations } from '@/features/messaging/server/conversations.service';
import { countPendingRequests } from '@/features/requests/server/requests.service';
import { logger } from '@/lib/observability/logger';

export async function StaffShell({ children }: { children: React.ReactNode }) {
  await requireStaffSession();
  const ctx = await getRequestContext();
  const unread = ctx.person
    ? await countUnread({ institutionId: ctx.institution.id, personId: ctx.person.id })
    : 0;
  const items = buildStaffNav(ctx.capabilities);
  // Lo que espera a alguien, sobre su destino y solo si lo ve: los chats que esperan asesor
  // (5/11) y las solicitudes pendientes (6/12).
  const counted = [
    ['/mensajes', 'nav-waiting-count-failed', countWaitingConversations],
    ['/solicitudes', 'nav-requests-count-failed', countPendingRequests],
  ] as const;
  await Promise.all(
    counted.map(async ([href, event, count]) => {
      const item = items.find((i) => i.href === href);
      if (!item) return;
      // Un contador no tumba el marco: si la consulta falla (migración sin aplicar), sin número.
      item.count = await count(ctx.institution.id).catch((err: unknown) => {
        logger.warn({ event, error: String(err) });
        return 0;
      });
    })
  );

  // El layout raíz ya puso la clase en `<html>`; esto es solo para que el conmutador de la
  // barra lateral arranque marcando la opción correcta en vez de adivinarla al hidratar.
  const theme = toTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <SideNav
      theme={theme}
      institutionName={ctx.institution.name}
      items={items}
      spaces={buildSpaces(ctx.capabilities)}
      personName={ctx.person ? `${ctx.person.givenName} ${ctx.person.familyName}` : null}
      unreadNotifications={unread}
    >
      {children}
    </SideNav>
  );
}
