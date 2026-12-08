import { gtmId, gtmLoader } from '@/lib/seo/gtm';

/** GTM en la portada y las guías, no en la plataforma: ahí hay datos de estudiantes. */
export function Gtm({ nonce }: { nonce: string | undefined }) {
  const id = gtmId();
  if (!id) return null;
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: gtmLoader(id) }} />;
}
