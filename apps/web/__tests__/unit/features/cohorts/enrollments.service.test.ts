/** @jest-environment node */
/**
 * Tests for the enrolment cycle.
 * SSOT: plan/06-cohortes-y-personas.md:72-77, endpoints.md:65-66, docs/estado.md §13b
 */

const db = {
  person: { findFirst: jest.fn() },
  guardianship: { findFirst: jest.fn() },
  cohort: { findFirst: jest.fn() },
  enrollment: { create: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
  membership: { findFirst: jest.fn(), create: jest.fn() },
  enrollmentModule: { create: jest.fn() },
  installment: { updateMany: jest.fn(), findFirst: jest.fn() },
  // La política de cartera (19/9): apagada en estos tests, así que `enrollPerson` no avisa.
  restrictionPolicy: { findFirst: jest.fn().mockResolvedValue(null) },
  auditLog: { create: jest.fn() },
};

jest.mock('server-only', () => ({}));
// 6/10: matricular cierra la solicitud de la persona, si la había.
const mockCloseRequests = jest.fn();
jest.mock('@/features/requests/server/requests.service', () => ({
  closeRequests: (...args: unknown[]) => mockCloseRequests(...args),
}));
const mockNotify = jest.fn();
jest.mock('@/features/notifications/server/notifications.service', () => ({
  notify: (...args: unknown[]) => mockNotify(...args),
}));
jest.mock('@/lib/db/errors', () => ({
  isUniqueViolation: (err: unknown) => (err as { unique?: boolean })?.unique === true,
}));
jest.mock('@/lib/db/tenant', () => ({
  createTenantClient: jest.fn(() => ({
    ...db,
    $transaction: (fn: (t: typeof db) => unknown) => fn(db),
  })),
}));

import {
  resolveAccessUntil,
  bogotaToday,
  enrollPerson,
  previewEnrollment,
  withdrawEnrollment,
  extendEnrollment,
} from '@/features/cohorts/server/enrollments.service';

const BASE = { institutionId: 'inst-1', actorId: 'actor-1' };
const NOW = new Date('2026-09-17T12:00:00.000Z');
const MINOR_BIRTH = new Date('2012-05-01T00:00:00.000Z');
const ADULT_BIRTH = new Date('1990-05-01T00:00:00.000Z');

beforeEach(() => jest.clearAllMocks());

describe('resolveAccessUntil', () => {
  it('uses the cohort date when the cohort fixes one for everybody', () => {
    const cohortDate = new Date('2026-12-31');
    expect(
      resolveAccessUntil({
        cohortAccessUntil: cohortDate,
        defaultAccessDays: 300,
        enrolledAt: NOW,
      })
    ).toBe(cohortDate);
  });

  it('otherwise counts the programme days from the day of enrolment', () => {
    const until = resolveAccessUntil({
      cohortAccessUntil: null,
      defaultAccessDays: 30,
      enrolledAt: new Date('2026-09-17T12:00:00.000Z'),
    });
    expect(until.toISOString().slice(0, 10)).toBe('2026-10-17');
  });
});

describe('bogotaToday', () => {
  it('is still the previous day at 02:00 UTC, because Bogotá is UTC-5', () => {
    expect(bogotaToday(new Date('2026-09-18T02:00:00.000Z')).toISOString().slice(0, 10)).toBe(
      '2026-09-17'
    );
  });
});

describe('enrollPerson', () => {
  const cohort = {
    id: 'cohort-1',
    status: 'OPEN',
    accessUntil: null,
    programId: 'prog-1',
    program: {
      name: 'Bachillerato por ciclos',
      defaultAccessDays: 300,
      modules: [
        { position: 1, grade: null },
        { position: 2, grade: null },
        { position: 3, grade: null },
      ],
    },
  };

  it('refuses a person with no birth date', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: null });

    await expect(
      enrollPerson({ ...BASE, cohortId: 'cohort-1', personHandle: '123', now: NOW })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(db.enrollment.create).not.toHaveBeenCalled();
  });

  it('refuses a minor with no guardian registered', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: MINOR_BIRTH });
    db.guardianship.findFirst.mockResolvedValue(null);
    // El programa de la cohorte es de pago (`pricing` por defecto): sin acudiente no entra.
    db.cohort.findFirst.mockResolvedValue(cohort);

    await expect(
      enrollPerson({ ...BASE, cohortId: 'cohort-1', personHandle: '123', now: NOW })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(db.enrollment.create).not.toHaveBeenCalled();
  });

  it('lets a minor with no guardian into a free program (25/9)', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: MINOR_BIRTH });
    db.guardianship.findFirst.mockResolvedValue(null);
    db.cohort.findFirst.mockResolvedValue({
      ...cohort,
      program: { ...cohort.program, pricing: 'FREE' },
    });
    db.enrollment.create.mockResolvedValue({ id: 'enr-1' });
    db.membership.findFirst.mockResolvedValue({ id: 'm1' });

    const result = await enrollPerson({
      ...BASE,
      cohortId: 'cohort-1',
      personHandle: '123',
      now: NOW,
    });

    expect(result).toEqual({ enrollmentId: 'enr-1', warning: null });
    expect(db.enrollment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ isMinorAtEnrollment: true, studentId: 'p1' }),
      select: { id: true },
    });
  });

  it('closes the open request of that person for that program and tells them (6/10)', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: MINOR_BIRTH });
    db.guardianship.findFirst.mockResolvedValue({ id: 'g1' });
    db.cohort.findFirst.mockResolvedValue(cohort);
    db.enrollment.create.mockResolvedValue({ id: 'enr-1' });
    db.membership.findFirst.mockResolvedValue({ id: 'm1' });
    mockCloseRequests.mockResolvedValueOnce(1);

    const result = await enrollPerson({
      ...BASE,
      cohortId: 'cohort-1',
      personHandle: '123',
      now: NOW,
    });

    expect(result).toEqual({ enrollmentId: 'enr-1', warning: null });
    expect(mockCloseRequests).toHaveBeenCalledWith(
      expect.anything(),
      { kind: 'ENROLL', personId: 'p1', programId: 'prog-1' },
      { actorId: 'actor-1', now: NOW }
    );
    expect(mockNotify).toHaveBeenCalledWith(
      'inst-1',
      expect.objectContaining({ personId: 'p1', type: 'enrollment_created', href: '/aprender' })
    );
  });

  it('without a request, the student is not told twice (the invitation already does)', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: MINOR_BIRTH });
    db.guardianship.findFirst.mockResolvedValue({ id: 'g1' });
    db.cohort.findFirst.mockResolvedValue(cohort);
    db.enrollment.create.mockResolvedValue({ id: 'enr-1' });
    db.membership.findFirst.mockResolvedValue({ id: 'm1' });
    mockCloseRequests.mockResolvedValueOnce(0);

    await enrollPerson({ ...BASE, cohortId: 'cohort-1', personHandle: '123', now: NOW });

    expect(mockNotify).not.toHaveBeenCalled();
  });

  it('enrols a minor who has a guardian, flagging isMinorAtEnrollment', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: MINOR_BIRTH });
    db.guardianship.findFirst.mockResolvedValue({ id: 'g1' });
    db.cohort.findFirst.mockResolvedValue(cohort);
    db.enrollment.create.mockResolvedValue({ id: 'enr-1' });
    db.membership.findFirst.mockResolvedValue({ id: 'm1' });

    const result = await enrollPerson({
      ...BASE,
      cohortId: 'cohort-1',
      personHandle: '123',
      now: NOW,
    });

    expect(result).toEqual({ enrollmentId: 'enr-1', warning: null });
    expect(db.enrollment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ isMinorAtEnrollment: true, studentId: 'p1' }),
      select: { id: true },
    });
  });

  it('grants the STUDENT role when the person does not have it', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: ADULT_BIRTH });
    db.cohort.findFirst.mockResolvedValue(cohort);
    db.enrollment.create.mockResolvedValue({ id: 'enr-1' });
    db.membership.findFirst.mockResolvedValue(null);

    await enrollPerson({ ...BASE, cohortId: 'cohort-1', personHandle: '123', now: NOW });

    expect(db.membership.create).toHaveBeenCalledWith({
      data: { institutionId: 'inst-1', personId: 'p1', role: 'STUDENT' },
    });
    expect(db.auditLog.create.mock.calls.map((c) => c[0].data.action)).toEqual([
      'granted',
      'created',
    ]);
  });

  it('refuses a cohort that no longer takes enrolments', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: ADULT_BIRTH });
    db.cohort.findFirst.mockResolvedValue({ ...cohort, status: 'CLOSED' });

    await expect(
      enrollPerson({ ...BASE, cohortId: 'cohort-1', personHandle: '123', now: NOW })
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  // Grado de entrada (20/9): se guarda tal cual y queda en la auditoría.
  it('stores the entry module and audits it', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: ADULT_BIRTH });
    db.cohort.findFirst.mockResolvedValue(cohort);
    db.enrollment.create.mockResolvedValue({ id: 'enr-1' });
    db.membership.findFirst.mockResolvedValue({ id: 'm1' });

    await enrollPerson({
      ...BASE,
      cohortId: 'cohort-1',
      personHandle: '123',
      startsAtModule: 3,
      now: NOW,
    });

    expect(db.enrollment.create.mock.calls[0][0].data.startsAtModule).toBe(3);
    expect(db.auditLog.create.mock.calls[0][0].data.after.startsAtModule).toBe(3);
  });

  describe('componentes abiertos al matricular (4/11)', () => {
    const linear = {
      ...cohort,
      progression: 'LINEAR',
      program: {
        ...cohort.program,
        modules: [
          { id: 'mod-1', position: 1, grade: null },
          { id: 'mod-2', position: 2, grade: null },
          { id: 'mod-3', position: 3, grade: null },
        ],
      },
    };
    const enrol = (over: Partial<Parameters<typeof enrollPerson>[0]>) =>
      enrollPerson({ ...BASE, cohortId: 'cohort-1', personHandle: '123', now: NOW, ...over });

    beforeEach(() => {
      db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: ADULT_BIRTH });
      db.enrollment.create.mockResolvedValue({ id: 'enr-1' });
      db.membership.findFirst.mockResolvedValue({ id: 'm1' });
      db.enrollmentModule.create.mockResolvedValue({ id: 'em-1' });
    });

    it('opens the later components the staff chose, audited, besides the entry one', async () => {
      db.cohort.findFirst.mockResolvedValue(linear);

      await enrol({ startsAtModule: 1, unlockModuleIds: ['mod-2', 'mod-3', 'mod-2'] });

      expect(db.enrollmentModule.create).toHaveBeenCalledTimes(2);
      expect(db.enrollmentModule.create.mock.calls[0][0].data).toMatchObject({
        enrollmentId: 'enr-1',
        moduleId: 'mod-2',
        unlockedById: 'actor-1',
      });
      const unlocks = db.auditLog.create.mock.calls.filter(
        (c) => c[0].data.entity === 'enrollment_module'
      );
      expect(unlocks).toHaveLength(2);
      expect(unlocks[0][0].data.after.reason).toBe('enrollment');
    });

    it('opens only the entry component when nothing else is chosen', async () => {
      db.cohort.findFirst.mockResolvedValue(linear);

      await enrol({ startsAtModule: 2 });

      expect(db.enrollmentModule.create).not.toHaveBeenCalled();
    });

    it('refuses the entry component or an earlier one, and any in a FREE cohort', async () => {
      db.cohort.findFirst.mockResolvedValue(linear);
      await expect(enrol({ startsAtModule: 2, unlockModuleIds: ['mod-1'] })).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
      await expect(enrol({ startsAtModule: 2, unlockModuleIds: ['mod-2'] })).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });

      db.cohort.findFirst.mockResolvedValue({ ...linear, progression: 'FREE' });
      await expect(enrol({ unlockModuleIds: ['mod-2'] })).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
      expect(db.enrollment.create).not.toHaveBeenCalled();
    });
  });

  it('defaults the entry module to null (whole program)', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: ADULT_BIRTH });
    db.cohort.findFirst.mockResolvedValue(cohort);
    db.enrollment.create.mockResolvedValue({ id: 'enr-1' });
    db.membership.findFirst.mockResolvedValue({ id: 'm1' });

    await enrollPerson({ ...BASE, cohortId: 'cohort-1', personHandle: '123', now: NOW });

    expect(db.enrollment.create.mock.calls[0][0].data.startsAtModule).toBeNull();
  });

  it('refuses an entry module the program does not have', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: ADULT_BIRTH });
    db.cohort.findFirst.mockResolvedValue(cohort);

    await expect(
      enrollPerson({
        ...BASE,
        cohortId: 'cohort-1',
        personHandle: '123',
        startsAtModule: 9,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(db.enrollment.create).not.toHaveBeenCalled();
  });

  it('translates the entry grade into the first module of that grade (25/9)', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: ADULT_BIRTH });
    db.cohort.findFirst.mockResolvedValue({
      ...cohort,
      program: {
        ...cohort.program,
        modules: [
          { position: 1, grade: 6 },
          { position: 2, grade: 6 },
          { position: 3, grade: 7 },
          { position: 4, grade: 7 },
        ],
      },
    });
    db.enrollment.create.mockResolvedValue({ id: 'enr-1' });
    db.membership.findFirst.mockResolvedValue({ id: 'm1' });

    await enrollPerson({
      ...BASE,
      cohortId: 'cohort-1',
      personHandle: '123',
      entryGrade: 7,
      now: NOW,
    });

    expect(db.enrollment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ startsAtModule: 3, entryGrade: 7 }),
      select: { id: true },
    });
  });

  it('refuses a raw entry position when the program has grades (25/9)', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: ADULT_BIRTH });
    db.cohort.findFirst.mockResolvedValue({
      ...cohort,
      program: {
        ...cohort.program,
        modules: [
          { position: 1, grade: 6 },
          { position: 2, grade: 7 },
        ],
      },
    });

    await expect(
      enrollPerson({
        ...BASE,
        cohortId: 'cohort-1',
        personHandle: '123',
        startsAtModule: 2,
        now: NOW,
      })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(db.enrollment.create).not.toHaveBeenCalled();
  });

  it('refuses an entry grade the program does not have', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: ADULT_BIRTH });
    db.cohort.findFirst.mockResolvedValue({
      ...cohort,
      program: { ...cohort.program, modules: [{ position: 1, grade: 6 }] },
    });

    await expect(
      enrollPerson({ ...BASE, cohortId: 'cohort-1', personHandle: '123', entryGrade: 9, now: NOW })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(db.enrollment.create).not.toHaveBeenCalled();
  });

  it('turns the duplicate enrolment into a readable 409', async () => {
    db.person.findFirst.mockResolvedValue({ id: 'p1', birthDate: ADULT_BIRTH });
    db.cohort.findFirst.mockResolvedValue(cohort);
    db.enrollment.create.mockRejectedValue({ unique: true });

    await expect(
      enrollPerson({ ...BASE, cohortId: 'cohort-1', personHandle: '123', now: NOW })
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });
});

