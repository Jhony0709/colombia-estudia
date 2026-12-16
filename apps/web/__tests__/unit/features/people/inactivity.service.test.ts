/** @jest-environment node */
/** Seguimiento de inactivos (14/12). SSOT: features/people/server/inactivity.service.ts. */

const db = {
  enrollment: { findMany: jest.fn(), findFirst: jest.fn() },
  learningEvent: { groupBy: jest.fn() },
  auditLog: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn() },
  conversation: {
    findFirst: jest.fn(),
    create: jest.fn(),
    updateMany: jest.fn(),
    update: jest.fn(),
  },
  conversationMessage: { create: jest.fn() },
};
const mockSend = jest.fn();
const mockTemplate = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/db/tenant', () => ({ createTenantClient: jest.fn(() => db) }));
jest.mock('@/lib/mail', () => ({
  isMailConfigured: () => true,
  getMailer: () => ({ send: mockSend }),
}));
jest.mock('@/lib/whatsapp/cloud-api', () => ({
  sendTemplate: (...args: unknown[]) => mockTemplate(...args),
}));

import {
  contactInactiveStudent,
  listInactiveStudents,
} from '@/features/people/server/inactivity.service';

const NOW = new Date('2026-12-14T15:00:00.000Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 24 * 60 * 60_000);
const student = (id: string, phone: string | null = '3001234567') => ({
  id: `p-${id}`,
  code: `EST-${id}`,
  givenName: 'Ana',
  familyName: id,
  email: `${id}@x.co`,
  phone,
});
const row = (id: string, enrolledDaysAgo: number, phone?: string | null) => ({
  id,
  enrolledAt: daysAgo(enrolledDaysAgo),
  isMinorAtEnrollment: false,
  student: student(id, phone),
  cohort: { code: 'B-01', program: { name: 'Bachillerato' } },
});
const course = (id: string, person: string, enrolledDaysAgo: number) => ({
  ...row(person, enrolledDaysAgo),
  id,
  cohort: { code: `C-${id}`, program: { name: `Curso ${id}` } },
});

beforeEach(() => {
  jest.clearAllMocks();
  process.env.WHATSAPP_TEMPLATE_FOLLOW_UP = 'retomar';
  db.auditLog.findMany.mockResolvedValue([]);
  db.auditLog.findFirst.mockResolvedValue(null);
});

describe('listInactiveStudents', () => {
  it('deja solo a quien pasa de 3 días, con o sin actividad, los más recientes primero', async () => {
    db.enrollment.findMany.mockResolvedValue([
      row('a', 30),
      row('b', 30),
      row('c', 5, null),
      row('d', 1),
    ]);
    db.learningEvent.groupBy.mockResolvedValue([
      { enrollmentId: 'a', _max: { occurredAt: daysAgo(10) } },
      { enrollmentId: 'b', _max: { occurredAt: daysAgo(2) } },
    ]);
    db.auditLog.findMany.mockResolvedValue([
      { entityId: 'a', after: { channel: 'whatsapp' }, occurredAt: daysAgo(1) },
      { entityId: 'a', after: { channel: 'email' }, occurredAt: daysAgo(4) },
    ]);

    const { rows, total } = await listInactiveStudents({ institutionId: 'inst-1', now: NOW });
    expect(total).toBe(2);
    expect(rows.map((r) => [r.enrollmentId, r.days])).toEqual([
      ['c', 5],
      ['a', 10],
    ]);
    expect(rows[0]).toMatchObject({ lastActivityAt: null, hasWhatsapp: false, lastContact: null });
    expect(rows[1]!.lastContact).toEqual({ channel: 'whatsapp', at: daysAgo(1).toISOString() });
  });

  it('una tarjeta por persona: cuenta su actividad más reciente y lista sus programas', async () => {
    db.enrollment.findMany.mockResolvedValue([
      row('a', 30),
      course('a2', 'a', 30),
      row('b', 30),
      course('b2', 'b', 30),
    ]);
    db.learningEvent.groupBy.mockResolvedValue([
      { enrollmentId: 'a', _max: { occurredAt: daysAgo(12) } },
      { enrollmentId: 'a2', _max: { occurredAt: daysAgo(4) } },
      { enrollmentId: 'b2', _max: { occurredAt: daysAgo(1) } },
    ]);
    db.auditLog.findMany.mockResolvedValue([
      { entityId: 'a', after: { channel: 'email' }, occurredAt: daysAgo(2) },
    ]);

    const { rows, total } = await listInactiveStudents({ institutionId: 'inst-1', now: NOW });
    expect(total).toBe(1);
    expect(rows[0]).toMatchObject({
      enrollmentId: 'a2',
      personId: 'p-a',
      days: 4,
      programName: 'Curso a2',
      lastActivityAt: daysAgo(4).toISOString(),
      lastContact: { channel: 'email', at: daysAgo(2).toISOString() },
      programs: [
        { programName: 'Bachillerato', cohortCode: 'B-01' },
        { programName: 'Curso a2', cohortCode: 'C-a2' },
      ],
    });
  });
});

describe('contactInactiveStudent', () => {
  const BASE = { institutionId: 'inst-1', actorId: 'staff-1', enrollmentId: 'a', now: NOW };
  beforeEach(() => {
    db.enrollment.findMany.mockResolvedValue([{ id: 'a' }]);
    db.enrollment.findFirst.mockResolvedValue({
      id: 'a',
      student: student('a'),
      cohort: { program: { name: 'Bachillerato' } },
      institution: {
        name: 'ALBA',
        emailFromName: null,
        supportEmail: 'hola@alba.co',
        primaryDomain: null,
        whatsappPhoneNumberId: 'pn-1',
      },
    });
  });

  it('por correo: envía y lo audita', async () => {
    await expect(contactInactiveStudent({ ...BASE, channel: 'email' })).resolves.toEqual({
      sent: true,
    });
    expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ to: 'a@x.co' }));
    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entity: 'enrollment',
        action: 'inactivity_contacted',
        after: { channel: 'email' },
      }),
    });
  });

  it('una vez por día y por medio, contando todas sus matrículas', async () => {
    db.enrollment.findMany.mockResolvedValue([{ id: 'a' }, { id: 'a2' }]);
    db.auditLog.findFirst.mockResolvedValue({ id: 1n });
    await expect(contactInactiveStudent({ ...BASE, channel: 'email' })).rejects.toThrow(
      'Ya se le escribió hoy por este medio'
    );
    expect(db.enrollment.findMany).toHaveBeenCalledWith({
      where: { studentId: 'p-a' },
      select: { id: true },
    });
    expect(db.auditLog.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({ entityId: { in: ['a', 'a2'] } }),
      select: { id: true },
    });
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('por WhatsApp: plantilla con su nombre y el chat nuevo queda con quien escribió', async () => {
    mockTemplate.mockResolvedValue({ sent: true, id: 'wamid-1' });
    db.conversation.findFirst.mockResolvedValue(null);
    db.conversation.create.mockResolvedValue({ id: 'conv-1' });

    await contactInactiveStudent({ ...BASE, channel: 'whatsapp' });
    expect(mockTemplate).toHaveBeenCalledWith('573001234567', 'retomar', ['Ana'], {
      phoneNumberId: 'pn-1',
    });
    expect(db.conversation.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        contact: '573001234567',
        personId: 'p-a',
        status: 'OPEN',
        assignedToId: 'staff-1',
      }),
      select: { id: true },
    });
    expect(db.conversationMessage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ conversationId: 'conv-1', authorId: 'staff-1' }),
    });
  });

  it('sin plantilla no intenta', async () => {
    delete process.env.WHATSAPP_TEMPLATE_FOLLOW_UP;
    await expect(contactInactiveStudent({ ...BASE, channel: 'whatsapp' })).rejects.toThrow(
      'No hay plantilla'
    );
    expect(mockTemplate).not.toHaveBeenCalled();
  });
});
