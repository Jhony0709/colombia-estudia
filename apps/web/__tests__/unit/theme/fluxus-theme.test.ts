/** @jest-environment jsdom */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { applyTheme } from '@/lib/theme/apply-theme';
import { themeFxMode } from '@/lib/theme/theme';

describe('Fluxus sigue el tema de ALBA (plan/14-fluxus-web.md)', () => {
  it('claro y oscuro van por atributo; el del sistema, sin él', () => {
    expect(themeFxMode('light')).toBe('light');
    expect(themeFxMode('dark')).toBe('dark');
    expect(themeFxMode('system')).toBeUndefined();
  });

  it('applyTheme cambia data-fx-mode junto con la clase', () => {
    const html = document.documentElement;
    applyTheme('dark');
    expect(html.dataset.fxMode).toBe('dark');
    expect(html.classList.contains('dark')).toBe(true);
    applyTheme('system');
    expect(html.dataset.fxMode).toBeUndefined();
    applyTheme('light');
    expect(html.dataset.fxMode).toBe('light');
  });

  it('globals.css carga el tema después de la base y el reset de Tailwind bajo Fluxus', () => {
    const css = readFileSync(path.join(__dirname, '../../../app/globals.css'), 'utf8');
    const imports = [...css.matchAll(/^@import '([^']+)';/gm)].map((m) => m[1]);
    expect(imports.slice(0, 2)).toEqual(['@fluxus-ui/ui/tokens-attr.css', './fluxus/alba.css']);
    // Next pone las hojas del paquete antes que las propias: una capa nueva quedaría encima de Fluxus.
    expect(css).toMatch(/@layer fx\.reset\.alba \{\s*@tailwind base;\s*\}/);
    expect(css).not.toMatch(/@layer (?!fx\.|base\b|components\b|utilities\b)[\w.-]+/);
  });

  it('app/fluxus/alba.css coincide con alba.tokens.json', () => {
    const script = path.join(__dirname, '../../../scripts/fluxus-theme.mjs');
    expect(() =>
      execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' })
    ).not.toThrow();
  });
});
