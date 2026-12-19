/** @jest-environment node */
/**
 * La mesa de trabajo de un chat (6/12): la cola marca el chat abierto, la ficha dice si el número
 * está enlazado y, sin nada que mostrar, no ocupa sitio encima del hilo.
 * SSOT: app/(staff)/mensajes/{conversation-view,inbox-rail,status}.tsx.
 */

import { renderToStaticMarkup } from 'react-dom/server';
import type {
  ConversationDetail,
  ConversationRow,
} from '@/features/messaging/server/conversations.service';

type Messages = Record<string, unknown>;
const read = (root: Messages, path: string) =>
  path.split('.').reduce<unknown>((node, part) => (node as Messages)?.[part], root);

jest.mock('next-intl/server', () => ({
  getTranslations: async (namespace: string) => {
    const root = read(jest.requireActual('@/messages/es-CO.json'), namespace) as Messages;
    return (key: string, values: Record<string, unknown> = {}) =>
      String(read(root, key)).replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]));
  },
  getFormatter: async () => ({
    dateTime: () => 'FECHA',
    number: (n: number) => `$${n}`,
    relativeTime: (date: Date, { now }: { now: Date }) =>
      `hace ${Math.round((now.getTime() - date.getTime()) / 60_000)} min`,
  }),
}));
jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
jest.mock('@/app/(staff)/mensajes/auto-refresh', () => ({ AutoRefresh: () => null }));
// Es asíncrona y `renderToStaticMarkup` no la espera: aquí va su marca y se prueba aparte.
jest.mock('@/app/(staff)/mensajes/inbox-rail', () => ({
  ...jest.requireActual('@/app/(staff)/mensajes/inbox-rail'),
  InboxRail: ({ view, activeId }: { view: string; activeId: string }) => (
    <nav data-view={view} data-active={activeId} />
  ),
}));
jest.mock('@/app/(staff)/mensajes/student-file', () => ({
  StudentFile: ({ href, file }: { href: string | null; file: unknown }) => (
    <div data-file={String(href)} data-loaded={String(file !== null)} />
  ),
}));
jest.mock('@/app/(staff)/mensajes/chat-shortcuts', () => ({
  ChatShortcuts: ({ prev, next }: { prev: string | null; next: string | null }) => (
    <div data-prev={String(prev)} data-next={String(next)} />
  ),
}));
jest.mock('@/app/(staff)/mensajes/scroll-to-latest', () => ({ ScrollToLatest: () => null }));
jest.mock('@/app/(staff)/mensajes/conversation-actions', () => ({
  TakeAction: () => <button>Tomar chat</button>,
  ReplyForm: () => <form aria-label="Tu respuesta" />,
  CloseAction: () => null,
  FollowUpAction: () => null,
  CreatePersonAction: () => null,
  PaymentLinkAction: () => null,
  QuickChargeAction: ({ stages }: { stages: Array<{ name: string }> }) => (
    <p>Cobro de {stages.length}</p>
  ),
  LinkByEmailAction: () => <form aria-label="Enlazar por correo" />,
  ServiceRequestsAction: ({ open }: { open: Array<{ code: string }> }) => (
    <p>Trámites {open.map((r) => r.code).join(',')}</p>
  ),
}));

import { ConversationView } from '@/app/(staff)/mensajes/conversation-view';
import type { InboxRail as InboxRailType } from '@/app/(staff)/mensajes/inbox-rail';
import { queueOf } from '@/app/(staff)/mensajes/status';

const NOW = new Date('2026-12-06T15:00:00.000Z');
const row = (id: string, overrides: Partial<ConversationRow> = {}): ConversationRow => ({
  id,
  contact: '573001112233',
  contactName: `Contacto ${id}`,
  personName: null,
  personCode: null,
  status: 'WAITING',
  unattended: false,
  assignedToName: null,
  assignedToCode: null,
  waitingSince: new Date(NOW.getTime() - 12 * 60_000).toISOString(),
  lastMessageAt: new Date(NOW.getTime() - 2 * 60_000).toISOString(),
  lastMessage: { body: 'Hola', inbound: true },
  ...overrides,
});
const chat = (overrides: Partial<ConversationDetail> = {}): ConversationDetail => ({
  ...row('c-1'),
  personId: null,
  personCode: null,
  intake: null,
  assignedToId: null,
  charge: null,
  quick: null,
  services: null,
  channel: 'WHATSAPP',
  canReply: true,
  canFollowUp: false,
  followedUp: false,
  messages: [],
  ...overrides,
});
const render = async (conversation: ConversationDetail) =>
  renderToStaticMarkup(
    await ConversationView({
      conversation,
      file: conversation.personId
        ? { enrollment: null, more: 0, account: null, route: null }
        : null,
      personHref: conversation.personCode ? `/personas/${conversation.personCode}` : null,
      personId: 'staff-1',
      can: { createPerson: true, charge: true },
      queue: { view: 'waiting', rows: [row('c-0'), row('c-1'), row('c-2')], waiting: 3 },
      quickReplies: [],
      stamps: { conversation: 'a', inbox: 'b' },
      now: NOW,
    })
  );
const { InboxRail } = jest.requireActual('@/app/(staff)/mensajes/inbox-rail') as {
  InboxRail: typeof InboxRailType;
};
const rail = async (props: Partial<Parameters<typeof InboxRailType>[0]> = {}) =>
  renderToStaticMarkup(
    await InboxRail({
      view: 'waiting',
      rows: [row('c-1'), row('c-2')],
      waiting: 2,
      activeId: 'c-1',
      now: NOW,
      ...props,
    })
  );

