// Gera os ícones genéricos de comerciantes (logos/genericos/*.svg).
// Cada ícone: fundo com um tom suave + desenho em linha branca. Correr: node scripts/gera-genericos.mjs
import { mkdirSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PASTA = join(RAIZ, 'logos', 'genericos');

// [nome, cor clara, cor escura, desenho (grelha 24×24)]
export const ICONES = [
  ['Supermercado', '#4cd98a', '#14a05a', '<path d="M3 4h2.2l2.3 10.6a1.6 1.6 0 0 0 1.6 1.3h8a1.6 1.6 0 0 0 1.6-1.2L20.5 8H6.1"/><circle cx="9.6" cy="19.8" r="1.3"/><circle cx="16.8" cy="19.8" r="1.3"/>'],
  ['Casa', '#ffb35c', '#ef7a12', '<path d="M3.5 11.2 12 4l8.5 7.2"/><path d="M5.8 9.4V20h12.4V9.4"/><path d="M10 20v-5.2h4V20"/>'],
  ['Transporte', '#5fb0ff', '#1f6fe0', '<path d="M5 16.5h14v-4.2l-1.7-4.4a2 2 0 0 0-1.9-1.3H8.6a2 2 0 0 0-1.9 1.3L5 12.3z"/><path d="M5 12.3h14"/><path d="M7 16.5v2.2M17 16.5v2.2"/><circle cx="8.3" cy="14.4" r=".4"/><circle cx="15.7" cy="14.4" r=".4"/>'],
  ['Combustível', '#ffcf5c', '#e59a0b', '<path d="M5 20V5.2A1.2 1.2 0 0 1 6.2 4h6.6A1.2 1.2 0 0 1 14 5.2V20"/><path d="M3.8 20h11.4"/><path d="M7.5 8h4"/><path d="M14 11h1.8a1.5 1.5 0 0 1 1.5 1.5v3.8a1.4 1.4 0 0 0 2.8 0V8.4L17.6 6"/>'],
  ['Restaurante', '#ff8a7a', '#e2453a', '<path d="M7 3.5V9a2 2 0 0 0 4 0V3.5"/><path d="M9 3.5v17"/><path d="M17 20.5v-17c-2 1.2-3.2 3.7-3.2 7.2H17"/>'],
  ['Café', '#c79a76', '#8a5a3a', '<path d="M4.5 9.5h11v4.2a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M15.5 10.5h1.3a2.4 2.4 0 0 1 0 4.8h-1.5"/><path d="M8.5 3.5c-.9 1 .9 2 0 3"/><path d="M12 3.5c-.9 1 .9 2 0 3"/>'],
  ['Bar', '#c191ff', '#8445e0', '<path d="M5.5 4.5h13L12 12z"/><path d="M12 12v7.5"/><path d="M8.5 19.5h7"/><path d="M8 7.5h8"/>'],
  ['Farmácia', '#4fd6b8', '#109a80', '<path d="M9.6 4.5h4.8v5.1h5.1v4.8h-5.1v5.1H9.6v-5.1H4.5V9.6h5.1z"/>'],
  ['Saúde', '#ff8fae', '#e2456f', '<path d="M12 19.5s-7.5-4.3-7.5-10a4.2 4.2 0 0 1 7.5-2.6 4.2 4.2 0 0 1 7.5 2.6c0 5.7-7.5 10-7.5 10z"/><path d="M7.5 12h2.4l1.3-2.2 2 4 1.3-1.8h2"/>'],
  ['Telemóvel', '#8d94ff', '#4b52e0', '<rect x="7" y="3" width="10" height="18" rx="2.6"/><path d="M10.8 17.8h2.4"/>'],
  ['Internet', '#5ccfff', '#1590d0', '<path d="M4.5 9.8a10.6 10.6 0 0 1 15 0"/><path d="M7.4 12.8a6.4 6.4 0 0 1 9.2 0"/><path d="M10.2 15.7a2.5 2.5 0 0 1 3.6 0"/><circle cx="12" cy="18.6" r=".5"/>'],
  ['Eletricidade', '#ffd84a', '#e8a500', '<path d="M13.2 3.5 5.8 13.2h5.6L10.6 20.5l7.6-9.8h-5.6z"/>'],
  ['Água', '#6cc4ff', '#2b7fe0', '<path d="M12 3.8c3.6 4.3 6 7.4 6 10.4a6 6 0 0 1-12 0c0-3 2.4-6.1 6-10.4z"/><path d="M9 14.6a3 3 0 0 0 2.4 2.7"/>'],
  ['Transferência', '#7fa3c9', '#3f6a96', '<path d="M4.5 8h14"/><path d="M15 4.5 18.5 8 15 11.5"/><path d="M19.5 16h-14"/><path d="M9 12.5 5.5 16 9 19.5"/>'],
  ['Salário', '#5ad98f', '#1a9a52', '<rect x="3" y="6.5" width="18" height="11" rx="2.2"/><circle cx="12" cy="12" r="2.4"/><path d="M6.5 9.5v0M17.5 14.5v0"/>'],
  ['Banco', '#6d8fcf', '#284a8c', '<path d="M3.5 9.2 12 4.5l8.5 4.7z"/><path d="M6.5 11.5v5.5M10.2 11.5v5.5M13.8 11.5v5.5M17.5 11.5v5.5"/><path d="M4.5 19.5h15"/>'],
  ['Multibanco', '#8b9bb0', '#4d5d73', '<rect x="3" y="5.5" width="18" height="13" rx="2.4"/><path d="M3 10h18"/><path d="M6.8 14.8h3.4"/>'],
  ['Carteira', '#d0a06c', '#9a6430', '<path d="M17 7.5V6a1.5 1.5 0 0 0-1.5-1.5H6A2 2 0 0 0 4 6.5"/><rect x="4" y="7.5" width="16" height="12" rx="2.2"/><path d="M15.5 13.5h1.4"/>'],
  ['Ginásio', '#b18cff', '#7146e0', '<path d="M6.5 7v10M17.5 7v10"/><path d="M3.8 9.5v5M20.2 9.5v5"/><path d="M6.5 12h11"/>'],
  ['Roupa', '#ff9ad0', '#e04a9c', '<path d="M9 4 4.6 6.4 3 11l3 1.2V20h12v-7.8L21 11l-1.6-4.6L15 4c-.5 1.5-1.6 2.3-3 2.3S9.5 5.5 9 4z"/>'],
  ['Compras', '#ff86b9', '#d93a82', '<path d="M5.5 8.5h13l-1 11.5h-11z"/><path d="M9 10.5V7a3 3 0 0 1 6 0v3.5"/>'],
  ['Educação', '#4fd0d0', '#0f8f99', '<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.6v4.5c1.5 1.3 3.4 2 5.5 2s4-.7 5.5-2v-4.5"/><path d="M21.5 9.5v4.8"/>'],
  ['Viagens', '#53c3e8', '#1b84b8', '<rect x="4" y="7.5" width="16" height="12" rx="2.2"/><path d="M9 7.5V5.6a1.1 1.1 0 0 1 1.1-1.1h3.8A1.1 1.1 0 0 1 15 5.6v1.9"/><path d="M8.5 11v5M15.5 11v5"/>'],
  ['Lazer', '#a98bff', '#6a4ad8', '<path d="M4 7.5h16v3a1.5 1.5 0 0 0 0 3v3H4v-3a1.5 1.5 0 0 0 0-3z"/><path d="M14.5 8v1.4M14.5 11.3v1.4M14.5 14.6V16"/>'],
  ['Subscrições', '#ff7d7d', '#d93636', '<circle cx="12" cy="12" r="8.5"/><path d="M10.3 8.8 15.3 12l-5 3.2z"/>'],
  ['Animais', '#f2b27a', '#c06a2a', '<path d="M8.2 16.6c0-2.3 1.7-4.4 3.8-4.4s3.8 2.1 3.8 4.4c0 1.7-1.3 2.6-2.5 2.2-.8-.3-1.8-.3-2.6 0-1.2.4-2.5-.5-2.5-2.2z"/><circle cx="6.2" cy="11.2" r="1.5"/><circle cx="9.4" cy="7.4" r="1.5"/><circle cx="14.6" cy="7.4" r="1.5"/><circle cx="17.8" cy="11.2" r="1.5"/>'],
  ['Estacionamento', '#5c9dff', '#2559d6', '<rect x="4" y="4" width="16" height="16" rx="3.4"/><path d="M10 17V8h3.2a2.6 2.6 0 0 1 0 5.2H10"/>'],
  ['Seguros', '#6f8cff', '#2f48c4', '<path d="M12 3.6 18.8 6v5.4c0 4.2-2.9 7.5-6.8 8.9-3.9-1.4-6.8-4.7-6.8-8.9V6z"/><path d="m9.2 12 2 2 3.8-3.9"/>'],
  ['Impostos', '#a3acb9', '#5f6b7a', '<path d="M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>'],
  ['Beleza', '#ffa0b8', '#e0587e', '<circle cx="6.5" cy="7" r="2.4"/><circle cx="6.5" cy="17" r="2.4"/><path d="M8.6 8.3 19.5 17M8.6 15.7 19.5 7"/>'],
  ['Presentes', '#ff8a8a', '#e04545', '<rect x="4" y="8.8" width="16" height="4" rx="1"/><path d="M5.5 12.8V20h13v-7.2"/><path d="M12 8.8V20"/><path d="M12 8.8C11 6 7.5 4.8 7.5 7s4.5 1.8 4.5 1.8zM12 8.8C13 6 16.5 4.8 16.5 7S12 8.8 12 8.8z"/>'],
  ['Obras', '#ffb36b', '#d9701c', '<rect x="4" y="4" width="13" height="5.2" rx="1.6"/><path d="M17 6.6h1.8a1.2 1.2 0 0 1 1.2 1.2v3a1.2 1.2 0 0 1-1.2 1.2H12v2.2"/><rect x="10.5" y="14.2" width="3" height="6.3" rx="1"/>'],
];

export const svg = ([, c1, c2, d]) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="128" height="128" fill="url(#g)"/><g transform="translate(30 30) scale(2.8333)" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(PASTA, { recursive: true });
  for (const f of readdirSync(PASTA)) if (f.endsWith('.svg')) unlinkSync(join(PASTA, f));
  for (const i of ICONES) writeFileSync(join(PASTA, i[0] + '.svg'), svg(i));
  console.log(ICONES.length + ' ícones genéricos em logos/genericos/');
}
