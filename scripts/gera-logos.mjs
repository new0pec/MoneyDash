// Gera logos/logos.json a partir dos ficheiros da pasta logos/.
// O nome do ficheiro é o nome do comerciante: "Pingo Doce.png" → Pingo Doce.
// logos/       → aplicam-se sozinhos aos comerciantes com esse nome
// logos/outros → só aparecem no seletor (ícones genéricos e versões alternativas)
// "Casa 2.png" é a segunda imagem de "Casa".
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const EXT = /\.(png|jpe?g|webp|gif|svg)$/i;
const nome = f => f.replace(EXT, '').replace(/[_]+/g, ' ').replace(/\s+\(?\d+\)?$/, '').replace(/\s+/g, ' ').trim();
const lista = (pasta, prefixo, outros) => existsSync(pasta)
  ? readdirSync(pasta).filter(f => EXT.test(f) && !f.startsWith('.'))
    .map(f => ({ f: prefixo + f, n: nome(f), ...(outros ? { o: 1 } : {}) }))
    .filter(l => l.n)
  : [];

const logos = [...lista('logos', '', false), ...lista('logos/outros', 'outros/', true)]
  .sort((a, b) => a.n.localeCompare(b.n, 'pt', { sensitivity: 'base' }) || a.f.localeCompare(b.f, 'pt'));
// capas antigas do MoneyStats (Photos/man_….png) → ficheiro com o nome novo
const antigos = existsSync('logos/antigos.json') ? JSON.parse(readFileSync('logos/antigos.json', 'utf8')) : {};

writeFileSync('logos/logos.json', JSON.stringify({ logos, antigos }, null, 1) + '\n');
console.log(logos.length + ' logótipos');