describe('previewEnrollment', () => {
  const cohort = {
    accessUntil: null,
    program: { defaultAccessDays: 30, kind: 'OTRO', modules: [{ position: 1, grade: null }] },
  };
  const bachillerato = {
    accessUntil: null,
    program: {
      defaultAccessDays: 30,
      kind: 'BACHILLERATO',
      modules: Array.from({ length: 10 }, (_, i) => ({ position: i + 1, grade: null })),
    },
  };
  const adult = (lastApprovedGrade: number | null) => ({
    id: 'p-1',
    code: 'PER-0001',
    givenName: 'Ana',
    familyName: 'Pérez',
    birthDate: new Date('1990-01-01T00:00:00.000Z'),
    lastApprovedGrade,
    guardians: [],
    enrollments: [],
  });

  it('en bachillerato sugiere la entrada por su último grado aprobado (17/12)', async () => {
    db.person.findFirst.mockResolvedValue(adult(9));
    db.cohort.findFirst.mockResolvedValue(bachillerato);
    const args = { institutionId: 'inst-1', cohortId: 'c-1', personHandle: 'a@x.co', now: NOW };
    await expect(previewEnrollment(args)).resolves.toMatchObject({
      suggestedEntry: { lastApprovedGrade: 9, startGrade: 10, components: 6, fromComponent: 5 },
    });

    db.person.findFirst.mockResolvedValue(adult(null));
    await expect(previewEnrollment(args)).resolves.toMatchObject({ suggestedEntry: null });

    // Otro programa no sigue esta regla.
    db.person.findFirst.mockResolvedValue(adult(9));
    db.cohort.findFirst.mockResolvedValue(cohort);
    await expect(previewEnrollment(args)).resolves.toMatchObject({ suggestedEntry: null });
  });

  it('says who it found and what blocks the enrolment, without writing', async () => {
    db.person.findFirst.mockResolvedValue({
      id: 'p-1',
      code: 'PER-0001',
      givenName: 'Ana',
      familyName: 'Pérez',
      birthDate: MINOR_BIRTH,
      guardians: [],
      enrollments: [
        {
          cohortId: 'cohort-1',
          status: 'WITHDRAWN',
          cohort: { code: 'C-1', program: { name: 'P' } },
        },
        {
          cohortId: 'cohort-2',
          status: 'ACTIVE',
          cohort: { code: 'C-2', program: { name: 'Otro' } },
        },
      ],
    });
    db.cohort.findFirst.mockResolvedValue(cohort);

    const preview = await previewEnrollment({
      institutionId: 'inst-1',
      cohortId: 'cohort-1',
      personHandle: 'ana@example.com',
      now: NOW,
    });

    expect(preview.person).toEqual({
      id: 'p-1',
      code: 'PER-0001',
      name: 'Ana Pérez',
      hasBirthDate: true,
      isMinor: true,
      guardianName: null,
    });
    expect(preview.blockers).toEqual(['MINOR_WITHOUT_GUARDIAN', 'ALREADY_ENROLLED']);
    expect(preview.activeElsewhere).toEqual([{ cohortCode: 'C-2', programName: 'Otro' }]);
    expect(preview.accessUntil).toBe('2026-10-17');
    expect(db.enrollment.create).not.toHaveBeenCalled();
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

  it('reports an unknown handle as NOT_FOUND instead of throwing', async () => {
    db.person.findFirst.mockResolvedValue(null);
    const preview = await previewEnrollment({
      institutionId: 'inst-1',
      cohortId: 'cohort-1',
      personHandle: 'nadie@example.com',
      now: NOW,
    });
    expect(preview.person).toBeNull();
    expect(preview.blockers).toEqual(['NOT_FOUND']);
  });

  it('has no blockers for an adult who is not enrolled yet', async () => {
    db.person.findFirst.mockResolvedValue({
      id: 'p-2',
      givenName: 'Luis',
      familyName: 'Gómez',
      birthDate: ADULT_BIRTH,
      guardians: [],
      enrollments: [],
    });
    db.cohort.findFirst.mockResolvedValue(cohort);
    const preview = await previewEnrollment({
      institutionId: 'inst-1',
      cohortId: 'cohort-1',
      personHandle: '123',
      now: NOW,
    });
    expect(preview.blockers).toEqual([]);
    expect(preview.person?.isMinor).toBe(false);
  });
});

describe('withdrawEnrollment', () => {
  it('voids only the OPEN instalments that have not fallen due', async () => {
    db.enrollment.findFirst.mockResolvedValue({
      id: 'enr-1',
      status: 'ACTIVE',
      paymentPlan: { id: 'plan-1' },
    });
    db.installment.updateMany.mockResolvedValue({ count: 3 });

    const result = await withdrawEnrollment({
      ...BASE,
      enrollmentId: 'enr-1',
      reason: 'se retiró',
      now: NOW,
    });

    expect(result).toEqual({ id: 'enr-1', voidedInstallments: 3 });
    expect(db.installment.updateMany).toHaveBeenCalledWith({
      where: {
        paymentPlanId: 'plan-1',
        // PARTIALLY_PAID queda fuera a propósito: tiene dinero aplicado.
        status: 'OPEN',
        dueOn: { gt: new Date('2026-09-17') },
      },
      data: { status: 'VOID' },
    });
  });

  it('works for an enrolment with no payment plan', async () => {
    db.enrollment.findFirst.mockResolvedValue({
      id: 'enr-1',
      status: 'ACTIVE',
      paymentPlan: null,
    });

    const result = await withdrawEnrollment({
      ...BASE,
      enrollmentId: 'enr-1',
      reason: 'x',
      now: NOW,
    });

    expect(result.voidedInstallments).toBe(0);
    expect(db.installment.updateMany).not.toHaveBeenCalled();
  });

  it('refuses to withdraw twice', async () => {
    db.enrollment.findFirst.mockResolvedValue({
      id: 'enr-1',
      status: 'WITHDRAWN',
      paymentPlan: null,
    });

    await expect(
      withdrawEnrollment({ ...BASE, enrollmentId: 'enr-1', reason: 'x', now: NOW })
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });
});

describe('extendEnrollment', () => {
  it('refuses a date that is not later than the current one', async () => {
    db.enrollment.findFirst.mockResolvedValue({
      id: 'enr-1',
      status: 'ACTIVE',
      accessUntil: new Date('2026-12-31'),
    });

    await expect(
      extendEnrollment({ ...BASE, enrollmentId: 'enr-1', accessUntil: new Date('2026-06-01') })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(db.enrollment.update).not.toHaveBeenCalled();
  });

  it('refuses to extend a withdrawn enrolment', async () => {
    db.enrollment.findFirst.mockResolvedValue({
      id: 'enr-1',
      status: 'WITHDRAWN',
      accessUntil: new Date('2026-01-01'),
    });

    await expect(
      extendEnrollment({ ...BASE, enrollmentId: 'enr-1', accessUntil: new Date('2027-01-01') })
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('extends and audits the two dates', async () => {
    db.enrollment.findFirst.mockResolvedValue({
      id: 'enr-1',
      status: 'ACTIVE',
      accessUntil: new Date('2026-12-31'),
    });

    const result = await extendEnrollment({
      ...BASE,
      enrollmentId: 'enr-1',
      accessUntil: new Date('2027-03-31'),
    });

    expect(result).toEqual({ id: 'enr-1', accessUntil: '2027-03-31' });
    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'extended',
        before: { accessUntil: '2026-12-31' },
        after: { accessUntil: '2027-03-31' },
      }),
    });
  });
});