it('la cola marca el chat abierto y, en «Esperando», dice desde cuándo espera', async () => {
  const html = await rail();
  expect(html).toContain('aria-label="Chats: Esperando"');
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(html).toMatch(/href="\/mensajes\/c-1"[^>]*aria-current="page"/);
  expect(html).toContain('hace 12 min');
  // En su propia sección no hace falta avisar de los que esperan.
  expect(html).not.toContain('esperan tutor');
});

it('desde otra sección avisa de los que esperan y enlaza a toda la sección', async () => {
  const mine = { status: 'OPEN' as const, assignedToId: 'staff-1', waitingSince: null };
  const html = await rail({ view: 'mine', rows: [row('c-1', mine)] });
  expect(html).toContain('href="/mensajes?seccion=mios"');
  expect(html).toContain('esperan tutor');
  expect(html).toContain('hace 2 min');
});

it('sin persona enlazada lo dice; por debajo de `xl` la ficha no se pinta ni hay botón para abrirla', async () => {
  const html = await render(chat());
  expect(html).toContain('<nav data-view="waiting" data-active="c-1">');
  expect(html).toContain('Este número no está enlazado con nadie de la plataforma.');
  expect(html).toMatch(/<aside[^>]*class="hidden xl:block/);
  expect(html).not.toContain('Ver ficha');
});

it('los atajos llevan al chat de antes y al de después en la cola; fuera de ella, al primero', async () => {
  expect(await render(chat())).toContain('data-prev="/mensajes/c-0" data-next="/mensajes/c-2"');
  expect(await render(chat({ id: 'c-2' }))).toContain('data-prev="/mensajes/c-1" data-next="null"');
  expect(await render(chat({ id: 'c-9' }))).toContain('data-prev="null" data-next="/mensajes/c-0"');
});

it('sin la cola al lado, enlaza al siguiente de la cola; el último no tiene siguiente', async () => {
  expect(await render(chat())).toMatch(
    /<a [^>]*href="\/mensajes\/c-2"[^>]*>Siguiente en la cola<\/a>/
  );
  expect(await render(chat({ id: 'c-2' }))).not.toContain('Siguiente en la cola');
});

it('con persona, la ficha es la suya, y el botón del teléfono dice qué hay dentro', async () => {
  const html = await render(
    chat({
      personId: 'p-7',
      personName: 'Laura Gómez',
      personCode: 'PER-0007',
      intake: {
        kind: 'ENROLL',
        complete: true,
        fields: [{ label: 'Ciudad', value: 'Cali' }],
        consentAt: null,
      },
    })
  );
  expect(html).toContain('<div data-file="/personas/PER-0007" data-loaded="true">');
  expect(html).not.toContain('Este número no está enlazado');
  expect(html).toContain('Ver ficha');
  expect(html).toContain('Laura Gómez · Datos de inscripción');
});

it('sin cuota pendiente, quien tomó el chat y cobra ve el cobro rápido; quien no cobra, no', async () => {
  const mine = chat({
    status: 'OPEN',
    assignedToId: 'staff-1',
    personId: 'p-7',
    personName: 'Laura Gómez',
    personCode: 'PER-0007',
    quick: { stages: [{ name: 'Uno', amount: 95_000 }], hasEmail: true },
  });
  const html = await render(mine);
  expect(html).toContain('Cobro rápido');
  expect(html).toContain('Cobro de 1');
  expect(html).toContain('Laura Gómez · Cobro rápido');
  // Sin tomarlo, la tarjeta dice que lo tome y no ofrece el cobro.
  const other = await render({ ...mine, assignedToId: 'staff-2' });
  expect(other).toContain('Toma el chat para enviarle el link.');
  expect(other).not.toContain('Cobro de 1');
});

it('fuera de las 24 h, con la plantilla ya enviada lo dice (19/12)', async () => {
  const out = chat({ status: 'OPEN', assignedToId: 'staff-1', canReply: false, canFollowUp: true });
  const sentText = 'Plantilla enviada. Cuando responda, puedes escribirle.';
  expect(await render(out)).not.toContain(sentText);
  expect(await render({ ...out, canFollowUp: false, followedUp: true })).toContain(sentText);
});

it('sin persona enlazada ofrece enlazar por correo; con persona, sus trámites a quien atiende', async () => {
  expect(await render(chat())).toContain('aria-label="Enlazar por correo"');
  const html = await render(
    chat({
      status: 'OPEN',
      assignedToId: 'staff-1',
      personId: 'p-7',
      personName: 'Laura Gómez',
      personCode: 'PER-0007',
      services: {
        open: [
          {
            id: 's1',
            code: 'SOL-0004',
            kind: 'GRADUATION',
            status: 'AWAITING_PAYMENT',
            pending: 350_000,
            payable: true,
          },
        ],
        can: { STUDY_CERTIFICATE: true, GRADUATION: true },
        hasEmail: true,
      },
    })
  );
  expect(html).not.toContain('aria-label="Enlazar por correo"');
  expect(html).toContain('Trámites SOL-0004');
});

it.each([
  ['WAITING', null, 'waiting'],
  ['OPEN', 'staff-1', 'mine'],
  ['OPEN', 'staff-2', 'open'],
  ['BOT', null, 'bot'],
  ['CLOSED', 'staff-1', 'closed'],
] as const)('un chat %s de %s está en la cola «%s»', (status, assignedToId, view) => {
  expect(queueOf({ status, assignedToId }, 'staff-1')).toBe(view);
});
