/**
 * El tema de Fluxus para la web (plan/14-fluxus-web.md, fase 2): `app/fluxus/alba.css` sale de
 * `apps/mobile/theme/alba.tokens.json`, que a su vez sale de packages/design-tokens
 * (`theme:native`). Modo por atributo (`data-fx-mode`): no depende de `light-dark()`.
 *
 *   pnpm --filter @colombia-estudia/web theme:fluxus [--check]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { themeToCss, validateTheme } from '@fluxus-ui/ui/theme';

const require = createRequire(import.meta.url);
const base = require('@fluxus-ui/ui/tokens/base.tokens.json');
const alba = JSON.parse(
  readFileSync(new URL('../../mobile/theme/alba.tokens.json', import.meta.url), 'utf8')
);
const FILE = fileURLToPath(new URL('../app/fluxus/alba.css', import.meta.url));

const report = validateTheme(base, alba);
if (!report.ok) {
  console.error(report.errors);
  process.exit(1);
}

const css =
  '/* Generado por apps/web/scripts/fluxus-theme.mjs desde apps/mobile/theme/alba.tokens.json: no se edita a mano. */\n' +
  themeToCss(base, alba, { modes: 'attribute' });

if (process.argv.includes('--check')) {
  if (readFileSync(FILE, 'utf8') !== css) {
    console.error(
      'app/fluxus/alba.css no coincide: pnpm --filter @colombia-estudia/web theme:fluxus'
    );
    process.exit(1);
  }
  console.log('app/fluxus/alba.css coincide con alba.tokens.json');
} else {
  writeFileSync(FILE, css);
  console.log(`escrito ${FILE}`);
}
