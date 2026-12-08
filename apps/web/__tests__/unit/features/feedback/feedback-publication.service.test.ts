/** @jest-environment node */
/**
 * Publicar opiniones (6/12): sin autorización ni comentario no se publica, retirar la
 * autorización también la quita del sitio, y cada cambio queda en la auditoría.
 */

jest.mock('server-only', () => ({}));
const tx = { moduleFeedback: { update: jest.fn() }, auditLog: { create: jest.fn() } };
const db = {
  moduleFeedback: { findFirst: jest.fn() },
  $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
};
jest.mock('@/lib/db/tenant', () => ({ createTenantClient: () => db }));

import {
  nextPublication,
  setFeedbackPublication,
} from '@/features/feedback/server/feedback-publication.service';

const now = new Date('2026-12-06T15:00:00Z');
const blank = { publishConsentAt: null, publishConsentById: null, publishedAt: null };

beforeEach(() => jest.clearAllMocks());

it('autorizar exige comentario y guarda quién la registró', () => {
  expect(nextPublication({ ...blank, comment: null }, 'consent', 'staff-1', now)).toMatch(
    /con comentario/
  );
  expect(nextPublication({ ...blank, comment: 'Bien' }, 'consent', 'staff-1', now)).toEqual({
    publishConsentAt: now,
    publishConsentById: 'staff-1',
    publishedAt: null,
  });
});

it('publicar exige la autorización; retirarla también la quita del sitio', () => {
  expect(nextPublication({ ...blank, comment: 'Bien' }, 'publish', 'staff-1', now)).toMatch(
    /autorización/
  );
  const consented = { ...blank, comment: 'Bien', publishConsentAt: now };
  expect(nextPublication(consented, 'publish', 'staff-1', now)).toMatchObject({
    publishedAt: now,
  });
  expect(nextPublication({ ...consented, publishedAt: now }, 'withdraw', 'staff-1', now)).toEqual(
    blank
  );
});

it('guarda el cambio y lo audita; sin cambio no escribe', async () => {
  db.moduleFeedback.findFirst.mockResolvedValue({
    ...blank,
    comment: 'Bien',
    publishConsentAt: now,
  });
  const result = await setFeedbackPublication({
    institutionId: 'inst-1',
    cohortId: 'c1',
    feedbackId: 'f1',
    actorId: 'staff-1',
    action: 'publish',
    now,
  });
  expect(result).toEqual({
    publishConsentAt: now.toISOString(),
    consentByStaff: false,
    publishedAt: now.toISOString(),
  });
  expect(db.moduleFeedback.findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id: 'f1', enrollment: { cohortId: 'c1', isPreview: false } },
    })
  );
  expect(tx.auditLog.create).toHaveBeenCalledWith({
    data: expect.objectContaining({
      entity: 'module_feedback',
      entityId: 'f1',
      action: 'module_feedback.publish',
    }),
  });

  jest.clearAllMocks();
  await setFeedbackPublication({
    institutionId: 'inst-1',
    cohortId: 'c1',
    feedbackId: 'f1',
    actorId: 'staff-1',
    action: 'unpublish',
    now,
  });
  expect(db.$transaction).not.toHaveBeenCalled();
});

it('sin autorización, publicar es CONFLICT; ajena o de vista de estudiante, NOT_FOUND', async () => {
  db.moduleFeedback.findFirst.mockResolvedValueOnce({ ...blank, comment: 'Bien' });
  await expect(
    setFeedbackPublication({
      institutionId: 'inst-1',
      cohortId: 'c1',
      feedbackId: 'f1',
      actorId: 'staff-1',
      action: 'publish',
    })
  ).rejects.toMatchObject({ code: 'CONFLICT' });
  db.moduleFeedback.findFirst.mockResolvedValueOnce(null);
  await expect(
    setFeedbackPublication({
      institutionId: 'inst-1',
      cohortId: 'c1',
      feedbackId: 'f2',
      actorId: 'staff-1',
      action: 'publish',
    })
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
});
