// Los guiones: <raiz>/<componente>/<tema>.json (`temas` o `youtube/guiones`). `filtro` (claves de tema) limita la lista.
import { readdirSync, readFileSync } from 'node:fs';

export function temas(filtro = [], raiz = 'temas') {
  const out = [];
  for (const comp of readdirSync(raiz, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    for (const file of readdirSync(`${raiz}/${comp.name}`).filter((f) => f.endsWith('.json'))) {
      const guion = JSON.parse(readFileSync(`${raiz}/${comp.name}/${file}`, 'utf8'));
      if (!filtro.length || filtro.includes(guion.tema)) out.push(guion);
    }
  }
  return out;
}
