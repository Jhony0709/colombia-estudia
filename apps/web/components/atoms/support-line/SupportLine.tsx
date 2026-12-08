/**
 * A quién escribir cuando no se puede hacer nada más: la salida de un `EmptyState`
 * (plan/11-ux.md:13-14, «nunca una pantalla en blanco»). Sale del `EmptyState` de ALBA al pasar
 * al de Fluxus (plan/14-fluxus-web.md, 3/12).
 */
export function SupportLine({ email }: { email?: string | null }) {
  if (!email) return null;
  return (
    <p className="type-caption text-text-muted mt-2">
      ¿Algo no cuadra? Escribe a{' '}
      <a href={`mailto:${email}`} className="text-text-link underline">
        {email}
      </a>
      .
    </p>
  );
}
