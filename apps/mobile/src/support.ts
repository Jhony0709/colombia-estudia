/**
 * El contacto de ayuda (14/12): el `support` de `GET /api/me/profile` y el nombre de quien entró,
 * pedido una vez. Al cerrar sesión se olvida (`session.ts`): el nombre es de esa persona.
 */

import { getProfile } from './account/profileApi';

export type Support = { phone: string | null; email: string | null };
type Contact = { support: Support; name: string };
let cached: Promise<Contact> | null = null;

export function forgetSupport() {
  cached = null;
}

export function loadSupport(): Promise<Contact> {
  cached ??= getProfile()
    .then((p) => ({ support: p.support, name: p.person.givenName }))
    .catch((error: unknown) => {
      cached = null;
      throw error;
    });
  return cached;
}
