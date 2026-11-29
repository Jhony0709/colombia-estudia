import { canGrade, canMessage } from '../src/roles';

const as = (...roles: string[]) => ({
  person: { id: 'p-1', givenName: 'Ana', familyName: 'Ríos' },
  roles,
});

describe('roles', () => {
  it('gives the chat to advisors and the submissions to who grades (29/11)', () => {
    expect([canMessage(as('ADMIN')), canGrade(as('ADMIN'))]).toEqual([true, true]);
    expect([canMessage(as('OPERATIONS')), canGrade(as('OPERATIONS'))]).toEqual([true, false]);
    expect([canMessage(as('INSTRUCTOR')), canGrade(as('INSTRUCTOR'))]).toEqual([false, true]);
    expect([canMessage(as('STUDENT')), canGrade(as('STUDENT'))]).toEqual([false, false]);
  });
});
