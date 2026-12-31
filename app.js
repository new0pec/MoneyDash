(function () {
  'use strict';

  // ---------- Utilidades ----------
  const MES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const MES3 = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  const L = d3.formatLocale({ decimal: ',', thousands: ' ', grouping: [3], currency: ['', ' €'], minus: '−' });
  // Modo privado: todos os valores aparecem escondidos
  let PRIV = (() => { try { return localStorage.getItem('saldo.privado') === '1'; } catch (e) { return false; } })();
  const eurR = L.format('$,.2f'), eur0R = L.format('$,.0f');
  const eur = v => PRIV ? '••• €' : eurR(v), eur0 = v => PRIV ? '••• €' : eur0R(v);
  const mesLongo = m => { const [y, mm] = m.split('-'); return MES[+mm - 1] + ' ' + y; };
  const mesCurto = m => MES3[+m.split('-')[1] - 1];
  const ico = s => (String(s || '?').replace(/[^\p{L}\p{N}]/gu, '')[0] || '?').toUpperCase();
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
    del: k => { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const COLORS = ['#0A84FF','#BF5AF2','#FF9F0A','#30D158','#FF375F','#64D2FF','#5E5CE6','#FFD60A'];
  const GCOL = {'Alimentação':'#FF9F0A','Casa e contas':'#0A84FF','Transportes e viagens':'#64D2FF','Tecnologia':'#5E5CE6','Subscrições':'#BF5AF2','Compras':'#FF375F','Saúde':'#30D158','Família':'#FFD60A','Créditos e impostos':'#FF453A','Educação':'#AC8E68','Investimentos':'#66D4CF','Pessoas (MbWay)':'#8E8E93','Rendimentos':'#30D158','Dinheiro':'#A2845E','Transferências':'#98989D','Outros':'#98989D'};
  const gcol = g => GCOL[g] || '#98989D';

  // ---------- Leitura da exportação MoneyStats ----------
  // Definições pessoais (perfil.json na pasta do Dropbox de cada pessoa): o código não traz nada de ninguém
  const PERFIL_KEY = 'saldo.perfil';
  let PERFIL = (() => { try { return JSON.parse(store.get(PERFIL_KEY) || 'null') || {}; } catch (e) { return {}; } })();
  const reLista = l => (Array.isArray(l) ? l : []).map(x => { try { return new RegExp(x, 'i'); } catch (e) { return null; } }).filter(Boolean);
  let INTERNAL, C2G, NOMES_CONTA, ORDEM_CONTAS;
  function aplicaPerfil() {
    INTERNAL = new Set(['Transferência', 'Transferências', 'Ajuste', 'Saldo Positivo', 'Saldo Negativo'].concat(Array.isArray(PERFIL.transferencias) ? PERFIL.transferencias : []));
    C2G = new Map();
    for (const [g, cs] of Object.entries(GRUPOS)) for (const c of cs) C2G.set(c.toLowerCase(), g);
    for (const [c, g] of Object.entries(PERFIL.grupos || {})) if (g) C2G.set(String(c).toLowerCase(), g);
    NOMES_CONTA = (Array.isArray(PERFIL.nomesConta) ? PERFIL.nomesConta : []).map(([re, n]) => { try { return [new RegExp(re, 'i'), n]; } catch (e) { return null; } }).filter(Boolean);
    ORDEM_CONTAS = reLista(PERFIL.ordemContas);
  }
  // Categorias com o nome de uma das tuas contas (por exemplo ".Banco X" ou "Cartão Y") são dinheiro a passar entre contas tuas,
  // mesmo quando mudas o nome da categoria no MoneyStats. As comissões, juros e imposto do selo lá dentro contam como despesa.
  const palavras = t => new Set(String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  const CUSTO_BANCO = /imposto (do )?selo|comiss|juros/i;
  function eTransferencia(cat, contas) {
    if (INTERNAL.has(cat)) return true;
    const t = palavras(cat); if (!t.size) return false;
    return contas.some(c => { const ct = palavras(c); if (t.size === ct.size && [...t].every(w => ct.has(w))) return true;
      // ".Banco" quando as contas são "Banco A." e "Banco B."
      return t.size === 1 && [...t][0].length >= 4 && ct.has([...t][0]); });
  }
  // Grupos de base só com marcas conhecidas; os comerciantes de cada pessoa vêm do perfil.json dela ou de Ajustes → Grupos
  const GRUPOS = {
    'Alimentação': ['Continente','Pingo Doce','Mercadona','Lidl','MiniPreço','Auchan','Intermarché','Aldi','Uber Eats','Glovo','Bolt Food','BurgerKing','Burger King','McDonalds','KFC','Taco Bell','Telepizza','Pizza Hut','Starbucks'],
    'Casa e contas': ['EDP','Galp Energia','Endesa','Iberdrola','MEO','NOS','Vodafone','Digi','Leroy Merlin','Ikea','Worten'],
    'Transportes e viagens': ['Bolt','Uber','Táxi','Combustível','Galp','Repsol','BP','Cepsa','ViaVerde','Via Verde','Portagens','Comboio','CP','Carris','Metro','Rede Expresso','FlixBus','Ryanair','TAP','easyJet'],
    'Tecnologia': ['PC Componentes','Nvidia','Parallels','Nintendo','PlayStation','Steam'],
    'Subscrições': ['Apple','Disney Plus','Netflix','Spotify','Google Play','HBO Max','Prime Video'],
    'Compras': ['Amazon','ASOS','Lefties','Zara','Primark','Shein','H&M','Tezenis','Kiko','Fnac','AliExpress','Temu','CTT','Decathlon'],
    'Saúde': ['Farmácia','Farmacia','Médis','Multicare'],
    'Família': ['Filhos'],
    'Créditos e impostos': ['Estado','Finanças','Segurança Social'],
    'Educação': [],
    'Investimentos': ['Crypto','Trade Republic'],
    'Pessoas (MbWay)': ['MbWay','MB Way','Transferência'],
    'Rendimentos': ['Salário','Ordenado','Sub.Alimentação','Subsídio de Alimentação'],
    'Dinheiro': ['Levantamento']
  };
  aplicaPerfil();
  const limpa = s => String(s || '')
    .replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}‍︎️⃣₿]/gu, '')
    .replace(/\s+,/g, ',').replace(/,\s*,/g, ',').replace(/\s{2,}/g, ' ')
    .replace(/^[\s.,]+|[\s,]+$/g, '');

  // Nomes das contas: o perfil.json pode trocar o nome que vem do MoneyStats por outro
  const nomeConta = c => { c = String(c || '').trim(); for (const [re, n] of NOMES_CONTA) if (re.test(c)) return n; return c; };

  function parseCSV(t) {
    const R = []; let row = [], f = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); R.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f || row.length) { row.push(f); R.push(row); }
    return R;
  }

  function parseExport(text) {
    const R = parseCSV(String(text || '').replace(/^﻿/, ''));
    const h = R.findIndex(r => r[0] === 'Conta' && r[1] === 'Data');
    if (h < 0) throw new Error('O ficheiro não parece uma exportação MoneyStats (falta o cabeçalho Conta, Data, Montante…).');
    const rows = [];
    const nomesContas = [...new Set(R.slice(h + 1).map(r => limpa(r[0])).filter(Boolean).concat((typeof M !== 'undefined' && M.contas) || []))];
    for (const r of R.slice(h + 1)) {
      if (r.length < 10 || !/^\d{2}\/\d{2}\/\d{4}$/.test(r[1])) continue;
      const [dd, mm, yy] = r[1].split('/'); const data = yy + '-' + mm + '-' + dd;
      const v = Math.round(parseFloat(r[2].replace(/\s/g, '').replace(/\./g, '').replace(',', '.')) * 100) / 100;
      if (!isFinite(v)) continue;
      const cat = limpa(r[9] || r[6]) || 'Sem categoria';
      const etq = limpa(r[11]);
      const interna = (INTERNAL.has(String(r[9] || r[6] || '').trim()) || eTransferencia(cat, nomesContas)) && !(v < 0 && CUSTO_BANCO.test(etq));
      let grupo = C2G.get(cat.toLowerCase()) || 'Outros';
      if (/teclado|ipad|port[aá]til|monitor/i.test(etq)) grupo = 'Tecnologia';
      if (interna) grupo = 'Transferências';
      rows.push({ data, mes: data.slice(0, 7), montante: v, conta: nomeConta(limpa(r[0])), grupo, categoria: cat, etiquetas: etq,
        tipo: interna ? 'Transferência' : (v > 0 ? 'Receita' : 'Despesa') });
    }
    if (!rows.length) throw new Error('O ficheiro não tem movimentos.');
    return rows;
  }

  // ---------- Dropbox (OAuth PKCE, sem segredos no código) ----------
  const CFG = { key: 'saldo.appKey', folder: 'saldo.folder', tok: 'saldo.tokens', ver: 'saldo.pkce', cache: 'saldo.cache' };
  const redirectUri = () => location.origin + location.pathname;
  const appKey = () => (store.get(CFG.key) || '').trim();
  // quem já usava a app antes de a pasta por omissão mudar para /Saldo continua na pasta antiga
  if (!store.get(CFG.folder) && store.get(CFG.cache)) store.set(CFG.folder, '/MyNewClaudee');
  const folder = () => { let f = (store.get(CFG.folder) || '/Saldo').trim(); if (!f.startsWith('/')) f = '/' + f; return f.replace(/\/+$/, ''); };
  const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  async function connect() {
    const key = appKey();
    if (!key) throw new Error('Falta a App key do Dropbox.');
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const estado = b64url(crypto.getRandomValues(new Uint8Array(16)));
    sessionStorage.setItem(CFG.ver, verifier); sessionStorage.setItem(CFG.ver + '.state', estado);
    const u = new URL('https://www.dropbox.com/oauth2/authorize');
    u.search = new URLSearchParams({ client_id: key, response_type: 'code', code_challenge: challenge, code_challenge_method: 'S256', redirect_uri: redirectUri(), token_access_type: 'offline', state: estado });
    location.assign(u.toString());
  }

  async function tokenRequest(params) {
    const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body: new URLSearchParams(params) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Dropbox recusou o acesso: ' + (j.error_description || j.error || r.status));
    return j;
  }

  async function finishLogin() {
    const p = new URLSearchParams(location.search);
    if (!p.has('code') && !p.has('error')) return;
    history.replaceState(null, '', redirectUri());
    if (p.has('error')) throw new Error('Ligação ao Dropbox cancelada.');
    const verifier = sessionStorage.getItem(CFG.ver), estado = sessionStorage.getItem(CFG.ver + '.state');
    sessionStorage.removeItem(CFG.ver); sessionStorage.removeItem(CFG.ver + '.state');
    if (!verifier) throw new Error('A ligação expirou. Tenta outra vez.');
    if (!estado || p.get('state') !== estado) throw new Error('A resposta do Dropbox não corresponde a este pedido. Tenta ligar outra vez.');
    const j = await tokenRequest({ code: p.get('code'), grant_type: 'authorization_code', code_verifier: verifier, client_id: appKey(), redirect_uri: redirectUri() });
    store.set(CFG.tok, JSON.stringify({ access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000 }));
    // quem liga o Dropbox sem dados neste iPhone passa a ler a exportação do MoneyStats
    if (!temDados()) store.set(MODO_KEY, 'dropbox');
  }

  let renovando = null;
  async function accessToken() {
    let t; try { t = JSON.parse(store.get(CFG.tok) || 'null'); } catch (e) { t = null; }
    if (!t) return null;
    if (t.access && t.exp > Date.now()) return t.access;
    if (!t.refresh) return null;
    // vários pedidos ao mesmo tempo partilham a mesma renovação do token
    if (!renovando) renovando = tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh, client_id: appKey() })
      .then(j => { t.access = j.access_token; t.exp = Date.now() + (j.expires_in - 60) * 1000; store.set(CFG.tok, JSON.stringify(t)); return t.access; })
      .finally(() => { renovando = null; });
    return renovando;
  }

  async function dbx(url, opts) {
    const tok = await accessToken();
    if (!tok) throw new Error('Liga o Dropbox em Ajustes.');
    const r = await fetch(url, { method: 'POST', ...opts, headers: { Authorization: 'Bearer ' + tok, ...(opts && opts.headers) } });
    if (r.status === 401) {
      let j = {}; try { j = JSON.parse(await r.text()); } catch (e) {}
      const sum = j.error_summary || '';
      if (/missing_scope|insufficient_scope/.test(sum)) { const err = new Error('Falta a permissão files.content.write na app do Dropbox. Ativa-a e liga de novo.'); err.summary = sum; throw err; }
      store.del(CFG.tok); throw new Error('A sessão do Dropbox expirou. Liga outra vez.');
    }
    if (!r.ok) {
      const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (e) {}
      const err = new Error(j.error_summary ? 'Dropbox: ' + j.error_summary.replace(/\/\.*$/, '') : 'Erro do Dropbox (' + r.status + ')');
      err.summary = j.error_summary || ''; err.status = r.status;
      throw err;
    }
    return r;
  }

  const argHeader = o => JSON.stringify(o).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  // Onde ficam os dados: 'local' = só neste iPhone (com cópias para o iCloud/Ficheiros); 'dropbox' = lidos do Dropbox
  const MODO_KEY = 'saldo.modo';
  const ligadoDbx = () => !!(appKey() && store.get(CFG.tok));
  const modoLocal = () => { const m = store.get(MODO_KEY); return m ? m === 'local' : !(ligadoDbx() || store.get(CFG.cache)); };
  const ligado = () => !modoLocal() && ligadoDbx();

  async function listFolder(path) {
    return dbx('https://api.dropboxapi.com/2/files/list_folder', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path, recursive: false }) });
  }

  async function latestFromDropbox(seIgual) {
    let r;
    try { r = await listFolder(folder()); }
    catch (e) {
      if (!/not_found/.test(e.summary || '')) throw e;
      let visiveis = [];
      try { const raiz = await (await listFolder('')).json(); visiveis = raiz.entries.filter(x => x['.tag'] === 'folder').map(x => x.path_display); } catch (e2) {}
      throw new Error('Pasta ' + folder() + ' não encontrada. ' + (visiveis.length ? 'Pastas visíveis: ' + visiveis.slice(0, 6).join(', ') + '.' : 'A app só vê uma pasta vazia: cria-a com acesso Full Dropbox (ver README).'));
    }
    let j = await r.json(); let entries = j.entries;
    while (j.has_more) {
      r = await dbx('https://api.dropboxapi.com/2/files/list_folder/continue', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cursor: j.cursor }) });
      j = await r.json(); entries = entries.concat(j.entries);
    }
    // o mais recente: a data mais tarde entre a do ficheiro e a da chegada ao Dropbox
    const quando = e => [e.client_modified || '', e.server_modified || ''].sort().pop();
    const files = entries.filter(e => e['.tag'] === 'file' && /\.(txt|csv)$/i.test(e.name))
      .sort((a, b) => quando(b).localeCompare(quando(a)));
    if (!files.length) throw new Error('Não encontrei ficheiros .txt ou .csv em ' + folder() + '.');
    const f = files[0];
    if (seIgual && seIgual.rev && seIgual.rev === f.rev) return { igual: true };
    const d = await dbx('https://content.dropboxapi.com/2/files/download', { headers: { 'Dropbox-API-Arg': JSON.stringify({ path: f.id }) } });
    return { text: await d.text(), name: f.name, modified: f.client_modified || f.server_modified, rev: f.rev, origem: 'Dropbox' };
  }

  // ---------- Estado e cálculos ----------
  // a app abre no mês atual
  const S = { rows: [], fut: [], meta: null, ano: '', mes: isoDia(new Date()).slice(0, 7), conta: '', grupo: '', categoria: '', q: '', tag: '', lista: '', multi: [] };
  let drawnBars = false;
  // cálculos repetidos guardados até à próxima mudança de dados ou de filtros
  let MEMO = {};
  let EDIT = null; // separador a ser personalizado
  let tvJaAbriu = false; // o ecrã do saldo já foi mostrado nesta sessão
  const memo = (k, f) => (k in MEMO ? MEMO[k] : (MEMO[k] = f()));

  // ---------- Movimentos manuais e grupos personalizados (manuais.json no Dropbox) ----------
  const MAN_KEY = 'saldo.manuais';
  const normaliza = o => {
    o = o && typeof o === 'object' ? o : {};
    return { versao: 1, movimentos: Array.isArray(o.movimentos) ? o.movimentos : [], grupos: o.grupos && typeof o.grupos === 'object' ? o.grupos : {}, contas: Array.isArray(o.contas) ? o.contas : [], saldos: o.saldos && typeof o.saldos === 'object' ? o.saldos : {}, capas: o.capas && typeof o.capas === 'object' ? o.capas : {}, limites: o.limites && typeof o.limites === 'object' ? o.limites : {}, regras: o.regras && typeof o.regras === 'object' ? o.regras : {}, listas: Array.isArray(o.listas) ? o.listas : [], somas: Array.isArray(o.somas) ? o.somas : [], contasOcultas: Array.isArray(o.contasOcultas) ? o.contasOcultas : [], ordemContas: Array.isArray(o.ordemContas) ? o.ordemContas : [], metas: Array.isArray(o.metas) ? o.metas : [], tagsMov: o.tagsMov && typeof o.tagsMov === 'object' ? o.tagsMov : {}, fixosOff: Array.isArray(o.fixosOff) ? o.fixosOff : [], comerciantes: Array.isArray(o.comerciantes) ? o.comerciantes : [], transfCats: Array.isArray(o.transfCats) ? o.transfCats.filter(x => typeof x === 'string') : [], contaInicial: typeof o.contaInicial === 'string' ? o.contaInicial : '' };
  };
  function migraNomes(o) {
    o.movimentos.forEach(m => { if (m) m.conta = nomeConta(m.conta); });
    o.contas = [...new Set(o.contas.map(nomeConta))];
    const sal = {};
    for (const [c, a] of Object.entries(o.saldos)) {
      const n = nomeConta(c);
      if (sal[n]) sal[n] = { real: +sal[n].real + +a.real, calc: +sal[n].calc + +a.calc, em: a.em > sal[n].em ? a.em : sal[n].em };
      else sal[n] = a;
    }
    o.saldos = sal; return o;
  }
  let M = migraNomes(normaliza((() => { try { return JSON.parse(store.get(MAN_KEY) || 'null'); } catch (e) { return null; } })()));
  const manFile = () => folder() + '/manuais.json';
  const grupoBase = cat => C2G.get(String(cat || '').toLowerCase()) || 'Outros';
  function grupoDe(cat, etq, tipo) {
    if (tipo === 'Transferência') return 'Transferências';
    if (M.grupos[cat]) return M.grupos[cat];
    if (/teclado|ipad|port[aá]til|monitor/i.test(etq || '')) return 'Tecnologia';
    return grupoBase(cat);
  }
  function isoDia(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function ocorrencias(m) {
    if (!m.repetir || m.repetir === 'nunca') return [m.data];
    const fim = isoDia(new Date()), out = [], [y, mo, dia] = m.data.split('-').map(Number);
    for (let k = 0; k < 600; k++) {
      let d;
      if (m.repetir === 'semanal') d = new Date(y, mo - 1, dia + 7 * k, 12);
      else if (m.repetir === 'mensal') { const ult = new Date(y, mo - 1 + k + 1, 0).getDate(); d = new Date(y, mo - 1 + k, Math.min(dia, ult), 12); }
      else if (m.repetir === 'anual') { const ult = new Date(y + k, mo, 0).getDate(); d = new Date(y + k, mo - 1, Math.min(dia, ult), 12); }
      else return [m.data];
      const s = isoDia(d); if (s > fim) break; out.push(s);
    }
    return out.length ? out : [m.data];
  }
  function compose() {
    MEMO = {};
    // categorias que escolheste contar como transferência (Ajustes → Categorias): saem das despesas e receitas; comissões, juros e imposto do selo continuam a ser despesa
    const tc = new Set(M.transfCats || []);
    const passaTransf = r => tc.has(r.categoria) && r.tipo !== 'Transferência' && !(r.montante < 0 && CUSTO_BANCO.test(r.etiquetas || '')) ? { ...r, tipo: 'Transferência', grupo: 'Transferências' } : r;
    const base = (S.base || []).map(passaTransf).map(r => r.tipo === 'Transferência' || !M.grupos[r.categoria] ? r : { ...r, grupo: M.grupos[r.categoria] });
    const man = M.movimentos.filter(m => m && /^\d{4}-\d{2}-\d{2}$/.test(m.data)).flatMap(m => ocorrencias(m).map((data, k) => ({
      id: m.id, data, mes: data.slice(0, 7), montante: +m.montante, conta: m.conta, categoria: m.categoria, etiquetas: m.etiquetas || '',
      tipo: m.tipo, grupo: grupoDe(m.categoria, m.etiquetas, m.tipo), manual: true, serie: !!m.repetir && m.repetir !== 'nunca' }))).map(passaTransf);
    // movimentos com data até ao fim deste mês contam já (como o "Saldo fim do mês" do MoneyStats);
    // os de meses seguintes (ex.: prestações agendadas) ficam de fora até chegar o mês
    const ag = new Date(), fimMes = isoDia(new Date(ag.getFullYear(), ag.getMonth() + 1, 0, 12)), todos = base.concat(man), jaFeitos = todos.filter(r => r.data <= fimMes), porVir = todos.filter(r => r.data > fimMes);
    S.agendados = porVir.length;
    const vistos = new Map(), extra = M.tagsMov || {};
    // ord = posição no ficheiro (o MoneyStats exporta do mais antigo para o mais recente); os movimentos postos na app ficam depois
    const completa = (r, ord) => {
      // chave estável para guardar hashtags postas na app (ideia 8)
      const kb = r.manual ? 'm:' + r.id + ':' + r.data : [r.data, r.conta, r.montante, r.categoria].join('|');
      const n = (vistos.get(kb) || 0) + 1; vistos.set(kb, n);
      const key = kb + '#' + n, mais = Array.isArray(extra[key]) ? extra[key] : [];
      const ft = [...new Set(String(r.etiquetas || '').split(',').map(t => t.replace(/^#+/, '').trim()).filter(Boolean).concat(mais))];
      return { ...r, ord, key, tags: [...new Set(tagsDe(r.etiquetas, r.categoria).concat(mais))], ftags: ft };
    };
    S.rows = jaFeitos.map(completa);
    // meses seguintes: vêem-se ao escolher esse mês ou ano (rowsVis), mas só entram nos saldos quando chegar o mês
    S.fut = porVir.map((r, i) => completa(r, jaFeitos.length + i));
    if (S.lista && !listaAtiva()) S.lista = '';
  }
  const PEND_KEY = 'saldo.manuais.pendente';
  let gravacao = Promise.resolve();
  // perfil.json: grupos dos teus comerciantes, transferências e nomes das contas. A app só lê, nunca escreve
  async function loadPerfil() {
    if (!ligado()) return false;
    let novo = {};
    try {
      const r = await dbx('https://content.dropboxapi.com/2/files/download', { headers: { 'Dropbox-API-Arg': argHeader({ path: folder() + '/perfil.json' }) } });
      const j = JSON.parse(await r.text()); if (j && typeof j === 'object') novo = j;
    } catch (e) { if (!/not_found/.test(e.summary || '')) return false; }
    const mudou = JSON.stringify(novo) !== JSON.stringify(PERFIL);
    if (mudou) { PERFIL = novo; try { store.set(PERFIL_KEY, JSON.stringify(PERFIL)); } catch (e) {} aplicaPerfil(); }
    return mudou;
  }
  async function loadManuais() {
    if (!ligado()) return false;
    // há alterações locais por enviar: envia-as primeiro em vez de as substituir pelas do Dropbox
    if (store.get(PEND_KEY)) { await enviaManuais(); if (store.get(PEND_KEY)) return false; }
    try {
      const r = await dbx('https://content.dropboxapi.com/2/files/download', { headers: { 'Dropbox-API-Arg': argHeader({ path: manFile() }) } });
      const novo = migraNomes(normaliza(JSON.parse(await r.text())));
      const mudou = JSON.stringify(novo) !== JSON.stringify(M);
      M = novo; store.set(MAN_KEY, JSON.stringify(M));
      return mudou;
    } catch (e) { if (/not_found/.test(e.summary || '')) return false; throw e; }
  }
  function enviaManuais(okMsg) {
    // uploads em fila: o último a chegar ao Dropbox é sempre o mais recente
    gravacao = gravacao.then(async () => {
      if (!ligado()) return;
      try {
        await dbx('https://content.dropboxapi.com/2/files/upload', { headers: { 'Dropbox-API-Arg': argHeader({ path: manFile(), mode: 'overwrite', mute: true }), 'Content-Type': 'application/octet-stream' }, body: JSON.stringify(M, null, 1) });
        store.del(PEND_KEY);
        if (okMsg) toast(okMsg);
        copiaDoDia(false).catch(() => {});
      } catch (e) { if (okMsg) toast(/scope/.test(e.summary || '') ? e.message : 'Ficou guardado neste dispositivo e será enviado para o Dropbox mais tarde (' + e.message + ').', true); }
    });
    return gravacao;
  }
  async function saveManuais(okMsg) {
    try { store.set(MAN_KEY, JSON.stringify(M)); }
    catch (e) { toast('Não há espaço neste iPhone para guardar. Faz uma cópia em Ajustes → Os teus dados e tira imagens que não uses.', true); return; }
    store.set(ALT_KEY, String(Date.now()));
    compose(); render();
    if (modoLocal()) { if (okMsg !== null) toast(okMsg || 'Guardado'); avisoCopia(); return; }
    store.set(PEND_KEY, '1');
    if (!ligado()) { if (okMsg !== null) toast('Guardado só neste dispositivo. Liga o Dropbox para sincronizar.'); return; }
    return enviaManuais(okMsg === null ? '' : okMsg || 'Guardado no Dropbox');
  }

  // movimentos do período escolhido: um ano mostra-se inteiro e um mês futuro mostra-se como qualquer outro.
  // em «Tudo» e nos saldos só entra o que já chegou (S.rows)
  const rowsVis = () => memo('vis', () => {
    const mA = isoDia(new Date()).slice(0, 7);
    if (S.ano) return S.rows.concat(S.fut);
    return S.mes > mA ? S.rows.concat(S.fut.filter(r => r.mes <= S.mes)) : S.rows;
  });
  // todos os movimentos, também os de meses que ainda não chegaram: para listas de escolha e vistas mês a mês
  const rowsTodas = () => memo('todas', () => S.rows.concat(S.fut));
  const rowsNav = () => (S.mes || S.ano ? rowsTodas() : S.rows);
  // mês a mostrar num ano: o mais recente que já chegou; num ano ainda por vir, o primeiro
  const mesPadrao = ms => { const mA = isoDia(new Date()).slice(0, 7); return ms.filter(m => m <= mA).pop() || ms[0] || ''; };

  function meses() {
    const m = new Map();
    for (const r of rowsVis()) {
      if (S.conta && r.conta !== S.conta) continue;
      if (S.ano && r.mes.slice(0, 4) !== S.ano) continue;
      if (r.tipo === 'Transferência') continue;
      if (!passaFiltro(r)) continue;
      const o = m.get(r.mes) || { mes: r.mes, receitas: 0, despesas: 0 };
      if (r.montante > 0) o.receitas += r.montante; else o.despesas -= r.montante;
      m.set(r.mes, o);
    }
    return [...m.values()].sort((a, b) => a.mes < b.mes ? -1 : 1)
      .map(o => ({ mes: o.mes, receitas: +o.receitas.toFixed(2), despesas: +o.despesas.toFixed(2), liquido: +(o.receitas - o.despesas).toFixed(2) }));
  }

  function resumo(ms) {
    if (!ms.length) return null;
    let sel = ms, prev = null;
    if (S.mes) { const i = ms.findIndex(x => x.mes === S.mes); sel = i >= 0 ? [ms[i]] : []; prev = i > 0 ? ms[i - 1] : null; }
    const rec = d3.sum(sel, x => x.receitas), des = d3.sum(sel, x => x.despesas);
    return { periodo: S.mes || 'ano', receitas: rec, despesas: des, liquido: rec - des,
      gasto_pct: rec > 0 ? Math.round(des / rec * 100) : null,
      var_despesas: prev && prev.despesas > 0 ? Math.round((des / prev.despesas - 1) * 100) : null, meses: sel.length };
  }

  function despesasFiltradas(comGrupo) {
    return rowsVis().filter(r => r.tipo === 'Despesa' && (!S.conta || r.conta === S.conta) && (!S.mes || r.mes === S.mes) && (!S.ano || r.mes.slice(0, 4) === S.ano) && (!comGrupo || !S.grupo || r.grupo === S.grupo) && passaFiltro(r));
  }

  function agrupa(rows, key) {
    const m = new Map();
    for (const r of rows) { const o = m.get(r[key]) || { nome: r[key], grupo: r.grupo, total: 0 }; o.total -= r.montante; m.set(r[key], o); }
    const out = [...m.values()].filter(x => x.total > 0).sort((a, b) => b.total - a.total);
    const tot = d3.sum(out, x => x.total);
    return out.map(x => ({ ...x, quota: tot ? Math.round(x.total / tot * 100) : 0 }));
  }

  function contas() {
    const m = d3.rollup(S.rows, v => d3.sum(v, r => r.montante), r => r.conta);
    for (const c of M.contas.concat(Object.keys(M.saldos), S.fut.map(r => r.conta))) if (!m.has(c)) m.set(c, 0);
    const pos = c => { const i = ORDEM_CONTAS.findIndex(re => re.test(c)); return i < 0 ? 99 : i; };
    const ocultas = new Set(M.contasOcultas || []), ord = M.ordemContas || [];
    const posU = c => { const i = ord.indexOf(c); return i < 0 ? 1000 + pos(c) : i; };
    return [...m].map(([conta, calc]) => {
      const a = M.saldos[conta];
      const saldo = a ? calc + (+a.real - +a.calc) : calc;
      const lim = M.limites && M.limites[conta] != null ? +M.limites[conta] : 0;
      return { conta, calc, saldo, acerto: a || null, limite: lim, disponivel: saldo + lim, usado: lim > 0 ? Math.min(lim, Math.max(0, -saldo)) : 0, oculta: ocultas.has(conta) };
    }).sort((a, b) => posU(a.conta) - posU(b.conta) || a.conta.localeCompare(b.conta, 'pt'));
  }
  // só as contas ativas contam para os totais
  function contasAtivas() { return memo('ativas', () => contas().filter(c => !c.oculta));
  }

  // conta com que a app abre: a escolhida em Ajustes ('*' = todas) ou, sem escolha, a primeira da lista de contas com movimentos.
  // Acompanha os dados e a ordem das contas até mudares a conta à mão
  let contaMexida = false;
  function contaDeAbertura() {
    if (M.contaInicial === '*') return '';
    const cs = contas().filter(c => !c.oculta), com = new Set(S.rows.map(r => r.conta));
    const c = cs.find(c => c.conta === M.contaInicial) || cs.find(c => com.has(c.conta));
    return c ? c.conta : '';
  }
  const set = patch => { if ('conta' in patch) contaMexida = true; if (('tag' in patch || 'lista' in patch) && !('multi' in patch)) patch.multi = []; Object.assign(S, patch); render(); };

  // ---------- Desenho ----------
  function render() {
    MEMO = {};
    const abre = contaDeAbertura();
    if (!contaMexida) S.conta = abre;
    $('conta-ini-sub').textContent = M.contaInicial === '*' || !abre ? 'Todas as contas' : abre + (M.contaInicial === abre ? '' : ' (a primeira da lista)');
    const has = S.rows.length > 0 || (modoLocal() && temDados());
    $('app').hidden = !has; $('onboard').hidden = has;
    $('onboard-dbx').hidden = modoLocal(); $('onboard-local').hidden = !modoLocal();
    $('lede').hidden = !has; $('fab').hidden = !has; document.body.classList.toggle('sem-dados', !has);
    if (!has) return;
    const ms = meses(), r = resumo(ms);

    // Frase de resumo
    $('lede').hidden = !r;
    if (r) {
      const parts = [(S.mes ? 'Em ' + mesLongo(S.mes) + ' ' : S.ano ? 'Em ' + S.ano + ' ' : 'Desde ' + mesLongo(ms[0].mes) + ' ') + 'entraram ', el('b', null, eur0(r.receitas)), ' e saíram ', el('b', null, eur0(r.despesas)), (S.conta ? ' na conta ' + S.conta : '') + '. '];
      if (r.liquido >= 0) parts.push('Sobraram ', el('b', null, eur0(r.liquido)), '.');
      else parts.push('Gastaste mais ', el('b', null, eur0(-r.liquido)), ' do que recebeste.');
      $('lede').replaceChildren(...parts);
    }

    drawPeriodo();

    // Contas (select)
    const cs = contas(), sel = $('conta');
    sel.replaceChildren(new Option('Todas as contas', ''), ...cs.map(x => new Option(x.conta, x.conta)));
    sel.value = S.conta; $('conta-txt').textContent = S.conta || 'Contas'; $('per-conta').classList.toggle('on', !!S.conta);

    // Cada cartão desenha-se à parte: um erro num deles não deixa a app em branco
    const passos = [drawBars, drawGroups, drawSoma, drawCats, () => drawTiles(cs), drawList, drawRecentes, drawRapido, drawFixos,
      drawPrevisao, drawSemTag, drawMetas, drawKpis, drawDonut, drawAnos, verificaAvisos, drawCalendario,
      () => { if ($('pg-q').value) pesquisaGlobal($('pg-q').value); }, drawListas];
    for (const f of passos) { try { f(); } catch (e) { console.error('Erro ao desenhar', f.name || '', e); } }
    if (typeof TV !== 'undefined') TV.pronto = false;
    if (typeof tvDesenha === 'function' && TV.aberta) tvDesenha();
    else if (!tvJaAbriu && S.rows.length && typeof abrirTotal === 'function') setTimeout(() => { if (!tvJaAbriu) abrirTotal(); }, 0);
  }

  // ---------- Período: setas e folha com os meses ----------
  const mesesDe = rows => [...new Set(rows.filter(r => !S.conta || r.conta === S.conta).map(r => r.mes))].sort();
  const mesesComDados = () => mesesDe(S.rows.concat(S.fut));
  // o ano atual e o seguinte abrem sempre, mesmo ainda sem movimentos
  const anosEscolha = () => { const y = new Date().getFullYear(); return [...new Set(mesesComDados().map(m => m.slice(0, 4)).concat(String(y), String(y + 1)))].sort(); };
  const noPeriodo = r => (!S.mes || r.mes === S.mes) && (!S.ano || r.mes.slice(0, 4) === S.ano) && (!S.conta || r.conta === S.conta);
  const nomeMes = m => mesCurto(m) + ' ' + m.slice(0, 4);
  // com um mês escolhido as setas andam por meses, com um ano andam por anos; em «Tudo» a esquerda vai ao mês mais recente e a direita ao primeiro mês seguinte
  function vizinhoPeriodo(d) {
    if (!S.mes && !S.ano) { const ja = mesesDe(S.rows), v = d < 0 ? ja[ja.length - 1] : mesesDe(S.fut)[0]; return v ? { mes: v, ano: '' } : null; }
    const ms = mesesComDados();
    const lista = S.mes ? ms : anosEscolha(), x = S.mes || S.ano;
    const v = d < 0 ? lista.filter(k => k < x).pop() : lista.find(k => k > x);
    return v ? (S.mes ? { mes: v, ano: '' } : { mes: '', ano: v }) : null;
  }
  function drawPeriodo() {
    $('per-txt').textContent = S.mes ? nomeMes(S.mes) : S.ano ? 'Ano ' + S.ano : 'Tudo';
    $('per').setAttribute('aria-label', 'Período: ' + (S.mes ? mesLongo(S.mes) : S.ano ? 'ano ' + S.ano : 'tudo') + '. Escolher outro');
    for (const [id, d, nome] of [['per-ant', -1, 'anterior'], ['per-seg', 1, 'seguinte']]) {
      const v = vizinhoPeriodo(d), b = $(id); b.disabled = !v;
      b.setAttribute('aria-label', v ? (v.mes ? 'Ver ' + mesLongo(v.mes) : 'Ver o ano ' + v.ano) : 'Sem período ' + nome);
    }
  }
  let PE_ANO = '';
  function peDesenha() {
    const ms = new Set(mesesComDados()), anos = anosEscolha(), i = anos.indexOf(PE_ANO), mA = isoDia(new Date()).slice(0, 7);
    $('pe-ano').textContent = PE_ANO; $('pe-ant').disabled = i <= 0; $('pe-seg').disabled = i < 0 || i >= anos.length - 1;
    const marca = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
    marca($('pe-tudo'), !S.mes && !S.ano); marca($('pe-todo'), !S.mes && S.ano === PE_ANO); $('pe-todo').textContent = 'Ano todo de ' + PE_ANO;
    $('pe-g').replaceChildren(...MES.map((nome, n) => {
      const k = PE_ANO + '-' + String(n + 1).padStart(2, '0'), b = el('button', 'pe-m', nome[0].toUpperCase() + nome.slice(1)); b.type = 'button';
      marca(b, S.mes === k); b.disabled = !ms.has(k) && k < mA;
      if (!ms.has(k)) { b.title = 'Sem movimentos'; b.classList.add('vazio'); b.setAttribute('aria-label', nome + ', sem movimentos'); }
      b.onclick = () => escolhePeriodo({ mes: k, ano: '' }); return b;
    }));
  }
  function escolhePeriodo(p) { fechar('sh-per'); set(p); }
  function mudaPeriodo(d) { const v = vizinhoPeriodo(d); if (v) set(v); }

  // Receitas e despesas dia a dia (acumuladas) no mês escolhido ou no mais recente
  let MES_LINHAS = '';
  function drawBars() {
    const box = $('barras'), tip = $('tip');
    if (!box.clientWidth) { box.dataset.pendente = '1'; return; }
    box.dataset.pendente = ''; box.dataset.w = String(box.clientWidth);
    box.querySelectorAll('svg').forEach(n => n.remove());
    const meses = [...new Set(rowsNav().filter(r => !S.ano || r.mes.slice(0, 4) === S.ano).map(r => r.mes))].sort();
    let k = S.mes || (meses.includes(MES_LINHAS) ? MES_LINHAS : mesPadrao(meses)); if (!k) { $('ml-mes').textContent = 'Sem movimentos'; $('ml-tot').textContent = ''; $('ml-ant').disabled = $('ml-seg').disabled = true; return; } MES_LINHAS = k;
    const iM = meses.indexOf(k);
    $('ml-mes').textContent = mesLongo(k)[0].toUpperCase() + mesLongo(k).slice(1);
    $('ml-ant').disabled = iM <= 0; $('ml-seg').disabled = iM < 0 || iM >= meses.length - 1;
    const [yy, mm] = k.split('-').map(Number), dim = new Date(yy, mm, 0).getDate(), hj = hoje();
    const ultimo = hj.slice(0, 7) === k ? +hj.slice(8) : dim;
    const rows = rowsVis().filter(r => r.mes === k && r.tipo !== 'Transferência' && (!S.conta || r.conta === S.conta));
    const pd = d3.rollup(rows, v => ({ rc: d3.sum(v, r => r.tipo === 'Receita' ? r.montante : 0), d: -d3.sum(v, r => r.tipo === 'Despesa' ? r.montante : 0) }), r => +r.data.slice(8));
    // começa no "dia 0" com 0 €, para as linhas subirem em vez de aparecerem como uma barra no início do mês
    const dias = [{ d: 0, rc: 0, dp: 0, dRc: 0, dDp: 0 }]; let ar = 0, ad = 0;
    for (let d = 1; d <= ultimo; d++) { const o = pd.get(d) || { rc: 0, d: 0 }; ar += o.rc; ad += o.d; dias.push({ d, rc: ar, dp: ad, dRc: o.rc, dDp: o.d }); }
    // o mês anterior, a tracejado, para comparares o ritmo
    const kA = prevMes(k), dimA = new Date(+kA.slice(0, 4), +kA.slice(5, 7), 0).getDate();
    const rowsA = rowsVis().filter(r => r.mes === kA && r.tipo !== 'Transferência' && (!S.conta || r.conta === S.conta));
    let ant = null;
    if (rowsA.length) {
      const pa = d3.rollup(rowsA, v => ({ rc: d3.sum(v, r => r.tipo === 'Receita' ? r.montante : 0), d: -d3.sum(v, r => r.tipo === 'Despesa' ? r.montante : 0) }), r => +r.data.slice(8));
      ant = [{ d: 0, rc: 0, dp: 0 }]; let a1 = 0, a2 = 0;
      for (let d = 1; d <= dim; d++) { if (d <= dimA) { const o = pa.get(d) || { rc: 0, d: 0 }; a1 += o.rc; a2 += o.d; } ant.push({ d, rc: a1, dp: a2 }); }
    }
    const W = Math.max(240, box.clientWidth), H = 220, mt = 12, mb = 24;
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Receitas e despesas acumuladas dia a dia em ' + mesLongo(k) + ': receitas ' + eur(ar) + ', despesas ' + eur(ad));
    const y = d3.scaleLinear().domain([0, Math.max(ar, ad, ant ? Math.max(ant[ant.length - 1].rc, ant[ant.length - 1].dp) : 0) || 1]).nice().range([H - mb, mt]);
    const gy = svg.append('g').attr('class', 'grid'), ticks = y.ticks(4);
    const tt = gy.selectAll('text').data(ticks).join('text').attr('y', d => y(d)).attr('dy', '0.32em').text(d => k0(d) + ' €');
    let ml = 0; tt.each(function () { ml = Math.max(ml, this.getComputedTextLength()); }); ml = Math.ceil(ml) + 10;
    tt.attr('x', ml - 8).attr('text-anchor', 'end');
    gy.selectAll('line').data(ticks).join('line').attr('x1', ml).attr('x2', W).attr('y1', d => y(d)).attr('y2', d => y(d)).attr('stroke-dasharray', d => d ? '2 4' : null);
    const x = d3.scaleLinear().domain([0, dim]).range([ml + 4, W - 6]);
    const marcas = [1, 5, 10, 15, 20, 25, dim].filter((v, i, a) => a.indexOf(v) === i && (v === dim || dim - v > 2));
    svg.append('g').selectAll('text').data(marcas).join('text').attr('x', d => x(d)).attr('y', H - 6).attr('text-anchor', 'middle').style('font-size', '12px').style('fill', 'var(--muted)').text(d => d);
    const linha = key => d3.line().x(d => x(d.d)).y(d => y(d[key])).curve(d3.curveMonotoneX);
    const area = key => d3.area().x(d => x(d.d)).y0(H - mb).y1(d => y(d[key])).curve(d3.curveMonotoneX);
    const defs = svg.append('defs');
    if (ant) [['rc', 'var(--pos)'], ['dp', 'var(--neg)']].forEach(([key, cor]) => svg.append('path').datum(ant).attr('d', linha(key)).attr('fill', 'none').style('stroke', cor).attr('stroke-width', 1.5).attr('stroke-dasharray', '4 4').style('opacity', .45));
    [['rc', 'var(--pos)'], ['dp', 'var(--neg)']].forEach(([key, cor]) => {
      const gr = defs.append('linearGradient').attr('id', 'ga-' + key).attr('x1', 0).attr('y1', 0).attr('x2', 0).attr('y2', 1);
      gr.append('stop').attr('offset', 0).style('stop-color', cor).style('stop-opacity', .22); gr.append('stop').attr('offset', 1).style('stop-color', cor).style('stop-opacity', 0);
      svg.append('path').datum(dias).attr('d', area(key)).attr('fill', 'url(#ga-' + key + ')');
      const pth = svg.append('path').datum(dias).attr('d', linha(key)).attr('fill', 'none').style('stroke', cor).attr('stroke-width', 2.5).attr('stroke-linecap', 'round');
      if (!reduce && !drawnBars) { const L = pth.node().getTotalLength(); pth.attr('stroke-dasharray', L + ' ' + L).attr('stroke-dashoffset', L).transition().duration(900).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0); }
    });
    // ponto no último dia, para se ver onde está o mês agora
    const fim = dias[dias.length - 1];
    if (fim.d) [['rc', 'var(--pos)'], ['dp', 'var(--neg)']].forEach(([key, cor]) => svg.append('circle').attr('cx', x(fim.d)).attr('cy', y(fim[key])).attr('r', 3.5).style('fill', cor).style('stroke', 'var(--panel)').attr('stroke-width', 1.5));
    const guia = svg.append('line').attr('y1', mt).attr('y2', H - mb).style('stroke', 'var(--line)').attr('stroke-width', 1).style('opacity', 0);
    const pR = svg.append('circle').attr('r', 4.5).style('fill', 'var(--pos)').style('opacity', 0), pD = svg.append('circle').attr('r', 4.5).style('fill', 'var(--neg)').style('opacity', 0);
    const mostra = e => {
      const [px] = d3.pointer(e, svg.node()); const d = dias[Math.max(1, Math.min(dias.length - 1, Math.round(x.invert(px))))]; if (!d) return;
      guia.attr('x1', x(d.d)).attr('x2', x(d.d)).style('opacity', 1); pR.attr('cx', x(d.d)).attr('cy', y(d.rc)).style('opacity', 1); pD.attr('cx', x(d.d)).attr('cy', y(d.dp)).style('opacity', 1);
      tip.hidden = false;
      tip.replaceChildren(el('b', null, d.d + ' de ' + MES[mm - 1]), el('div', null, 'Receitas até aqui  ' + eur(d.rc) + (d.dRc ? ' (+' + eur(d.dRc) + ' neste dia)' : '')), el('div', null, 'Despesas até aqui  ' + eur(d.dp) + (d.dDp ? ' (' + eur(d.dDp) + ' neste dia)' : '')), el('div', null, 'Saldo  ' + eur(d.rc - d.dp)));
      const tw = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(box.clientWidth - tw, x(d.d) - tw / 2)) + 'px'; tip.style.top = '0px';
    };
    svg.append('rect').attr('x', ml).attr('y', mt).attr('width', W - ml).attr('height', H - mb - mt).attr('fill', 'transparent').style('cursor', 'crosshair')
      .on('pointermove pointerdown', mostra).on('pointerleave', () => { tip.hidden = true; guia.style('opacity', 0); pR.style('opacity', 0); pD.style('opacity', 0); });
    $('ml-tot').replaceChildren('Entraram ', el('b', 'pv-bom', eur(ar)), ' · saíram ', el('b', 'pv-mau', eur(ad)), ' · ', el('b', ar - ad >= 0 ? 'pv-bom' : 'pv-mau', (ar - ad >= 0 ? 'sobraram ' : 'faltaram ') + eur(Math.abs(ar - ad))));
    $('ml-leg-ant').hidden = !ant;
    drawnBars = true;
  }
  const k0 = v => PRIV ? '•' : Math.abs(v) >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + 'k' : String(Math.round(v));
  const mudaMesLinhas = d => { const meses = [...new Set(rowsNav().filter(r => !S.ano || r.mes.slice(0, 4) === S.ano).map(r => r.mes))].sort(); const i = meses.indexOf(MES_LINHAS) + d; if (meses[i]) { if (S.mes) set({ mes: meses[i] }); else { MES_LINHAS = meses[i]; drawBars(); } } };


  // Gastos por hashtag (as hashtags que vêm do ficheiro do MoneyStats)
  // Gastos por hashtag (opção B): ranking com seleção e barra de soma
  let SOMA = (() => { try { return JSON.parse(store.get('saldo.soma') || '[]'); } catch (e) { return []; } })();
  let verTodas = false;
  const guardaSel = () => store.set('saldo.soma', JSON.stringify(SOMA));
  const rowsPeriodoT = () => memo('periodoT', () => rowsVis().filter(r => (!S.conta || r.conta === S.conta) && (!S.mes || r.mes === S.mes) && (!S.ano || r.mes.slice(0, 4) === S.ano)));
  const rowsPeriodo = () => memo('periodo', () => rowsPeriodoT().filter(r => r.tipo !== 'Transferência'));
  // soma das despesas com qualquer uma das hashtags (cada movimento conta uma vez)
  function somaTags(tags, rows) {
    const sel = rows.filter(r => r.tipo === 'Despesa' && (r.ftags || []).some(t => tags.includes(t)));
    const rec = rows.filter(r => r.tipo === 'Receita' && (r.ftags || []).some(t => tags.includes(t)));
    return { total: -d3.sum(sel, r => r.montante), n: sel.length, rec: d3.sum(rec, r => r.montante), nRec: rec.length };
  }
  // Hashtags com transferências entre contas tuas (ex.: pagar o cartão de crédito): conta-se como o MoneyStats,
  // o que entrou, o que saiu e o total. As transferências nunca entram no total das despesas
  const temTransf = tags => memo('tt:' + tags.join('\u0001'), () => rowsVis().some(r => r.tipo === 'Transferência' && (r.ftags || []).some(t => tags.includes(t))));
  function movTags(tags, rows) {
    const sel = rows.filter(r => (r.ftags || []).some(t => tags.includes(t)));
    const ent = d3.sum(sel, r => r.montante > 0 ? r.montante : 0), sai = -d3.sum(sel, r => r.montante < 0 ? r.montante : 0);
    return { ent, sai, net: Math.round((ent - sai) * 100) / 100, nMov: sel.length };
  }
  // Valor de uma soma guardada: o que entrou, o que se gastou ou, com transferências, o total como no MoneyStats. rows tem de incluir as transferências
  function valorSoma(tags, rows) {
    const x = somaTags(tags, rows);
    if (temTransf(tags)) { const mv = movTags(tags, rows); return { ...x, ...mv, modo: 'mov', v: mv.net, saiu: mv.sai }; }
    const modo = x.rec > 0 && x.rec >= x.total ? 'rec' : 'gasto';
    return { ...x, modo, v: modo === 'rec' ? x.rec : x.total, saiu: x.total };
  }
  function drawGroups() {
    const rows = rowsPeriodo(), desp = rows.filter(r => r.tipo === 'Despesa'), tot = -d3.sum(desp, r => r.montante), m = new Map();
    for (const r of desp) for (const t of (r.ftags && r.ftags.length ? r.ftags : ['Sem hashtag'])) m.set(t, (m.get(t) || 0) - r.montante);
    const gs = [...m].map(([nome, total]) => ({ nome, total })).filter(x => x.total > 0).sort((a, b) => b.total - a.total);
    const max = gs.length ? gs[0].total : 1;
    const toggle = t => { SOMA = SOMA.includes(t) ? SOMA.filter(x => x !== t) : SOMA.concat(t); guardaSel(); drawGroups(); };
    if (!gs.length) { $('gtiles').replaceChildren(el('p', 'empty', 'Sem despesas neste período.')); }
    else {
      const vis = verTodas ? gs : gs.slice(0, 8);
      const linhas = vis.map((r, i) => {
        const on = SOMA.includes(r.nome), sem = r.nome === 'Sem hashtag';
        const b = el('button', 'hrow' + (on ? ' on' : '')); b.type = 'button';
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (sem) b.disabled = true; else b.onclick = () => toggle(r.nome);
        const ck = el('span', 'hck', on ? '✓' : ''), mid = el('span', 'hmid'), top = el('span', 'htop');
        top.append(el('span', 'hn', sem ? r.nome : '#' + r.nome), el('span', 'hv', eur(r.total)));
        const tr = el('span', 'htr'), fill = el('span', 'hfill'); fill.style.width = Math.max(2, Math.round(r.total / max * 100)) + '%'; tr.append(fill);
        mid.append(top, tr, el('span', 'hp', (tot ? Math.round(r.total / tot * 100) : 0) + '% das despesas'));
        b.append(sem ? el('span', 'hck vazio', '') : ck, mid);
        return b;
      });
      if (gs.length > 8) { const mais = el('button', 'link hmais', verTodas ? 'Mostrar menos' : 'Ver todas as ' + gs.length + ' hashtags'); mais.type = 'button'; mais.onclick = () => { verTodas = !verTodas; drawGroups(); }; linhas.push(mais); }
      $('gtiles').replaceChildren(...linhas);
    }
    // barra da soma
    const bar = $('hsoma'), sel = SOMA.filter(t => m.has(t) || rowsVis().some(r => (r.ftags || []).includes(t)));
    if (!sel.length) { bar.replaceChildren(el('div', 'hs-n', 'Toca nas hashtags para somar')); bar.classList.remove('on'); }
    else {
      const r = somaTags(sel, rows), info = el('div', 'hs-info');
      info.append(el('div', 'hs-v', eur(r.total)), el('div', 'hs-n', r.n + (r.n === 1 ? ' movimento · ' : ' movimentos · ') + (tot ? Math.round(r.total / tot * 100) : 0) + '% das despesas'), el('div', 'hs-t', sel.map(t => '#' + t).join(' + ')));
      const acts = el('div', 'hs-acts');
      const bt = (txt, fn, cls) => { const x = el('button', cls || 'hs-b', txt); x.type = 'button'; x.onclick = fn; return x; };
      acts.append(bt('Guardar', () => abrirSoma(null, sel)),
        bt('Ver', () => { set({ multi: sel.slice(), tag: '', lista: '' }); irPara('movimentos'); }),
        bt('×', () => { SOMA = []; guardaSel(); drawGroups(); }, 'hs-b leve hs-x')); acts.lastChild.setAttribute('aria-label', 'Limpar a seleção');
      bar.replaceChildren(info, acts); bar.classList.add('on');
    }
    const fg = $('filtroGrupo');
    if (S.multi.length) { const bt = el('button', 'filter', S.multi.map(t => '#' + t).join(' + ') + '  ×'); bt.type = 'button'; bt.onclick = () => set({ multi: [], tag: '' }); fg.replaceChildren(bt); }
    else if (!S.tag) fg.replaceChildren(el('span', 'hint', 'Todas as hashtags'));
    else { const bt = el('button', 'filter', '#' + S.tag + '  ×'); bt.type = 'button'; bt.onclick = () => set({ tag: '', categoria: '' }); fg.replaceChildren(bt); }
  }

  // Conta ligada a uma soma: a escolhida em Editar ou, se nunca se escolheu, a única conta cujo nome está no nome ou nas hashtags da soma
  const PAL_SOMA = new Set(['prestacao', 'prestacoes', 'pagamento', 'cartao', 'credito', 'conta', 'contas', 'cc', 'de', 'do', 'da', 'e']);
  const palSoma = t => [...palavras(t)].filter(w => w.length > 1 && !PAL_SOMA.has(w));
  function contaAuto(sm) {
    const ws = new Set(palSoma(sm.nome + ' ' + (sm.tags || []).join(' '))); if (!ws.size) return null;
    let melhor = null, pts = 0, empate = false;
    for (const c of contas()) {
      const cw = palSoma(c.conta); if (!cw.length || !cw.every(w => ws.has(w))) continue;
      if (cw.length > pts) { melhor = c; pts = cw.length; empate = false; } else if (cw.length === pts) empate = true;
    }
    return empate ? null : melhor;
  }
  const contaDaSoma = sm => 'conta' in sm ? (sm.conta ? contas().find(c => c.conta === sm.conta) || null : null) : contaAuto(sm);

  // Somas guardadas: cartões com seleções de hashtags
  function drawSoma() {
    const rows = rowsPeriodo(), tot = -d3.sum(rows.filter(r => r.tipo === 'Despesa'), r => r.montante), totRec = d3.sum(rows.filter(r => r.tipo === 'Receita'), r => r.montante), somas = M.somas || [];
    const bOrd = $('ordenar-somas'); bOrd.hidden = somas.length < 2; if (somas.length < 2) ORD_SOMAS = false;
    bOrd.textContent = ORD_SOMAS ? 'Feito' : 'Ordenar'; bOrd.setAttribute('aria-pressed', String(ORD_SOMAS));
    $('somas-lista').classList.toggle('a-ordenar', ORD_SOMAS);
    if (!somas.length) { $('somas-lista').replaceChildren(el('p', 'empty', 'Ainda não tens somas guardadas. Escolhe hashtags no cartão de cima e toca em Guardar.')); return; }
    $('somas-lista').replaceChildren(...somas.map((sm, i) => {
      const r = valorSoma(sm.tags, rowsPeriodoT()), c = el('div', 'scard');
      const top = el('div', 'sc-top'); top.append(el('div', 'sc-nome', sm.nome));
      const ed = el('button', 'link', 'Editar'); ed.type = 'button'; ed.onclick = () => abrirSoma(sm); top.append(ed);
      const ver = el('button', 'link', 'Ver movimentos'); ver.type = 'button'; ver.onclick = () => { set({ multi: sm.tags.slice(), tag: '', lista: '' }); irPara('movimentos'); };
      const tags = el('div', 'sc-tags'); tags.append(...sm.tags.map(t => el('span', 'sc-tag', '#' + t)));
      // hashtags de receitas (ex.: #Salário) mostram o que entrou, a verde
      const ehRec = r.modo === 'rec', ehMov = r.modo === 'mov';
      const v = ehMov ? el('div', 'sc-v' + (r.v > 0 ? ' pos' : r.v < 0 ? ' neg' : ''), (r.v > 0 ? '+' : '') + eur(r.v)) : el('div', 'sc-v' + (ehRec ? ' pos' : ''), (ehRec ? '+' : '') + eur(r.v));
      const sub = ehRec ? r.nRec + (r.nRec === 1 ? ' movimento · ' : ' movimentos · ') + (totRec ? Math.round(r.rec / totRec * 100) : 0) + '% das receitas'
        : ehMov ? r.nMov + (r.nMov === 1 ? ' movimento' : ' movimentos') + ' · com transferências'
        : r.n + (r.n === 1 ? ' movimento · ' : ' movimentos · ') + (tot ? Math.round(r.total / tot * 100) : 0) + '% das despesas';
      const foot = el('div', 'sc-foot'); foot.append(el('span', 'sc-sub', sub), ver);
      const extra = ehMov ? 'Entrou +' + eur(r.ent) + ' · Saiu ' + eur(r.sai) : ehRec ? (r.total > 0 ? 'Despesas: ' + eur(r.total) : '') : (r.rec > 0 ? 'Receitas: +' + eur(r.rec) : '');
      const blocos = [top, v, el('div', 'sc-sub', ehRec ? 'Recebido' : ehMov ? 'Total' : 'Gasto'), ...(extra ? [el('div', 'sc-sub', extra)] : [])];
      // 1. Orçamento por mês
      if (!ehRec && sm.limite > 0) {
        const nM = nMesesPeriodo(), lim = sm.limite * nM, fr = lim ? r.saiu / lim : 0;
        const cor = fr >= 1 ? 'var(--neg)' : fr >= 0.8 ? '#FF9F0A' : 'var(--pos)';
        const tr = el('div', 'sc-orc'), f = el('i'); f.style.width = Math.min(100, fr * 100) + '%'; f.style.background = cor; tr.append(f);
        tr.setAttribute('role', 'img'); tr.setAttribute('aria-label', (ehMov ? 'Saiu ' : 'Gasto ') + eur(r.saiu) + ' de ' + eur(lim));
        const txt = fr >= 1 ? 'Passou ' + eur(r.saiu - lim) + ' do limite de ' + eur(lim) : 'Faltam ' + eur(lim - r.saiu) + ' de ' + eur(lim);
        const t = el('div', 'sc-orc-t', txt + (nM > 1 ? ' (' + nM + ' meses)' : '')); t.style.color = fr >= 1 ? 'var(--neg)' : '';
        blocos.push(tr, t);
      }
      // 4. Comparar com o mês anterior
      const cmp = comparaMes(sm.tags, r.modo);
      if (cmp) blocos.push(cmp);
      // saldo da conta ligada (tocar abre a conta para acertar o saldo)
      const ct = contaDaSoma(sm);
      if (ct) {
        const sb = el('button', 'sc-saldo'); sb.type = 'button'; sb.setAttribute('aria-label', 'Saldo de ' + ct.conta + ': ' + eur(ct.saldo) + '. Tocar para acertar');
        const lb = el('span', 'sc-saldo-l'); lb.append(el('span', null, 'Saldo · ' + ct.conta)); if (ct.limite > 0) lb.append(el('small', null, 'Disponível ' + eur(ct.disponivel)));
        sb.append(lb, el('b', ct.saldo < 0 ? 'neg' : '', eur(ct.saldo)));
        sb.onclick = () => abrirAcerto(ct);
        blocos.push(sb);
      }
      c.append(...blocos, tags, foot);
      c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', sm.nome + ': ver o valor de cada mês');
      c.onclick = e => { if (!ORD_SOMAS && !e.target.closest('button')) abrirSomaMeses(sm); };
      c.onkeydown = e => { if (!ORD_SOMAS && (e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); abrirSomaMeses(sm); } };
      c.dataset.id = sm.id;
      if (ORD_SOMAS) {
        c.removeAttribute('role'); c.tabIndex = -1;
        const bar = el('div', 'so-bar');
        const bt = (txt, lab, fn, off) => { const b = el('button', null, txt); b.type = 'button'; b.setAttribute('aria-label', lab + ' ' + sm.nome); b.disabled = !!off; b.onclick = fn; return b; };
        const arr = el('button', 'so-drag', '⋮⋮'); arr.type = 'button'; arr.setAttribute('aria-label', 'Arrastar ' + sm.nome);
        bar.append(arr, bt('↑', 'Subir', () => moveSoma(i, i - 1), i === 0), bt('↓', 'Descer', () => moveSoma(i, i + 1), i === somas.length - 1));
        c.prepend(bar); arrastaSoma(arr, c);
      }
      return c;
    }));
  }
  var ORD_SOMAS = false, ORD_MUDOU = false;
  function moveSoma(a, b) {
    const l = M.somas; if (!l || b < 0 || b >= l.length) return;
    l.splice(b, 0, l.splice(a, 1)[0]); ORD_MUDOU = true; drawSoma();
    const alvo = $('somas-lista').children[b]; const f = alvo && alvo.querySelectorAll('.so-bar button')[b > a ? 2 : 1]; if (f && !f.disabled) f.focus();
  }
  function arrastaSoma(handle, card) {
    // Os eventos vão para a janela: mover o cartão no DOM faz perder a captura do dedo
    const pg = document.querySelector('main.ios'), lista = $('somas-lista'); let timer = null;
    const mexe = ev => {
      ev.preventDefault();
      const h = pg.clientHeight, y = ev.clientY; clearInterval(timer);
      if (y < 110) timer = setInterval(() => { pg.scrollTop -= 12; }, 16); else if (y > h - 140) timer = setInterval(() => { pg.scrollTop += 12; }, 16);
      const alvo = document.elementsFromPoint(ev.clientX, ev.clientY).map(x => x.closest && x.closest('.scard')).find(x => x && x !== card && x.parentNode === lista);
      if (!alvo) return;
      const fil = [...lista.children], a = fil.indexOf(card), b = fil.indexOf(alvo);
      lista.insertBefore(card, a < b ? alvo.nextSibling : alvo);
    };
    const fim = () => {
      window.removeEventListener('pointermove', mexe); window.removeEventListener('pointerup', fim); window.removeEventListener('pointercancel', fim);
      clearInterval(timer); card.classList.remove('a-arrastar');
      const ids = [...lista.children].map(x => x.dataset.id), antes = (M.somas || []).map(x => x.id).join();
      M.somas.sort((x, y) => ids.indexOf(x.id) - ids.indexOf(y.id));
      if (M.somas.map(x => x.id).join() !== antes) ORD_MUDOU = true;
      drawSoma();
    };
    handle.addEventListener('pointerdown', ev => {
      ev.preventDefault(); ev.stopPropagation(); card.classList.add('a-arrastar');
      window.addEventListener('pointermove', mexe, { passive: false }); window.addEventListener('pointerup', fim); window.addEventListener('pointercancel', fim);
    });
  }

  const prevMes = k => { let [y, m] = k.split('-').map(Number); m--; if (!m) { m = 12; y--; } return y + '-' + String(m).padStart(2, '0'); };
  function mesRef() { return memo('mesRef', mesRefCalc); }
  function mesRefCalc() {
    if (S.mes) return S.mes;
    return mesPadrao([...new Set(rowsVis().filter(r => !S.ano || r.mes.slice(0, 4) === S.ano).map(r => r.mes))].sort());
  }
  function nMesesPeriodo() { return memo('nMeses', nMesesCalc); }
  function nMesesCalc() {
    if (S.mes) return 1;
    return Math.max(1, new Set(rowsVis().filter(r => !S.ano || r.mes.slice(0, 4) === S.ano).map(r => r.mes)).size);
  }
  function comparaMes(tags, modo) {
    const k = mesRef(); if (!k) return null;
    const ant = prevMes(k), pm = memo('porMes', () => d3.group(rowsVis().filter(r => !S.conta || r.conta === S.conta), r => r.mes)), ehRec = modo === 'rec', ehMov = modo === 'mov';
    const val = mes => { const x = valorSoma(tags, pm.get(mes) || []); return ehRec ? x.rec : ehMov ? x.net : x.total; };
    const a = val(k), b = val(ant); if (!a && !b) return null;
    const d = a - b, nomeAnt = MES[+ant.slice(5, 7) - 1], nomeK = MES[+k.slice(5, 7) - 1];
    const bom = ehRec ? d >= 0 : d <= 0;
    const e = el('div', 'sc-cmp ' + (Math.abs(d) < 0.005 || ehMov ? 'igual' : bom ? 'bom' : 'mau'));
    e.textContent = Math.abs(d) < 0.005 ? '= igual a ' + nomeAnt : (d > 0 ? '▲ ' : '▼ ') + eur(Math.abs(d)) + ' em ' + nomeK + ' face a ' + nomeAnt;
    return e;
  }

  // Valor de cada mês de uma soma guardada (segue o ano e a conta do topo, ignora o mês)
  function abrirSomaMeses(sm) {
    const comT = rowsTodas().filter(r => (!S.conta || r.conta === S.conta) && (!S.ano || r.mes.slice(0, 4) === S.ano) && (r.ftags || []).some(t => sm.tags.includes(t)));
    if (temTransf(sm.tags)) return mesesMov(sm, comT);
    const rows = comT.filter(r => r.tipo !== 'Transferência');
    const m = new Map();
    for (const r of rows) { const o = m.get(r.mes) || { d: 0, rc: 0, n: 0 }; if (r.tipo === 'Despesa') o.d -= r.montante; else if (r.tipo === 'Receita') o.rc += r.montante; o.n++; m.set(r.mes, o); }
    const totD = d3.sum([...m.values()], o => o.d), totR = d3.sum([...m.values()], o => o.rc), ehRec = totR > 0 && totR >= totD;
    // todos os meses do período, mesmo sem movimentos
    const todos = [...new Set(rowsTodas().map(r => r.mes))].filter(x => !S.ano || x.slice(0, 4) === S.ano).sort();
    let meses = todos;
    if (m.size) { const ks = [...m.keys()].sort(); const mA = hoje().slice(0, 7), fim = ks[ks.length - 1]; meses = todos.filter(x => x >= ks[0] && (x <= mA || x <= fim)); }
    const val = k => { const o = m.get(k); return o ? (ehRec ? o.rc : o.d) : 0; };
    const max = d3.max(meses, val) || 1, comV = meses.filter(k => val(k) > 0);
    const varios = new Set(meses.map(k => k.slice(0, 4))).size > 1;
    const nomeM = k => { const n = MES[+k.slice(5, 7) - 1]; return n[0].toUpperCase() + n.slice(1) + (varios || !S.ano ? ' ' + k.slice(0, 4) : ''); };
    $('sm-title').textContent = sm.nome;
    $('sm-sub').textContent = sm.tags.map(t => '#' + t).join(' + ') + ' · ' + (S.conta || 'todas as contas') + ' · ' + (S.ano || 'todos os anos');
    const tot = ehRec ? totR : totD, media = comV.length ? tot / meses.length : 0, topo = comV.slice().sort((a, b) => val(b) - val(a))[0];
    const st = (lab, v, cls) => { const d = el('div', 'sm-st'); d.append(el('span', 'sm-l', lab), el('b', cls || '', v)); return d; };
    // o que entrou com estas hashtags (ex.: reembolsos), ao lado do que se gastou
    const comEntrou = !ehRec && totR > 0;
    $('sm-resumo').classList.toggle('com-entrou', comEntrou);
    $('sm-resumo').replaceChildren(st(ehRec ? 'Recebido' : 'Gasto no total', (ehRec ? '+' : '') + eur(tot), ehRec ? 'pos' : ''), ...(comEntrou ? [st('Entrou', '+' + eur(totR), 'pos')] : []), st('Média por mês', eur(media)), st(topo ? 'Mais alto · ' + MES3[+topo.slice(5, 7) - 1] : 'Mês mais alto', topo ? eur(val(topo)) : '—'));
    if (!meses.length) { $('sm-meses').replaceChildren(el('p', 'empty', 'Sem movimentos neste período.')); abrir('sh-somames'); return; }
    $('sm-meses').replaceChildren(...meses.map(k => {
      const v = val(k), o = m.get(k), b = el('button', 'sm-row' + (v ? '' : ' zero')); b.type = 'button';
      // valor do mês e diferença face ao mês anterior (▲ mais / ▼ menos)
      const ant = val(prevMes(k)), dif = v - ant, temAnt = m.has(prevMes(k)) || ant;
      const vBox = el('span', 'sm-vbox'); vBox.append(el('span', 'sm-v' + (ehRec && v ? ' pos' : ''), v ? (ehRec ? '+' : '') + eur(v) : '—'));
      if (temAnt && Math.abs(dif) >= 0.005) { const bom = ehRec ? dif > 0 : dif < 0; vBox.append(el('span', 'sm-dif ' + (bom ? 'bom' : 'mau'), (dif > 0 ? '▲ ' : '▼ ') + eur(Math.abs(dif)))); }
      const atual = k === hoje().slice(0, 7);
      const topL = el('span', 'sm-top'); topL.append(el('span', 'sm-mes', nomeM(k) + (atual ? ' · até hoje' : '')), vBox);
      const tr = el('span', 'htr'), f = el('span', 'hfill'); f.style.width = (v ? Math.max(2, v / max * 100) : 0) + '%'; f.style.background = ehRec ? 'var(--pos)' : 'var(--ac)'; tr.append(f);
      const pe = el('span', 'hp sm-pe'); pe.append(el('span', null, (o ? o.n + (o.n === 1 ? ' movimento' : ' movimentos') : 'Sem movimentos') + (temAnt && Math.abs(dif) >= 0.005 ? ' · ' + (dif > 0 ? 'mais' : 'menos') + ' do que em ' + MES[+prevMes(k).slice(5, 7) - 1] : '')));
      if (comEntrou && o && o.rc > 0) pe.append(el('span', 'sm-entrou', '+' + eur(o.rc) + ' entrou'));
      b.append(topL, tr, pe);
      b.onclick = () => { fechar('sh-somames'); set({ mes: k, ano: k.slice(0, 4), multi: sm.tags.slice(), tag: '', lista: '' }); irPara('movimentos'); };
      return b;
    }));
    desenhaComerciantesSoma(sm, rows);
    abrir('sh-somames');
  }
  // Com transferências: como o relatório de lucros e perdas do MoneyStats, um mês por linha com o que entrou, o que saiu e o total
  function mesesMov(sm, rows) {
    const assina = v => (v > 0 ? '+' : '') + eur(v), cls = v => v > 0.005 ? 'pos' : v < -0.005 ? 'neg' : 'smc-nada';
    const t = movTags(sm.tags, rows), por = d3.group(rows, r => r.mes), meses = [...por.keys()].sort();
    const varios = new Set(meses.map(k => k.slice(0, 4))).size > 1;
    const nomeM = k => { const n = varios ? MES3[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4) : MES[+k.slice(5, 7) - 1]; return n[0].toUpperCase() + n.slice(1); };
    $('sm-title').textContent = sm.nome;
    $('sm-sub').textContent = sm.tags.map(x => '#' + x).join(' + ') + ' · ' + (S.conta || 'todas as contas') + ' · ' + (S.ano || 'todos os anos') + ' · inclui transferências entre as tuas contas';
    const st = (lab, v, c) => { const d = el('div', 'sm-st'); d.append(el('span', 'sm-l', lab), el('b', c || '', v)); return d; };
    $('sm-resumo').classList.remove('com-entrou');
    $('sm-resumo').replaceChildren(st('Total', assina(t.net), cls(t.net) === 'smc-nada' ? '' : cls(t.net)), st('Entrou', '+' + eur(t.ent), 'pos'), st('Saiu', eur(t.sai)));
    desenhaComerciantesSoma(sm, []);
    if (!meses.length) { $('sm-meses').replaceChildren(el('p', 'empty', 'Sem movimentos neste período.')); abrir('sh-somames'); return; }
    const td = (x, c) => el('td', c || '', x);
    const tb = el('table', 'smc-t smc-t4'), th = el('tr'); th.append(el('th', '', 'Mês'), el('th', '', 'Entrou'), el('th', '', 'Saiu'), el('th', '', 'Total')); tb.append(th);
    for (const k of meses) {
      const o = movTags(sm.tags, por.get(k)), tr = el('tr');
      tr.append(td(nomeM(k)), o.ent > 0 ? td('+' + eur(o.ent), 'pos') : td('—', 'smc-nada'), o.sai > 0 ? td(eur(o.sai)) : td('—', 'smc-nada'), td(assina(o.net), cls(o.net)));
      tr.tabIndex = 0; tr.setAttribute('role', 'link'); tr.setAttribute('aria-label', nomeM(k) + ': entrou ' + eur(o.ent) + ', saiu ' + eur(o.sai) + ', total ' + eur(o.net));
      const ir = () => { fechar('sh-somames'); set({ mes: k, ano: k.slice(0, 4), multi: sm.tags.slice(), tag: '', lista: '' }); irPara('movimentos'); };
      tr.onclick = ir; tr.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } };
      tb.append(tr);
    }
    const tt = el('tr', 'smc-tot'); tt.append(td('Total'), td('+' + eur(t.ent), 'pos'), td(eur(t.sai)), td(assina(t.net), cls(t.net))); tb.append(tt);
    const box = el('div', 'smc'); box.append(tb);
    $('sm-meses').replaceChildren(box);
    abrir('sh-somames');
  }
  // Por comerciante: uma tabela por comerciante (ordem alfabética), com o que saiu e o que entrou em cada mês
  function desenhaComerciantesSoma(sm, rows) {
    const box = $('sm-com'), por = d3.group(rows.filter(r => r.tipo === 'Despesa' || r.tipo === 'Receita'), r => r.categoria);
    $('sm-com-h').hidden = !por.size;
    const fmtM = k => { const n = MES[+k.slice(5, 7) - 1]; return n[0].toUpperCase() + n.slice(1) + ' ' + k.slice(0, 4); };
    const ver = (cat, k) => { fechar('sh-somames'); set({ ...(k ? { mes: k, ano: k.slice(0, 4) } : {}), multi: sm.tags.slice(), tag: '', lista: '', categoria: cat }); irPara('movimentos'); };
    const linha = (tr, fn) => { tr.tabIndex = 0; tr.setAttribute('role', 'link'); tr.onclick = fn; tr.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } }; return tr; };
    const td = (txt, cls) => el('td', cls || '', txt);
    const entrou = v => v > 0 ? td('+' + eur(v), 'pos') : td('—', 'smc-nada');
    box.replaceChildren(...[...por].sort((a, b) => a[0].localeCompare(b[0], 'pt')).map(([cat, rs]) => {
      const bloco = el('div', 'smc');
      const cab = el('button', 'smc-cab'); cab.type = 'button'; cab.setAttribute('aria-label', 'Ver os movimentos de ' + cat);
      const ti = el('span', 'tx-ico smc-ico', ico(cat)); ti.style.background = gcol(rs[0].grupo); aplicaCapa(ti, cat);
      cab.append(ti, el('span', 'smc-nome', cat), el('span', 'smc-n', rs.length + (rs.length === 1 ? ' movimento' : ' movimentos')));
      cab.onclick = () => ver(cat);
      const mm = d3.rollup(rs, v => ({ s: -d3.sum(v, r => r.tipo === 'Despesa' ? r.montante : 0), e: d3.sum(v, r => r.tipo === 'Receita' ? r.montante : 0) }), r => r.mes);
      const tb = el('table', 'smc-t'), th = el('tr'); th.append(el('th', '', ''), el('th', '', 'Saiu'), el('th', '', 'Entrou')); tb.append(th);
      for (const k of [...mm.keys()].sort()) {
        const o = mm.get(k), tr = el('tr'); tr.append(td(fmtM(k)), o.s > 0 ? td(eur(o.s)) : td('—', 'smc-nada'), entrou(o.e));
        tr.setAttribute('aria-label', cat + ', ' + fmtM(k) + ': saiu ' + eur(o.s) + ', entrou ' + eur(o.e));
        tb.append(linha(tr, () => ver(cat, k)));
      }
      const tS = d3.sum([...mm.values()], o => o.s), tE = d3.sum([...mm.values()], o => o.e), tt = el('tr', 'smc-tot');
      tt.append(td('Total'), td(eur(tS)), entrou(tE)); tb.append(tt);
      bloco.append(cab, tb); return bloco;
    }));
  }
  let SE = null;
  function abrirSoma(sm, tags) {
    SE = { id: sm ? sm.id : null, tags: new Set(sm ? sm.tags : tags || []) };
    $('so-title').textContent = sm ? 'Editar soma' : 'Guardar soma';
    $('so-nome').value = sm ? sm.nome : '';
    $('so-lim').value = sm && sm.limite ? String(sm.limite).replace('.', ',') : '';
    const todas = [...new Set(rowsTodas().flatMap(r => r.ftags || []))].sort((a, b) => a.localeCompare(b, 'pt'));
    chipsMulti($('so-tags'), todas, SE.tags, '#', () => { $('so-cont').textContent = SE.tags.size ? '· ' + SE.tags.size + ' escolhidas' : ''; });
    // conta: a escolhida, a sugerida pelo nome ou nenhuma; no fim, a opção de criar uma conta que ainda não está na app
    SE.auto = sm ? contaAuto(sm) : null;
    const sc = $('so-conta'), atual = sm ? ('conta' in sm ? sm.conta : SE.auto ? SE.auto.conta : '') : '';
    sc.replaceChildren(new Option('Nenhuma', ''), ...contas().map(c => new Option(c.conta, c.conta)), new Option('+ Nova conta…', '__nova'));
    if (atual && ![...sc.options].some(o => o.value === atual)) sc.add(new Option(atual, atual), sc.options.length - 1);
    sc.value = atual; SE.contaAnt = atual;
    $('so-del').hidden = !sm; $('so-msg').textContent = '';
    abrir('sh-soma');
  }

  function drawCats() {
    const c = agrupa(despesasFiltradas(true), 'categoria');
    if (!c.length) { $('cats').replaceChildren(el('p', 'empty', 'Sem despesas neste período.')); return; }
    const top = c.slice(0, 12), max = top[0].total;
    $('cats').replaceChildren(...top.map(r => {
      const b = el('button', 'cat' + (S.categoria === r.nome ? ' on' : '')); b.type = 'button';
      b.onclick = () => { const novo = S.categoria === r.nome ? '' : r.nome; set({ categoria: novo }); if (novo) irPara('movimentos'); };
      const mid = el('div'); mid.style.minWidth = '0';
      const tr = el('div', 'cat-track'), fl = el('div', 'cat-fill'); fl.style.width = (r.total / max * 100) + '%'; fl.style.background = gcol(r.grupo); tr.append(fl);
      mid.append(el('div', 'cat-name', r.nome), tr);
      const val = el('div', 'cat-val'); val.append(el('span', null, eur(r.total)), el('small', null, r.quota + '% das despesas'));
      const ci = el('div', 'cat-ico', ico(r.nome)); ci.style.background = gcol(r.grupo); aplicaCapa(ci, r.nome);
      b.append(ci, mid, val); return b;
    }));
  }

  let VER_OCULTAS = false;
  function drawTiles(todas) {
    const cs = todas.filter(r => !r.oculta), esc = todas.filter(r => r.oculta);
    const total = d3.sum(cs, r => r.saldo), acertadas = cs.filter(r => r.acerto).length;
    $('total-contas').textContent = eur(total);
    $('total-contas').style.color = total < 0 ? 'var(--hero-neg,var(--neg))' : '';
    // saldo com os movimentos dos meses que ainda não chegaram (ex.: 2027), ao lado do saldo de agora
    const futC = d3.rollup(S.fut, v => d3.sum(v, r => r.montante), r => r.conta), ativas = new Set(cs.map(r => r.conta));
    const ateMes = S.fut.filter(r => ativas.has(r.conta)).map(r => r.mes).sort().pop();
    $('total-futuro').hidden = !ateMes;
    if (ateMes) {
      const v = total + d3.sum(cs, r => futC.get(r.conta) || 0);
      $('total-futuro').replaceChildren(el('span', '', 'Até ao fim de ' + mesLongo(ateMes).replace(' ', ' de ')), el('b', '', eur(v)));
    }
    const comLim = cs.filter(r => r.limite > 0);
    $('total-limite').hidden = !comLim.length;
    if (comLim.length) $('total-limite').textContent = comLim.map(r => r.conta + ': ainda podes usar ' + eur(Math.max(0, r.disponivel)) + (r.usado > 0 ? ' (já usaste ' + eur(r.usado) + ' dos ' + eur(r.limite) + ' do descoberto)' : ' (descoberto por usar)')).join(' · ');
    $('total-nota').textContent = acertadas === cs.length ? 'Todas as contas acertadas com o saldo real' : acertadas ? acertadas + ' de ' + cs.length + ' contas acertadas com o saldo real' : 'Saldos calculados: toca no lápis de cada conta para pôr o saldo real';
    const tile = (r, i) => {
      const t = el('div', 'tile' + (S.conta === r.conta ? ' on' : ''));
      const b = el('button', 'tile-main'); b.type = 'button'; b.setAttribute('aria-pressed', S.conta === r.conta);
      b.onclick = () => verConta(S.conta === r.conta ? '' : r.conta);
      const ic = el('div', 'tile-ico', ico(r.conta)); ic.style.background = COLORS[i % COLORS.length]; aplicaCapa(ic, 'conta:' + r.conta);
      let nota = 'Calculado';
      if (r.acerto) { const d = new Date(r.acerto.em); nota = 'Acertado a ' + d.getDate() + ' ' + MES3[d.getMonth()]; }
      if (r.limite > 0) {
        const v = el('div', 'tile-val', eur(r.disponivel)); if (r.disponivel < 0) v.style.color = 'var(--neg)';
        const fr = r.usado / r.limite, cor = fr >= 0.85 ? 'var(--neg)' : fr >= 0.5 ? '#FF9F0A' : 'var(--pos)';
        const barra = el('div', 'lim-bar'); barra.setAttribute('role', 'img'); barra.setAttribute('aria-label', 'Usado ' + eur(r.usado) + ' de ' + eur(r.limite) + ' do descoberto');
        const fill = el('i'); fill.style.width = Math.min(100, fr * 100) + '%'; fill.style.background = cor; barra.append(fill);
        const sv = el('div', 'tile-saldo'); sv.append('Saldo ', Object.assign(el('b', null, eur(r.saldo)), { style: r.saldo < 0 ? 'color:var(--neg)' : '' }));
        b.append(ic, el('div', 'tile-name', r.conta), el('div', 'tile-lab', 'Disponível'), v, sv, barra,
          el('div', 'tile-lim', r.usado > 0 ? 'Usado ' + eur(r.usado) + ' de ' + eur(r.limite) + ' do descoberto' : 'Descoberto de ' + eur(r.limite) + ' por usar'),
          el('div', 'tile-nota' + (r.acerto ? ' ok' : ''), nota));
      } else {
        const v = el('div', 'tile-val', eur(r.saldo)); if (r.saldo < 0) v.style.color = 'var(--neg)';
        b.append(ic, el('div', 'tile-name', r.conta), v, el('div', 'tile-nota' + (r.acerto ? ' ok' : ''), nota));
      }
      if (futC.has(r.conta)) {
        const v = r.saldo + futC.get(r.conta), f = el('div', 'tile-fut'), n = el('b', v < 0 ? 'neg' : '', eur(v));
        f.append(el('span', '', (r.limite > 0 ? 'Saldo até ' : 'Até ') + nomeMes(S.fut.filter(x => x.conta === r.conta).map(x => x.mes).sort().pop())), n); b.append(f);
      }
      const e = el('button', 'tile-edit'); e.type = 'button'; e.setAttribute('aria-label', 'Acertar saldo de ' + r.conta);
      e.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      e.onclick = () => abrirAcerto(r);
      t.append(b, e); return t;
    };
    $('tiles').replaceChildren(...cs.map(tile));
    $('ver-ocultas').hidden = !esc.length;
    $('ver-ocultas').textContent = VER_OCULTAS ? 'Esconder as contas escondidas' : 'Ver ' + esc.length + (esc.length === 1 ? ' conta escondida' : ' contas escondidas') + ' (não contam no total)';
    $('tiles-ocultas').hidden = !VER_OCULTAS || !esc.length;
    $('tiles-ocultas').replaceChildren(...esc.map((r, i) => tile(r, cs.length + i)));
  }

  $('ver-ocultas').addEventListener('click', () => { VER_OCULTAS = !VER_OCULTAS; render(); });
  // Gerir contas: esconder, ordenar, apagar as criadas na app
  function desenhaGc() {
    const cs = contas(), temMov = c => rowsTodas().some(r => r.conta === c && !r.manual);
    $('gc-lista').replaceChildren(...cs.map((r, i) => {
      const row = el('div', 'gc-row'), ic = el('span', 'rq-ico', ico(r.conta)); ic.style.background = COLORS[i % COLORS.length]; aplicaCapa(ic, 'conta:' + r.conta);
      const t = el('span', 'rq-t'); t.append(el('b', '', r.conta), el('small', '', eur(r.saldo) + (r.oculta ? ' · escondida' : '')));
      const sw = el('input'); sw.type = 'checkbox'; sw.className = 'aj-sw'; sw.checked = !r.oculta; sw.setAttribute('aria-label', (r.oculta ? 'Mostrar ' : 'Esconder ') + r.conta);
      sw.onchange = () => { const o = new Set(M.contasOcultas || []); sw.checked ? o.delete(r.conta) : o.add(r.conta); M.contasOcultas = [...o]; saveManuais(sw.checked ? r.conta + ' volta a contar no total' : r.conta + ' escondida'); desenhaGc(); };
      const mover = d => { const ord = cs.map(c => c.conta), j = i + d; [ord[i], ord[j]] = [ord[j], ord[i]]; M.ordemContas = ord; saveManuais(null); desenhaGc(); };
      const up = el('button', '', '↑'), dn = el('button', '', '↓'); up.type = dn.type = 'button'; up.disabled = i === 0; dn.disabled = i === cs.length - 1;
      up.setAttribute('aria-label', 'Subir ' + r.conta); dn.setAttribute('aria-label', 'Descer ' + r.conta); up.onclick = () => mover(-1); dn.onclick = () => mover(1);
      row.append(ic, t, sw, up, dn);
      if (!temMov(r.conta)) {
        const del = el('button', 'gc-del', '🗑'); del.type = 'button'; del.setAttribute('aria-label', 'Apagar ' + r.conta);
        del.onclick = () => {
          const n = (M.movimentos || []).filter(m => m.conta === r.conta).length;
          if (!window.confirm('Apagar a conta ' + r.conta + (n ? ' e os ' + n + ' movimentos que lhe puseste?' : '?'))) return;
          M.contas = (M.contas || []).filter(c => c !== r.conta); delete M.saldos[r.conta]; if (M.limites) delete M.limites[r.conta];
          if (M.capas) delete M.capas['conta:' + r.conta];
          M.movimentos = (M.movimentos || []).filter(m => m.conta !== r.conta);
          M.contasOcultas = (M.contasOcultas || []).filter(c => c !== r.conta); M.ordemContas = (M.ordemContas || []).filter(c => c !== r.conta);
          if (S.conta === r.conta) S.conta = '';
          saveManuais('Conta ' + r.conta + ' apagada'); desenhaGc();
        };
        row.append(del);
      }
      return row;
    }));
  }
  $('gerir-contas').addEventListener('click', () => { desenhaGc(); abrir('sh-contas'); });
  $('gc-nova').addEventListener('click', () => { fechar('sh-contas'); $('nova-conta').click(); });

  // Tocar numa conta: a lista de movimentos mostra só essa conta
  function verConta(conta) {
    set({ conta, categoria: '', grupo: '' });
    if (conta) { fecharLinhas(); irPara('movimentos'); }
  }
  // 2. Adicionar rápido: comerciantes mais usados; o valor é sempre escrito por si
  function drawRapido() {
    const lim = new Date(); lim.setDate(lim.getDate() - 120); const desde = lim.toISOString().slice(0, 10);
    const m = new Map();
    for (const r of S.rows) if (r.tipo === 'Despesa' && r.data >= desde) { const o = m.get(r.categoria) || { n: 0, ult: r }; o.n++; if (r.data >= o.ult.data) o.ult = r; m.set(r.categoria, o); }
    let top = [...m].sort((a, b) => b[1].n - a[1].n).slice(0, 8);
    if (!top.length) top = [...new Map(S.rows.filter(r => r.tipo === 'Despesa').map(r => [r.categoria, { n: 1, ult: r }]))].slice(0, 8);
    $('rapido').replaceChildren(...top.map(([cat, o]) => {
      const b = el('button', 'rq'); b.type = 'button'; b.setAttribute('aria-label', 'Nova despesa em ' + cat);
      const ic = el('span', 'rq-ico', ico(cat)); ic.style.background = gcol(o.ult.grupo); aplicaCapa(ic, cat);
      const tx = el('span', 'rq-t'); tx.append(el('b', '', cat), el('small', '', o.ult.conta));
      b.append(ic, tx);
      b.onclick = () => { abrirForm({ tipo: 'Despesa', montante: 0, conta: o.ult.conta, categoria: cat, etiquetas: o.ult.etiquetas || '' }, true); C = ''; abrirCalc(); fDesenha(); };
      return b;
    }));
  }

  // 3. Calendário de gastos do mês
  let CAL_DIA = '';
  function drawCalendario() {
    const k = mesRef(); if (!k) { $('cal-tit').textContent = 'Sem movimentos em ' + (S.ano || 'nenhum mês'); $('cal-grid').replaceChildren(); $('cal-det').replaceChildren(); return; }
    const [y, mm] = k.split('-').map(Number), dias = new Date(y, mm, 0).getDate(), pri = (new Date(y, mm - 1, 1).getDay() + 6) % 7;
    const rows = rowsVis().filter(r => r.mes === k && r.tipo === 'Despesa' && (!S.conta || r.conta === S.conta));
    const porDia = d3.rollup(rows, v => -d3.sum(v, r => r.montante), r => r.data);
    const max = d3.max([...porDia.values()]) || 1, tot = d3.sum([...porDia.values()]);
    $('cal-tit').textContent = MES[mm - 1][0].toUpperCase() + MES[mm - 1].slice(1) + ' ' + y + ' · ' + eur(tot);
    const cel = [];
    for (const d of ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']) cel.push(el('span', 'cal-h', d));
    for (let i = 0; i < pri; i++) cel.push(el('span', 'cal-vazio'));
    for (let d = 1; d <= dias; d++) {
      const iso = k + '-' + String(d).padStart(2, '0'), v = porDia.get(iso) || 0, b = el('button', 'cal-d' + (iso === CAL_DIA ? ' on' : ''), String(d)); b.type = 'button';
      if (v) { const a = 0.18 + 0.82 * Math.sqrt(v / max); b.style.background = 'color-mix(in srgb,var(--ac) ' + Math.round(a * 100) + '%,transparent)'; b.style.color = a > 0.6 ? 'var(--ac-txt)' : 'var(--fg)'; }
      b.setAttribute('aria-label', d + ' de ' + MES[mm - 1] + ': ' + (v ? eur(v) : 'sem gastos'));
      b.onclick = () => { CAL_DIA = CAL_DIA === iso ? '' : iso; drawCalendario(); };
      cel.push(b);
    }
    $('cal-grid').replaceChildren(...cel);
    const det = $('cal-det');
    if (!CAL_DIA || CAL_DIA.slice(0, 7) !== k) { det.replaceChildren(el('p', 'hint', 'Quanto mais escuro, mais gastaste nesse dia. Toca num dia para ver os gastos.')); return; }
    const doDia = rows.filter(r => r.data === CAL_DIA).sort((a, b) => a.montante - b.montante);
    const cab = el('div', 'cal-cab'); cab.append(el('b', '', (+CAL_DIA.slice(8)) + ' de ' + MES[mm - 1]), el('b', '', eur(-d3.sum(doDia, r => r.montante))));
    det.replaceChildren(cab, ...(doDia.length ? doDia.map(r => { const l = el('div', 'cal-l'); l.append(el('span', '', r.categoria + ((r.tags || []).length ? ' · #' + r.tags[0] : '')), el('span', '', eur(r.montante))); return l; }) : [el('p', 'hint', 'Sem gastos neste dia.')]));
  }

  // 5. Pesquisa universal
  function pesquisaGlobal(q) {
    const box = $('pg-res'), k = semAc(q.trim());
    if (!k) { box.hidden = true; box.replaceChildren(); return; }
    // procura em todos os meses e contas, seja qual for o filtro do topo
    const rows = S.rows.filter(r => r.tipo !== 'Transferência'), res = [], semFiltros = { mes: '', ano: '', conta: '', grupo: '' };
    const tagT = new Map(), catT = new Map();
    for (const r of rows) {
      for (const t of r.ftags || []) if (semAc(t).includes(k)) { const o = tagT.get(t) || { d: 0, rc: 0 }; if (r.tipo === 'Despesa') o.d -= r.montante; else o.rc += r.montante; tagT.set(t, o); }
      if (semAc(r.categoria).includes(k)) { const o = catT.get(r.categoria) || { d: 0, rc: 0 }; if (r.tipo === 'Despesa') o.d -= r.montante; else o.rc += r.montante; catT.set(r.categoria, o); }
    }
    for (const sm of M.somas || []) if (semAc(sm.nome).includes(k)) { const x = valorSoma(sm.tags, S.rows); res.push({ tipo: 'Soma', nome: sm.nome, v: (x.modo === 'rec' || (x.modo === 'mov' && x.v > 0) ? '+' : '') + eur(x.v), ir: () => { set(semFiltros); abrirSomaMeses(sm); } }); }
    for (const c of contas()) if (semAc(c.conta).includes(k)) res.push({ tipo: 'Conta', nome: c.conta, v: 'saldo ' + eur(c.saldo), ir: () => verConta(c.conta) });
    const vt = o => o.d >= o.rc ? eur(o.d) : '+' + eur(o.rc);
    [...tagT].sort((a, b) => (b[1].d + b[1].rc) - (a[1].d + a[1].rc)).slice(0, 6).forEach(([t, o]) => res.push({ tipo: 'Hashtag', nome: '#' + t, v: vt(o), ir: () => { set({ ...semFiltros, multi: [t], tag: '', lista: '', categoria: '' }); irPara('movimentos'); } }));
    [...catT].sort((a, b) => (b[1].d + b[1].rc) - (a[1].d + a[1].rc)).slice(0, 6).forEach(([c, o]) => res.push({ tipo: 'Categoria', nome: c, v: vt(o), ir: () => { set({ ...semFiltros, categoria: c, multi: [], tag: '', lista: '' }); irPara('movimentos'); } }));
    box.hidden = false;
    if (!res.length) { box.replaceChildren(el('p', 'pg-vazio', 'Nada encontrado.')); return; }
    box.replaceChildren(...res.map(x => {
      const b = el('button', 'pg-item'); b.type = 'button';
      const l = el('span', 'pg-l'); l.append(el('b', '', x.nome), el('small', '', x.tipo));
      b.append(l, el('span', 'pg-v', x.v));
      b.onclick = () => { $('pg-q').value = ''; pesquisaGlobal(''); $('pg-q').blur(); x.ir(); };
      return b;
    }));
  }

  // ---------- 6. Pagamentos fixos (e receitas fixas) ----------
  const pad2 = n => String(n).padStart(2, '0');
  const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
  function fixos(tipo) { tipo = tipo || 'Despesa'; return memo('fixos:' + tipo, () => fixosCalc(tipo)); }
  function fixosCalc(tipo) {
    const hj = hoje(), mA = hj.slice(0, 7), ult = []; let k = mA;
    for (let i = 0; i < 6; i++) { k = prevMes(k); ult.push(k); }
    const by = new Map();
    for (const r of S.rows) if (r.tipo === tipo && (!S.conta || r.conta === S.conta)) { if (!by.has(r.categoria)) by.set(r.categoria, []); by.get(r.categoria).push(r); }
    const out = [];
    for (const [cat, rs] of by) {
      if ((M.fixosOff || []).includes(cat)) continue;
      const pm = d3.rollup(rs.filter(r => ult.includes(r.mes)), v => ({ v: Math.abs(d3.sum(v, r => r.montante)), dia: d3.median(v, r => +r.data.slice(8)), n: v.length }), r => r.mes);
      if (pm.size < 3 || ult.slice(0, 4).filter(m => pm.has(m)).length < 3) continue;
      const vals = [...pm.values()];
      if (d3.mean(vals, x => x.n) > 2.5) continue;
      const vs = vals.map(x => x.v), med = d3.median(vs), dev = d3.deviation(vs) || 0;
      if (!(med > 0) || dev / med > 0.35) continue;
      const dia = Math.round(d3.median(vals, x => x.dia)), pago = rs.some(r => r.mes === mA);
      let [y, m] = mA.split('-').map(Number); if (pago) { m++; if (m > 12) { m = 1; y++; } }
      const prox = y + '-' + pad2(m) + '-' + pad2(Math.min(dia, new Date(y, m, 0).getDate()));
      const recente = rs.slice().sort((a, b) => b.data.localeCompare(a.data))[0];
      out.push({ cat, valor: med, dia, prox, pago, conta: recente.conta, grupo: recente.grupo, dias: diasEntre(hj, prox) });
    }
    return out.sort((a, b) => a.prox.localeCompare(b.prox));
  }
  function drawFixos() {
    const fx = fixos();
    if (!fx.length) { $('fixos').replaceChildren(el('p', 'empty', 'Ainda não encontrei pagamentos que se repitam todos os meses.')); $('fixos-tot').textContent = ''; return; }
    const quando = f => f.dias < 0 ? 'devia ter sido a ' + (+f.prox.slice(8)) + ' ' + MES3[+f.prox.slice(5, 7) - 1] : f.dias === 0 ? 'hoje' : f.dias === 1 ? 'amanhã' : 'em ' + f.dias + ' dias';
    // do maior para o menor valor
    $('fixos').replaceChildren(...fx.slice().sort((a, b) => b.valor - a.valor).slice(0, 8).map(f => {
      const row = el('div', 'fx' + (f.dias < 0 ? ' atraso' : '')), ic = el('span', 'rq-ico', ico(f.cat)); ic.style.background = gcol(f.grupo); aplicaCapa(ic, f.cat);
      const t = el('span', 'rq-t'); t.append(el('b', '', f.cat), el('small', '', f.dias < 0 ? 'Esperado a ' + (+f.prox.slice(8)) + ' ' + MES3[+f.prox.slice(5, 7) - 1] + ' · ainda não apareceu' : (+f.prox.slice(8)) + ' ' + MES3[+f.prox.slice(5, 7) - 1] + ' · ' + quando(f)));
      const x = el('button', 'fx-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Não é um pagamento fixo: ' + f.cat);
      x.onclick = () => { if (!window.confirm('Deixar de mostrar ' + f.cat + ' como pagamento fixo?')) return; M.fixosOff = (M.fixosOff || []).concat(f.cat); saveManuais('Removido dos pagamentos fixos'); };
      row.append(ic, t, el('b', 'fx-v', '≈ ' + eur(f.valor)), x); return row;
    }));
    const falta = d3.sum(fx.filter(f => !f.pago), f => f.valor), prox = d3.sum(fx, f => f.valor);
    $('fixos-tot').textContent = (falta ? 'Ainda este mês: ' + eur(falta) + ' · ' : 'Este mês já está tudo pago · ') + 'Por mês: ' + eur(prox);
  }

  // ---------- 7. Previsão do fim do mês ----------
  // Previsão: o que já gastaste este mês + o que costumas gastar do dia de hoje até ao fim do mês
  // (média dos 3 meses anteriores). Assim a renda e as prestações do início do mês não são multiplicadas pelos dias que faltam.
  function previsaoCalc() {
    const hj = hoje(), mA = hj.slice(0, 7);
    const daConta = r => r.tipo !== 'Transferência' && (!S.conta || r.conta === S.conta);
    const rows = S.rows.filter(r => r.mes === mA && r.data <= hj && daConta(r));
    if (!rows.length) return null;
    const dia = +hj.slice(8), dim = new Date(+mA.slice(0, 4), +mA.slice(5, 7), 0).getDate();
    const gasto = -d3.sum(rows.filter(r => r.tipo === 'Despesa'), r => r.montante);
    const ant = []; let k = mA; for (let i = 0; i < 3; i++) { k = prevMes(k); ant.push(k); }
    const porMes = d3.group(S.rows.filter(r => ant.includes(r.mes) && daConta(r) && r.tipo === 'Despesa'), r => r.mes);
    let resto;
    if (porMes.size) resto = d3.mean([...porMes.values()], rs => -d3.sum(rs.filter(r => +r.data.slice(8) > dia), r => r.montante));
    else { const fx = fixos('Despesa'); resto = d3.sum(fx.filter(f => !f.pago), f => f.valor) + (dia ? gasto / dia : 0) * (dim - dia); }
    const fxR = fixos('Receita'), recPend = d3.sum(fxR.filter(f => !f.pago), f => f.valor);
    const prev = gasto + resto, rec = d3.sum(rows.filter(r => r.tipo === 'Receita'), r => r.montante) + recPend;
    return { gasto, prev, rec, sobra: rec - prev, dia, dim, resto, recPend, meses: porMes.size };
  }
  function drawPrevisao() {
    const card = $('previsao'), pv = memo('previsao', previsaoCalc);
    if (!pv) { card.classList.add('fora-dados'); return; }
    card.classList.remove('fora-dados');
    const { gasto, prev, rec, sobra, dia, dim, resto, recPend, meses } = pv;
    const lin = (a, b, cls) => { const d = el('div', 'pv-l'); d.append(el('span', '', a), el('b', cls || '', b)); return d; };
    const tr = el('div', 'sc-orc'), f = el('i'); f.style.width = Math.min(100, prev ? gasto / prev * 100 : 0) + '%'; f.style.background = 'var(--ac)'; tr.append(f);
    $('pv-corpo').replaceChildren(
      lin('Gasto até hoje (dia ' + dia + ')', eur(gasto)),
      lin('Previsão até dia ' + dim, eur(prev)), tr,
      lin('Receitas do mês' + (recPend ? ' (com as que faltam)' : ''), '+' + eur(rec)),
      lin(sobra >= 0 ? 'Vai sobrar' : 'Vai faltar', eur(Math.abs(sobra)), sobra >= 0 ? 'pv-bom' : 'pv-mau'),
      el('p', 'hint', meses ? 'Até ao fim do mês costumas gastar mais ' + eur(resto) + ' (média dos últimos ' + meses + (meses === 1 ? ' mês' : ' meses') + ').' : 'Conta o ritmo dos gastos até agora e os pagamentos fixos que faltam.'));
  }

  // ---------- 8. Arrumar movimentos sem hashtag ----------
  let AR = null, arTimer = null;
  const semHashtag = () => rowsPeriodo().filter(r => !(r.ftags || []).length && !(r.key in (M.tagsMov || {}))).sort(maisRecente);
  function drawSemTag() {
    const n = semHashtag().length;
    $('semtag-card').classList.toggle('fora-dados', !n);
    $('semtag-n').textContent = n + (n === 1 ? ' movimento sem hashtag' : ' movimentos sem hashtag') + ' neste período';
  }
  function guardaTagsDepois() { clearTimeout(arTimer); arTimer = setTimeout(() => saveManuais('Hashtags guardadas'), 1500); }
  function abrirArrumar() { AR = { fila: semHashtag(), i: 0, feitos: 0 }; abrir('sh-arrumar'); arDesenha(); }
  function arDesenha() {
    const box = $('ar-corpo');
    if (!AR || AR.i >= AR.fila.length) {
      box.replaceChildren(el('p', 'ar-fim', AR && AR.feitos ? 'Tudo arrumado. ' + AR.feitos + (AR.feitos === 1 ? ' movimento ficou' : ' movimentos ficaram') + ' com hashtag.' : 'Não há movimentos sem hashtag neste período.'));
      $('ar-prog').textContent = ''; return;
    }
    const r = AR.fila[AR.i];
    $('ar-prog').textContent = (AR.i + 1) + ' de ' + AR.fila.length;
    const mv = el('div', 'ar-mv'), ic = el('span', 'rq-ico', ico(r.categoria)); ic.style.background = gcol(r.grupo); aplicaCapa(ic, r.categoria);
    const t = el('span', 'rq-t'); t.append(el('b', '', r.categoria), el('small', '', (+r.data.slice(8)) + ' ' + MES3[+r.data.slice(5, 7) - 1] + ' ' + r.data.slice(0, 4) + ' · ' + r.conta));
    mv.append(ic, t, el('b', 'fx-v' + (r.montante > 0 ? ' pv-bom' : ''), (r.montante > 0 ? '+' : '') + eur(r.montante)));
    // sugestões: hashtags usadas no mesmo comerciante, depois as mais usadas
    const cnt = new Map(), glob = new Map();
    for (const x of rowsTodas()) for (const tg of x.ftags || []) { glob.set(tg, (glob.get(tg) || 0) + 1); if (x.categoria === r.categoria) cnt.set(tg, (cnt.get(tg) || 0) + 1); }
    const sug = [...cnt].sort((a, b) => b[1] - a[1]).map(x => x[0]);
    for (const [tg] of [...glob].sort((a, b) => b[1] - a[1])) { if (sug.length >= 8) break; if (!sug.includes(tg)) sug.push(tg); }
    const chips = el('div', 'lchips wrap'), q = $('ar-q');
    const por = tg => { M.tagsMov = M.tagsMov || {}; M.tagsMov[r.key] = [tg]; AR.feitos++; AR.i++; q.value = ''; compose(); arDesenha(); guardaTagsDepois(); };
    const mostra = () => {
      const k = semAc(q.value.trim()), todas = [...glob.keys()];
      const lista = k ? todas.filter(tg => semAc(tg).includes(k)).slice(0, 12) : sug;
      const bs = lista.map(tg => { const b = el('button', 'lchip', '#' + tg); b.type = 'button'; b.onclick = () => por(tg); return b; });
      const novo = q.value.trim().replace(/^#+/, '');
      if (novo && !todas.some(tg => semAc(tg) === semAc(novo))) { const b = el('button', 'lchip on', '+ Criar #' + novo); b.type = 'button'; b.onclick = () => por(novo); bs.unshift(b); }
      chips.replaceChildren(...bs);
    };
    q.oninput = mostra; mostra();
    box.replaceChildren(mv, el('h3', 'sh-sub', 'Sugestões'), chips);
  }
  $('ar-saltar').addEventListener('click', () => { if (AR) { AR.i++; arDesenha(); } });
  $('ar-nao').addEventListener('click', () => { if (!AR || AR.i >= AR.fila.length) return; M.tagsMov = M.tagsMov || {}; M.tagsMov[AR.fila[AR.i].key] = []; AR.i++; arDesenha(); guardaTagsDepois(); });
  $('ar-fechar').addEventListener('click', () => { fechar('sh-arrumar'); if (arTimer) { clearTimeout(arTimer); saveManuais('Hashtags guardadas'); arTimer = null; } });
  $('semtag-btn').addEventListener('click', abrirArrumar);

  // ---------- 9. Metas de poupança ----------
  // Lê valores escritos à portuguesa ou não: 1.234,56 · 1234,56 · 12.5 · 1.500 · −20
  const numPT = t => {
    t = String(t || '').replace(/[\s€]/g, '').replace(/−/g, '-'); if (!t) return 0;
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    return +t;
  };
  let ME = null;
  const mesesAte = ate => { if (!/^\d{4}-\d{2}/.test(ate || '')) return 1; const [y, m] = hoje().split('-').map(Number), [y2, m2] = ate.split('-').map(Number); return Math.max(1, (y2 - y) * 12 + (m2 - m) + 1); };
  const atualMeta = mt => mt.conta ? ((contas().find(c => c.conta === mt.conta) || {}).saldo || 0) : (+mt.guardado || 0);
  function drawMetas() {
    const ms = M.metas || [];
    if (!ms.length) { $('metas').replaceChildren(el('p', 'empty', 'Cria uma meta, por exemplo Férias de verão, 1 500 € até julho.')); return; }
    $('metas').replaceChildren(...ms.map(mt => {
      const at = Math.max(0, atualMeta(mt)), fr = mt.alvo ? Math.min(1, at / mt.alvo) : 0, falta = Math.max(0, mt.alvo - at), n = mesesAte(mt.ate);
      const c = el('div', 'scard meta'), top = el('div', 'sc-top'); top.append(el('div', 'sc-nome', mt.nome));
      const ed = el('button', 'link', 'Editar'); ed.type = 'button'; ed.onclick = () => abrirMeta(mt); top.append(ed);
      const v = el('div', 'sc-v'); v.append(eur(at), el('span', 'meta-de', ' de ' + eur(mt.alvo)));
      const tr = el('div', 'sc-orc'), f = el('i'); f.style.width = fr * 100 + '%'; f.style.background = 'var(--pos)'; tr.append(f);
      const [ay, am] = String(mt.ate || '').split('-');
      const sub = !falta ? 'Meta cumprida!' : am ? 'Até ' + MES[+am - 1] + ' ' + ay + ' · põe de lado ' + eur(falta / n) + ' por mês' : 'Faltam ' + eur(falta);
      const blocos = [top, v, tr, el('div', 'sc-sub', sub), el('div', 'sc-sub', mt.conta ? 'Segue o saldo de ' + mt.conta : 'Valor posto à mão')];
      if (!mt.conta) { const b = el('button', 'hs-b meta-add', '+ Pôr de lado'); b.type = 'button'; b.onclick = () => { const t = window.prompt('Quanto puseste de lado para ' + mt.nome + '? (€)'); if (t == null) return; const x = numPT(t); if (!(x > 0 || x < 0)) return; mt.guardado = Math.round(((+mt.guardado || 0) + x) * 100) / 100; saveManuais('Meta atualizada'); }; blocos.push(b); }
      c.append(...blocos); return c;
    }));
  }
  function abrirMeta(mt) {
    ME = mt || null;
    $('me-title').textContent = mt ? 'Editar meta' : 'Nova meta';
    $('me-nome').value = mt ? mt.nome : '';
    $('me-alvo').value = mt ? String(mt.alvo).replace('.', ',') : '';
    const d = new Date(); d.setMonth(d.getMonth() + 6);
    $('me-ate').value = mt ? mt.ate : d.getFullYear() + '-' + pad2(d.getMonth() + 1);
    $('me-conta').replaceChildren(el('option', '', 'Nenhuma (ponho o valor à mão)'), ...listaContas().map(c => { const o = el('option', '', c); o.value = c; return o; }));
    $('me-conta').options[0].value = ''; $('me-conta').value = mt && mt.conta ? mt.conta : '';
    $('me-guard').value = mt && mt.guardado ? String(mt.guardado).replace('.', ',') : '';
    $('me-guard-row').hidden = !!$('me-conta').value;
    $('me-del').hidden = !mt; $('me-msg').textContent = '';
    abrir('sh-meta');
  }
  $('me-conta').addEventListener('change', () => { $('me-guard-row').hidden = !!$('me-conta').value; });
  $('me-ok').addEventListener('click', () => {
    const nome = $('me-nome').value.trim(), alvo = numPT($('me-alvo').value), ate = $('me-ate').value;
    if (!nome) { $('me-msg').textContent = 'Dá um nome à meta.'; return; }
    if (!(alvo > 0)) { $('me-msg').textContent = 'Escreve o valor que queres juntar, por exemplo 1500.'; return; }
    if (!/^\d{4}-\d{2}$/.test(ate)) { $('me-msg').textContent = 'Escolhe até quando.'; return; }
    const mt = { id: ME ? ME.id : novoId(), nome, alvo, ate, conta: $('me-conta').value || '', guardado: $('me-conta').value ? 0 : (numPT($('me-guard').value) || 0) };
    const l = M.metas || [], i = l.findIndex(x => x.id === mt.id);
    M.metas = i >= 0 ? l.map(x => x.id === mt.id ? mt : x) : l.concat(mt);
    fechar('sh-meta'); saveManuais(ME ? 'Meta atualizada' : 'Meta «' + nome + '» criada');
  });
  $('me-del').addEventListener('click', () => { if (!ME || !window.confirm('Apagar esta meta?')) return; M.metas = (M.metas || []).filter(x => x.id !== ME.id); fechar('sh-meta'); saveManuais('Meta apagada'); });
  $('nova-meta').addEventListener('click', () => abrirMeta(null));

  // ---------- Painel: números principais ----------
  function drawKpis() {
    const hj = hoje(), mA = hj.slice(0, 7);
    const kp = [];
    const rowsM = S.rows.filter(r => r.mes === mA && r.tipo === 'Despesa' && (!S.conta || r.conta === S.conta));
    const gM = -d3.sum(rowsM, r => r.montante), ant = S.rows.filter(r => r.mes === prevMes(mA) && r.tipo === 'Despesa' && (!S.conta || r.conta === S.conta) && +r.data.slice(8) <= +hj.slice(8));
    const gA = -d3.sum(ant, r => r.montante), dif = gA ? Math.round((gM - gA) / gA * 100) : null;
    kp.push({ l: 'Gasto em ' + MES[+mA.slice(5, 7) - 1], v: eur(gM), neutro: 1, s: dif == null ? 'este mês' : !dif ? '= igual ao mesmo dia do mês passado' : (dif < 0 ? '▼ ' : '▲ ') + Math.abs(dif) + '% face ao mesmo dia do mês passado', cls: !dif ? '' : dif < 0 ? 'bom' : 'mau', ir: () => { set({ mes: mA, ano: mA.slice(0, 4) }); irPara('gastos'); } });
    const comLim = (M.somas || []).filter(sm => sm.limite > 0);
    if (comLim.length) {
      const pm = S.rows.filter(r => r.mes === mA && (!S.conta || r.conta === S.conta));
      const lim = d3.sum(comLim, sm => sm.limite), usado = d3.sum(comLim, sm => Math.min(valorSoma(sm.tags, pm).saiu, sm.limite * 5));
      const passou = comLim.filter(sm => valorSoma(sm.tags, pm).saiu > sm.limite).length;
      kp.push({ l: 'Orçamentos do mês', v: Math.round(usado / lim * 100) + '%', s: passou ? passou + ' passaram o limite' : 'todos dentro do limite', cls: passou ? 'mau' : 'bom', ir: () => irPara('gastos') });
    } else kp.push({ l: 'Orçamentos', v: '—', s: 'põe limites nas Somas guardadas', ir: () => irPara('gastos') });
    $('kpis').replaceChildren(...kp.map(x => { const b = el('button', 'card kpi'); b.type = 'button'; const v = el('b', x.neutro ? '' : x.cls || '', x.v); const sub = el('span', x.cls || '', x.s); b.append(el('small', '', x.l), v, sub); if (x.ir) b.onclick = x.ir; return b; }));
  }

  // ---------- Painel: para onde vai o dinheiro ----------
  const DONUT_CORES = ['var(--ac)', '#0A84FF', '#30D158', '#BF5AF2', '#FF453A', '#64D2FF', '#8E8E93'];
  function drawDonut() {
    const rows = rowsPeriodo().filter(r => r.tipo === 'Despesa'), m = new Map();
    for (const r of rows) { const t = (r.ftags && r.ftags[0]) || 'Sem hashtag'; m.set(t, (m.get(t) || 0) - r.montante); }
    let it = [...m].sort((a, b) => b[1] - a[1]); const tot = d3.sum(it, x => x[1]);
    if (it.length > 6) { const resto = d3.sum(it.slice(6), x => x[1]); it = it.slice(0, 6).concat([['Outras', resto]]); }
    $('donut-per').textContent = S.mes ? mesLongo(S.mes) : S.ano || 'todos os anos';
    const svg = $('donut'); svg.replaceChildren();
    if (!tot) { svg.setAttribute('aria-label', 'Sem despesas'); $('donut-leg').replaceChildren(el('li', '', 'Sem despesas neste período.')); return; }
    const arc = d3.arc().innerRadius(38).outerRadius(58).padAngle(0.015).cornerRadius(3), pie = d3.pie().sort(null).value(x => x[1]);
    const g = d3.select(svg).append('g').attr('transform', 'translate(60,60)');
    g.selectAll('path').data(pie(it)).join('path').attr('d', arc).attr('fill', (d, i) => DONUT_CORES[i % DONUT_CORES.length]);
    g.append('text').attr('text-anchor', 'middle').attr('dy', '-0.1em').attr('fill', 'currentColor').style('font-size', '15px').style('font-weight', '800').text(PRIV ? '•••' : eur0R(tot).replace(/\s?€/, ''));
    g.append('text').attr('text-anchor', 'middle').attr('dy', '1.3em').attr('fill', 'currentColor').style('font-size', '11px').style('opacity', '.75').text('€ gastos');
    svg.setAttribute('aria-label', 'Despesas por hashtag: ' + it.map(x => x[0] + ' ' + Math.round(x[1] / tot * 100) + '%').join(', '));
    $('donut-leg').replaceChildren(...it.map(([t, v], i) => {
      const abre = t !== 'Outras' && t !== 'Sem hashtag', li = el('li'), l = el(abre ? 'button' : 'div', 'dl-l'), dot = el('i'); dot.style.background = DONUT_CORES[i % DONUT_CORES.length];
      l.append(dot, el('span', '', t === 'Outras' || t === 'Sem hashtag' ? t : '#' + t), el('b', '', Math.round(v / tot * 100) + '%'));
      if (abre) { l.type = 'button'; l.setAttribute('aria-label', '#' + t + ', ' + Math.round(v / tot * 100) + '% dos gastos. Ver os movimentos'); l.onclick = () => { set({ multi: [t], tag: '', lista: '', categoria: '' }); irPara('movimentos'); }; }
      li.append(l); return li;
    }));
  }

  // ---------- Personalizar Painel e Contas (arrastar, setas, meia largura, esconder) ----------
  const BLOCOS = [['kpis', 'Números principais'], ['donut-card', 'Para onde vai o dinheiro'], ['previsao', 'Previsão do fim do mês'], ['rapido-card', 'Adicionar rápido'], ['resumo', 'Saldo do período'], ['fixos-card', 'Próximos pagamentos'], ['mensal', 'Receitas e despesas dia a dia'], ['ultimos', 'Últimos movimentos']];
  const PAINEIS = { inicio: { chave: 'saldo.painel', blocos: BLOCOS }, contas: { chave: 'saldo.painel.contas', blocos: [['abrir-total', 'Total disponível'], ['contas-lista', 'Contas'], ['soma', 'Somas guardadas'], ['metas-card', 'Metas de poupança']] } };
  Object.entries(PAINEIS).forEach(([tab, p]) => p.blocos.forEach(([id]) => { const e = $(id); if (e) { e.dataset.bloco = id; e.dataset.painel = tab; } }));
  function cfgPainel(tab) {
    const p = PAINEIS[tab]; let c; try { c = JSON.parse(store.get(p.chave) || 'null'); } catch (e) { c = null; }
    const ids = p.blocos.map(b => b[0]), o = (c && c.ordem || []).filter(id => ids.includes(id));
    // blocos novos entram no seu lugar de origem (logo a seguir ao bloco que os antecede)
    ids.forEach((id, i) => { if (o.includes(id)) return; const antes = ids.slice(0, i).reverse().find(x => o.includes(x)); o.splice(antes ? o.indexOf(antes) + 1 : 0, 0, id); });
    return { ordem: o, off: new Set(c && c.off || []), meia: new Set(c && c.meia || []) };
  }
  function guardaCfg(tab, c) { store.set(PAINEIS[tab].chave, JSON.stringify({ ordem: c.ordem, off: [...c.off], meia: [...c.meia] })); aplicaPainel(tab); }
  function aplicaPainel(tab) {
    (tab ? [tab] : Object.keys(PAINEIS)).forEach(t => {
      const c = cfgPainel(t);
      c.ordem.forEach((id, i) => { const e = $(id); if (!e) return; e.style.order = String(10 + i); e.classList.toggle('bloco-off', c.off.has(id)); e.classList.toggle('meia', c.meia.has(id)); });
      if (EDIT === t) barrasEdicao(t);
    });
  }
  function barrasEdicao(tab) {
    const c = cfgPainel(tab), nome = id => (PAINEIS[tab].blocos.find(b => b[0] === id) || [, id])[1];
    c.ordem.forEach((id, i) => {
      const e = $(id); if (!e) return;
      e.querySelectorAll(':scope > .ed-bar, :scope > .ed-nome').forEach(x => x.remove());
      const bar = el('div', 'ed-bar'), btn = (txt, lab, fn, dis) => { const b = el('button', '', txt); b.type = 'button'; b.setAttribute('aria-label', lab); b.disabled = !!dis; b.onclick = ev => { ev.stopPropagation(); fn(); }; return b; };
      const drag = btn('⋮⋮', 'Arrastar ' + nome(id), () => {}); drag.className = 'ed-drag'; ligaArrastar(drag, e, tab);
      bar.append(drag,
        btn('↑', 'Subir ' + nome(id), () => { const k = cfgPainel(tab); [k.ordem[i - 1], k.ordem[i]] = [k.ordem[i], k.ordem[i - 1]]; guardaCfg(tab, k); }, i === 0),
        btn('↓', 'Descer ' + nome(id), () => { const k = cfgPainel(tab); [k.ordem[i + 1], k.ordem[i]] = [k.ordem[i], k.ordem[i + 1]]; guardaCfg(tab, k); }, i === c.ordem.length - 1),
        btn(c.meia.has(id) ? '1' : '½', c.meia.has(id) ? 'Largura inteira' : 'Meia largura', () => { const k = cfgPainel(tab); k.meia.has(id) ? k.meia.delete(id) : k.meia.add(id); guardaCfg(tab, k); }),
        btn(c.off.has(id) ? '◌' : '◉', c.off.has(id) ? 'Mostrar ' + nome(id) : 'Esconder ' + nome(id), () => { const k = cfgPainel(tab); k.off.has(id) ? k.off.delete(id) : k.off.add(id); guardaCfg(tab, k); }));
      e.append(el('span', 'ed-nome', nome(id) + (c.off.has(id) ? ' · escondido' : '')), bar);
    });
  }
  // arrastar com o dedo: o bloco troca de lugar com aquele por cima do qual o largas
  function ligaArrastar(handle, bloco, tab) {
    let ativo = false, timer = null;
    const pg = document.querySelector('main.ios');
    handle.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); try { getSelection().removeAllRanges(); } catch (e) {} ativo = true; bloco.classList.add('a-arrastar'); handle.setPointerCapture(ev.pointerId); });
    handle.addEventListener('pointermove', ev => {
      if (!ativo) return;
      const h = pg.clientHeight, y = ev.clientY; clearInterval(timer);
      if (y < 110) timer = setInterval(() => { pg.scrollTop -= 12; }, 16); else if (y > h - 140) timer = setInterval(() => { pg.scrollTop += 12; }, 16);
      const alvo = document.elementsFromPoint(ev.clientX, ev.clientY).map(x => x.closest && x.closest('[data-bloco]')).find(x => x && x !== bloco && x.dataset.painel === tab);
      if (!alvo) return;
      const k = cfgPainel(tab), a = k.ordem.indexOf(bloco.id), b = k.ordem.indexOf(alvo.id);
      if (a < 0 || b < 0 || a === b) return;
      k.ordem.splice(a, 1); k.ordem.splice(b, 0, bloco.id); guardaCfg(tab, k);
    });
    const fim = () => { ativo = false; clearInterval(timer); bloco.classList.remove('a-arrastar'); };
    handle.addEventListener('pointerup', fim); handle.addEventListener('pointercancel', fim);
  }
  function editar(tab) {
    if (EDIT) document.querySelectorAll('.ed-bar, .ed-nome').forEach(x => x.remove());
    EDIT = tab; document.body.classList.toggle('editando', !!tab); $('ed-barra').hidden = !tab;
    if (tab) { irPara(tab); barrasEdicao(tab); }
  }
  document.querySelectorAll('.ed-toggle').forEach(b => b.addEventListener('click', () => editar(b.dataset.painel)));
  $('ed-feito').addEventListener('click', () => editar(null));
  $('ed-repor').addEventListener('click', () => { if (!EDIT || !window.confirm('Repor a ordem e o tamanho originais?')) return; store.del(PAINEIS[EDIT].chave); aplicaPainel(EDIT); });
  aplicaPainel();

  // ---------- Modo privado ----------
  function aplicaPrivado() {
    $('privado').setAttribute('aria-pressed', String(PRIV)); $('privado').setAttribute('aria-label', PRIV ? 'Mostrar os valores' : 'Esconder os valores');
    $('privado-x').hidden = !PRIV; document.body.classList.toggle('privado', PRIV);
  }
  $('privado').addEventListener('click', () => { PRIV = !PRIV; store.set('saldo.privado', PRIV ? '1' : '0'); aplicaPrivado(); render(); toast(PRIV ? 'Valores escondidos' : 'Valores visíveis'); });
  aplicaPrivado();

  // ---------- Temas ----------
  // Tema único: Areia e mar. Topo liso da mesma cor da barra das horas, como no nuvifit
  const TEMAS = [
    { id: 'areia-mar', nome: 'Areia e mar', nuvi: 1, page: '#e3d0aa', panel: '#ffffff', fg: '#2e2a22', muted: '#5a5244', ac: '#0e7c86', acTxt: '#fff', ink: '#0a5a61', hneg: '#ffe2d6', bc: 'rgba(14,124,134,.35)', g: 'linear-gradient(135deg,#0c717a,#084f56)', hero: '#ffffff', soft: '#eddfc3', d: ['#e3d0aa', '#0b6870', '#0e7c86'] }
  ];
  TEMAS.forEach(t => { if (!t.d) t.d = [t.panel, t.ac, t.bg[1]]; });
  // a barra das horas do iPhone fica exatamente da cor do topo da página (como no nuvifit)
  function corBarraTopo() {
    requestAnimationFrame(() => {
      const t = document.createElement('div');
      t.style.cssText = 'position:absolute;width:0;height:0;background:color-mix(in srgb,var(--bg1) 16%,var(--page))';
      document.body.appendChild(t); const c = getComputedStyle(t).backgroundColor; t.remove();
      const n = (c.match(/[\d.]+/g) || []).map(Number); let rgb;
      if (/^color\(/.test(c)) rgb = n.slice(0, 3).map(x => Math.round(x * 255)); else rgb = n.slice(0, 3);
      const hex = rgb.length === 3 ? '#' + rgb.map(x => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0')).join('') : '';
      if (!hex) return;
      document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.removeAttribute('media'); m.content = hex; });
      document.documentElement.style.background = hex; document.documentElement.style.setProperty('--barra', hex);
    });
  }
  function aplicaTema(id) {
    const t = TEMAS.find(x => x.id === id) || TEMAS[0];
    let st = document.getElementById('tema-css'); if (!st) { st = document.createElement('style'); st.id = 'tema-css'; document.head.appendChild(st); }
    let css = '';
    if (t.page) {
      css = ':root{color-scheme:' + (t.esc ? 'dark' : 'light') + ';--page:' + t.page + ';--panel:' + t.panel + ';--fg:' + t.fg + ';--muted:' + t.muted + ';--line:' + (t.esc ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.08)') + ';--ac:' + t.ac + ';--ac-txt:' + t.acTxt;
      if (t.nuvi) css += ';--ac-ink:' + t.ink + ';--hero-neg:' + t.hneg + ';--bc:' + t.bc + ';--g:' + t.g + ';--hero-ink:' + t.hero + ';--th-soft:' + t.soft + ';--orb-op:0;--bg1:' + t.page + ';--bg2:' + t.page + ';--bg3:' + t.page;
      else css += ';--bg1:' + t.bg[0] + ';--bg2:' + t.bg[1] + ';--bg3:' + t.bg[2] + ';--o1:' + t.o[0] + ';--o2:' + t.o[1] + ';--o3:' + t.o[2] + ';--o4:' + t.o[3];
      css += '}';
    }
    st.textContent = css;
    // os temas claros/escuros mandam também nos ecrãs que seguiam o modo do iPhone (ecrã do saldo, teclado, formulário)
    if (t.page) document.documentElement.dataset.esc = t.esc ? 'dark' : 'light'; else delete document.documentElement.dataset.esc;
    corBarraTopo();
  }
  store.del('saldo.tema'); aplicaTema('areia-mar');

  // ---------- Comparar anos ----------
  (() => { const s2 = $('anos-mes'); s2.replaceChildren(el('option', '', 'Ano inteiro'), ...MES.map((m, i) => { const o = el('option', '', m[0].toUpperCase() + m.slice(1)); o.value = pad2(i + 1); return o; })); s2.options[0].value = ''; s2.onchange = drawAnos; })();
  function drawAnos() {
    // este cartão tem o seu próprio mês e mostra todos os anos, incluindo os meses que ainda não chegaram
    const todos = rowsTodas(), mm = $('anos-mes').value, anos = [...new Set(todos.map(r => r.mes.slice(0, 4)))].sort();
    const base = todos.filter(r => (!S.conta || r.conta === S.conta) && (!mm || r.mes.slice(5, 7) === mm));
    const por = d3.group(base, r => r.mes.slice(0, 4));
    const linhas = [['Receitas', rs => d3.sum(rs, r => r.tipo === 'Receita' ? r.montante : 0), 1], ['Despesas', rs => -d3.sum(rs, r => r.tipo === 'Despesa' ? r.montante : 0), 0]];
    const somaF = sm => rs => valorSoma(sm.tags, rs).v;
    const ult2 = anos.slice(-2).map(a => por.get(a) || []);
    // um ano ainda a decorrer contra um ano inteiro não se compara: a diferença só aparece mês a mês
    const aMeio = !mm && anos[anos.length - 1] >= String(new Date().getFullYear()), semMes = mm && anos.length > 1 && !(por.get(anos[anos.length - 1]) || []).length, comDif = anos.length > 1 && !aMeio && !semMes;
    // somas guardadas do maior para o menor valor (nos dois anos mais recentes)
    (M.somas || []).map(sm => [sm.nome, somaF(sm), 0, Math.max(...ult2.map(somaF(sm)), 0)]).sort((a, b) => b[3] - a[3]).forEach(l => linhas.push(l.slice(0, 3)));
    const tb = el('table', 'anos-t'), th = el('tr'); th.append(el('th', '', ''), ...anos.map(a => el('th', '', a)));
    if (comDif) th.append(el('th', '', 'Diferença'));
    tb.append(th);
    for (const [nome, f, maisBom] of linhas) {
      const vs = anos.map(a => f(por.get(a) || [])); if (!vs.some(Boolean)) continue;
      const tr = el('tr'); tr.append(el('td', '', nome), ...vs.map(v => el('td', '', v ? eur0(v) : '—')));
      if (comDif) { const d = vs[vs.length - 1] - vs[vs.length - 2], bom = maisBom ? d >= 0 : d <= 0; const td = el('td', '', (d > 0 ? '+' : d < 0 ? '−' : '') + eur0(Math.abs(d))); td.style.color = Math.abs(d) < 1 ? '' : bom ? 'var(--pos)' : 'var(--neg)'; tr.append(td); }
      tb.append(tr);
    }
    $('anos').replaceChildren(tb, ...(anos.length < 2 ? [el('p', 'hint', 'Por agora só há dados de ' + (anos[0] || 'um ano') + '. Quando chegarem dados de outro ano, aparecem aqui lado a lado.')] : aMeio ? [el('p', 'hint', 'O ano de ' + anos[anos.length - 1] + ' ainda não está completo. Escolhe um mês para veres a diferença.')] : semMes ? [el('p', 'hint', 'Ainda não há movimentos de ' + MES[+mm - 1] + ' de ' + anos[anos.length - 1] + '.')] : []));
  }

  // ---------- Avisos de orçamento ----------
  const avisosOn = () => store.get('saldo.avisos') === '1';
  $('avisos').checked = avisosOn();
  $('avisos').addEventListener('change', async e => {
    if (e.target.checked) {
      if ('Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (er) {} }
      store.set('saldo.avisos', '1');
      $('avisos-sub').textContent = 'Notification' in window && Notification.permission === 'granted' ? 'Ligado: recebes notificações quando a app está aberta' : 'Ligado: os avisos aparecem dentro da app (no iPhone, as notificações só funcionam com a app no ecrã principal)';
      verificaAvisos();
    } else store.set('saldo.avisos', '0');
  });
  function verificaAvisos() {
    if (!avisosOn()) return;
    const mA = hoje().slice(0, 7), pm = S.rows.filter(r => r.mes === mA);
    let vistos; try { vistos = JSON.parse(store.get('saldo.avisos.vistos') || '{}'); } catch (e) { vistos = {}; }
    const novos = [];
    for (const sm of (M.somas || []).filter(x => x.limite > 0)) {
      const v = valorSoma(sm.tags, pm).saiu, fr = v / sm.limite, nivel = fr >= 1 ? 100 : fr >= 0.8 ? 80 : 0;
      const kk = sm.id + ':' + mA;
      if (nivel && (vistos[kk] || 0) < nivel) { vistos[kk] = nivel; novos.push(nivel === 100 ? sm.nome + ': passaste o limite (' + eurR(v) + ' de ' + eurR(sm.limite) + ')' : sm.nome + ': já vais em ' + Math.round(fr * 100) + '% do limite (' + eurR(v) + ' de ' + eurR(sm.limite) + ')'); }
    }
    if (!novos.length) return;
    store.set('saldo.avisos.vistos', JSON.stringify(vistos));
    const msg = novos.join('\n');
    if ('Notification' in window && Notification.permission === 'granted') {
      const mostra = reg => novos.forEach(n => reg ? reg.showNotification('Saldo · orçamento', { body: n, icon: 'icons/icon-192.png', tag: n.split(':')[0] }) : new Notification('Saldo · orçamento', { body: n }));
      if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(mostra).catch(() => mostra(null)); else mostra(null);
    }
    setTimeout(() => toast(msg, true), 800);
  }

  // ---------- Cópias de segurança (pasta Backups no Dropbox) ----------
  const bkPasta = () => folder() + '/Backups';
  async function copiaDoDia(forcar) {
    if (!ligado()) return false;
    const dia = hoje(), ult = store.get('saldo.backup.dia');
    if (!forcar && ult === dia) return false;
    await dbx('https://content.dropboxapi.com/2/files/upload', { headers: { 'Dropbox-API-Arg': argHeader({ path: bkPasta() + '/manuais-' + dia + '.json', mode: 'overwrite', mute: true }), 'Content-Type': 'application/octet-stream' }, body: JSON.stringify(M, null, 1) });
    store.set('saldo.backup.dia', dia);
    // guarda só as últimas 30
    try {
      const j = await (await listFolder(bkPasta())).json(), fs = (j.entries || []).filter(e => /^manuais-\d{4}-\d{2}-\d{2}\.json$/.test(e.name)).sort((a, b) => b.name.localeCompare(a.name));
      for (const f of fs.slice(30)) await dbx('https://api.dropboxapi.com/2/files/delete_v2', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: f.path_lower }) });
    } catch (e) {}
    return true;
  }
  async function abrirBackups() {
    abrir('sh-backups'); $('bk-msg').textContent = ''; $('bk-lista').replaceChildren(el('p', 'hint', 'A carregar…'));
    if (!ligado()) { $('bk-lista').replaceChildren(el('p', 'hint', 'Liga o Dropbox em Ajustes para usares as cópias.')); return; }
    try {
      const j = await (await listFolder(bkPasta())).json();
      const fs = (j.entries || []).filter(e => /^manuais-\d{4}-\d{2}-\d{2}\.json$/.test(e.name)).sort((a, b) => b.name.localeCompare(a.name));
      if (!fs.length) { $('bk-lista').replaceChildren(el('p', 'hint', 'Ainda não há cópias.')); return; }
      $('bk-lista').replaceChildren(...fs.map(f => {
        const d = f.name.slice(8, 18), b = el('div', 'mf-row');
        b.append(el('span', 'mf-lab', (+d.slice(8)) + ' de ' + MES[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4)));
        const rp = el('button', 'hs-b leve2', 'Repor'); rp.type = 'button'; rp.style.marginLeft = 'auto';
        rp.onclick = async () => {
          if (!window.confirm('Repor a cópia de ' + d + '? O que está agora é substituído (antes disso faço uma cópia de hoje).')) return;
          try {
            await copiaDoDia(true);
            const r = await dbx('https://content.dropboxapi.com/2/files/download', { headers: { 'Dropbox-API-Arg': argHeader({ path: f.path_lower }) } });
            M = migraNomes(normaliza(JSON.parse(await r.text())));
            fechar('sh-backups'); saveManuais('Cópia de ' + d + ' reposta');
          } catch (e) { $('bk-msg').textContent = 'Não consegui repor: ' + e.message; }
        };
        b.append(rp); return b;
      }));
    } catch (e) { $('bk-lista').replaceChildren(el('p', 'hint', /not_found/.test(e.summary || '') ? 'Ainda não há cópias.' : 'Não consegui ler as cópias: ' + e.message)); }
  }
  $('abrir-backups').addEventListener('click', abrirBackups);
  $('bk-agora').addEventListener('click', async () => { try { await copiaDoDia(true); $('bk-msg').textContent = 'Cópia feita.'; abrirBackups(); } catch (e) { $('bk-msg').textContent = 'Não consegui fazer a cópia: ' + e.message; } });

  // ordem de data e hora: dias mais recentes primeiro e, no mesmo dia, o último registado primeiro
  const maisRecente = (a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : (b.ord || 0) - (a.ord || 0));
  // ---------- Menu de baixo (separadores) ----------
  const TABS = ['inicio', 'contas', 'gastos', 'movimentos', 'ajustes'];
  let TAB = (() => { const h = (location.hash || '').slice(1), g = store.get('saldo.tab'); return TABS.includes(h) ? h : TABS.includes(g) ? g : 'inicio'; })();
  function aplicaTab() {
    document.querySelectorAll('#app [data-tab]').forEach(e => e.classList.toggle('fora', !e.dataset.tab.split(' ').includes(TAB)));
    document.querySelectorAll('#tabbar [data-ir]').forEach(b => b.setAttribute('aria-selected', b.dataset.ir === TAB ? 'true' : 'false'));
    TABS.forEach(t => document.body.classList.toggle('tab-' + t, t === TAB));
    // o título da página é o nome do separador
    const nome = { contas: 'Contas', inicio: 'Painel', gastos: 'Gastos', movimentos: 'Movimentos', ajustes: 'Ajustes' }[TAB] || 'Saldo';
    const h1 = document.querySelector('.ios .title'); if (h1) h1.textContent = nome;
    document.title = nome + ' · Saldo';
  }
  function irPara(t) {
    if (!TABS.includes(t)) return;
    if (EDIT && EDIT !== t) editar(null);
    const mudou = t !== TAB; TAB = t; store.set('saldo.tab', t);
    try { history.replaceState(null, '', '#' + t); } catch (e) {}
    aplicaTab();
    if (mudou) { const pg = document.querySelector('main.ios'); if (pg) pg.scrollTop = 0; }
  }
  // O Safari no iPhone às vezes engole o "click" (ao tocar durante o deslizar da página ou junto à barra de baixo).
  // Por isso o menu reage logo ao levantar o dedo, e o click fica como reserva.
  let toqueTab = null;
  document.querySelectorAll('#tabbar [data-ir]').forEach(b => {
    b.addEventListener('pointerdown', e => { toqueTab = { b, x: e.clientX, y: e.clientY }; });
    b.addEventListener('pointerup', e => {
      const t = toqueTab; toqueTab = null;
      if (t && t.b === b && Math.abs(e.clientX - t.x) < 12 && Math.abs(e.clientY - t.y) < 12) irPara(b.dataset.ir);
    });
    b.addEventListener('pointercancel', () => { toqueTab = null; });
    b.addEventListener('click', () => irPara(b.dataset.ir));
  });
  document.querySelectorAll('#ajustes [data-clica]').forEach(b => b.addEventListener('click', () => { const alvo = $(b.dataset.clica); if (alvo) alvo.click(); }));
  $('pg-q').addEventListener('input', e => pesquisaGlobal(e.target.value));
  $('pg-q').addEventListener('keydown', e => { if (e.key === 'Escape') { e.target.value = ''; pesquisaGlobal(''); } });
  document.addEventListener('click', e => { if (!e.target.closest('#pg')) $('pg-res').hidden = true; });
  $('pg-q').addEventListener('focus', e => { if (e.target.value) pesquisaGlobal(e.target.value); });
  aplicaTab();

  // uma linha de movimento, usada na lista e no painel dos últimos movimentos
  function linhaMov(r) {
    const li = el('li', 'tx-wrap'), row = el('div', 'tx'), mid = el('div'); mid.style.minWidth = '0';
    mid.append(el('div', 'tx-t', r.categoria), el('div', 'tx-s', [r.manual ? (r.serie ? 'Manual · repete' : 'Manual') : '', (r.tags || []).map(t => '#' + t).join(' '), r.conta].filter(Boolean).join(' · ')));
    const ti = el('div', 'tx-ico', ico(r.categoria)); ti.style.background = gcol(r.grupo); aplicaCapa(ti, r.categoria);
    row.append(ti, mid, el('div', 'tx-v' + (r.tipo === 'Transferência' ? ' mov' : r.montante > 0 ? ' pos' : ''), (r.montante > 0 ? '+' : '') + eur(r.montante)));
    const act = el('div', 'tx-act');
    const bR = el('button', 'a-rep', 'Repetir'); bR.type = 'button'; bR.onclick = () => repetir(r);
    const bE = el('button', 'a-edit', 'Editar'); bE.type = 'button'; bE.onclick = () => abrirForm(r, !r.manual);
    act.append(bR, bE);
    if (r.manual) { const bD = el('button', 'a-del', 'Apagar'); bD.type = 'button'; bD.onclick = () => apagarMov(r.id); act.append(bD); li.classList.add('tres'); }
    li.append(row, act); ligarDeslizar(li, row);
    return li;
  }
  const dataLonga = s => { const [y, m, dd] = s.split('-'); return (+dd) + ' de ' + MES[+m - 1] + ' ' + y; };
  // computador: os últimos movimentos ficam sempre à direita, sem filtros e sem os que têm data futura
  function drawRecentes() {
    const h = hoje(), rows = S.rows.filter(r => r.data <= h).sort(maisRecente).slice(0, 15), out = [];
    let last = '';
    for (const r of rows) { if (r.data !== last) { out.push(el('li', 'txhead', dataLonga(r.data))); last = r.data; } out.push(linhaMov(r)); }
    $('rec-lista').replaceChildren(...(out.length ? out : [el('li', 'empty', 'Ainda não há movimentos.')]));
  }
  $('rec-todos').addEventListener('click', () => {
    $('search').value = ''; set({ mes: '', ano: '', conta: '', grupo: '', categoria: '', q: '', tag: '', lista: '' });
    irPara('movimentos');
  });
  // a lista mostra os movimentos aos poucos; ao mudar um filtro volta ao princípio
  const LISTA_PASSO = 150; let listaN = LISTA_PASSO, listaFiltro = null;
  function drawList() {
    const fc = $('filtroCat'), chips = [];
    if (S.conta) { const b = el('button', 'filter', S.conta + '  ×'); b.type = 'button'; b.setAttribute('aria-label', 'Mostrar movimentos de todas as contas'); b.onclick = () => set({ conta: '' }); chips.push(b); }
    if (S.categoria) { const b = el('button', 'filter', S.categoria + '  ×'); b.type = 'button'; b.onclick = () => set({ categoria: '' }); chips.push(b); }
    fc.replaceChildren(...chips);
    const q = S.q.trim().toLowerCase();
    let rows = rowsVis().filter(r => noPeriodo(r) && (!S.grupo || r.grupo === S.grupo) && (!S.categoria || r.categoria === S.categoria) && passaFiltro(r)
      && (!q || (r.categoria + ' ' + r.tags.map(t => '#' + t).join(' ') + ' ' + r.conta + ' ' + r.grupo).toLowerCase().includes(q)));
    rows = rows.slice().sort(maisRecente);
    const filtro = JSON.stringify([S.mes, S.ano, S.conta, S.grupo, S.categoria, S.tag, S.lista, S.multi, q]), mudou = listaFiltro !== null && filtro !== listaFiltro;
    listaFiltro = filtro; if (mudou) listaN = LISTA_PASSO;
    // quem mudou o filtro a meio da lista vê logo o início dos resultados novos
    if (mudou && TAB === 'movimentos') requestAnimationFrame(() => {
      const pg = document.querySelector('main.ios'), cartao = $('movimentos').getBoundingClientRect(), barra = document.querySelector('.controls').getBoundingClientRect();
      if (cartao.height && cartao.top < barra.bottom) pg.scrollTop += cartao.top - barra.bottom - 12;
    });
    if (!rows.length) {
      const semNada = (S.mes || S.ano) && !S.rows.concat(S.fut).some(r => (!S.mes || r.mes === S.mes) && (!S.ano || r.mes.slice(0, 4) === S.ano));
      $('lista').replaceChildren(el('li', 'empty', semNada ? 'Ainda não há movimentos com data de ' + (S.mes ? mesLongo(S.mes).replace(' ', ' de ') : S.ano) + '. Aparecem aqui quando vierem no ficheiro do MoneyStats ou quando os juntares no +.' : 'Nenhum movimento encontrado.')); return;
    }
    let last = '';
    const linhas = (de, ate) => { const out = []; for (const r of rows.slice(de, ate)) {
      if (r.data !== last) { out.push(el('li', 'txhead', dataLonga(r.data))); last = r.data; }
      out.push(linhaMov(r));
    } return out; };
    const mais = () => {
      if (rows.length <= listaN) return [];
      const li = el('li', 'tx-more'), n = Math.min(LISTA_PASSO, rows.length - listaN), b = el('button', 'btn sec', 'Mostrar mais ' + n); b.type = 'button';
      b.onclick = () => {
        const de = listaN; listaN += LISTA_PASSO; const novas = linhas(de, listaN);
        li.replaceWith(...novas, ...mais());
        const p = novas.find(x => x.classList.contains('tx-wrap')); if (p) p.firstChild.focus({ preventScroll: true });
      };
      li.append(el('span', '', 'A mostrar ' + listaN + ' de ' + rows.length + ' movimentos'), b); return [li];
    };
    $('lista').replaceChildren(...linhas(0, listaN), ...mais());
  }

  // ---------- Carregar dados ----------
  function showSource(meta, warn) {
    const f = $('fonte');
    f.classList.toggle('warn', !!warn);
    if (!meta) { f.textContent = warn || (modoLocal() ? 'Neste iPhone' : 'Sem dados'); return; }
    const d = new Date(meta.modified);
    const hm = x => String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0');
    const quando = isNaN(d) ? '' : d.getDate() + ' ' + MES3[d.getMonth()] + ' ' + hm(d);
    f.textContent = warn ? warn : quando + (S.checked ? ' · verificado ' + hm(S.checked) : '');
  }

  function useData(res, cache) {
    S.base = parseExport(res.text); S.texto = res.text; compose();
    const rows = S.rows.concat(S.fut); S.meta = { name: res.name, modified: res.modified, rev: res.rev, origem: res.origem };
    const mA = isoDia(new Date()).slice(0, 7);
    if (S.mes && S.mes < mA && !rows.some(r => r.mes === S.mes)) S.mes = '';
    if (S.ano && S.ano < mA.slice(0, 4) && !rows.some(r => r.mes.startsWith(S.ano))) S.ano = '';
    if (cache) store.set(CFG.cache, JSON.stringify({ ...S.meta, text: res.text }));
    showSource(S.meta);
    render();
  }

  let busy = false, lastRefresh = 0;
  async function refresh(auto) {
    const btn = $('refresh');
    if (!appKey() || !store.get(CFG.tok)) { if (!auto) openSheet(); return; }
    if (busy) return;
    busy = true; lastRefresh = Date.now();
    btn.classList.add('busy'); btn.setAttribute('aria-busy', 'true');
    try {
      // na atualização automática só descarrega o ficheiro se for outro ou tiver mudado
      const res = await latestFromDropbox(auto && S.rows.length ? S.meta : null);
      let manMudou = false, perfMudou = false;
      try { perfMudou = await loadPerfil(); } catch (e) {}
      try { manMudou = await loadManuais(); } catch (e) {}
      carregaCapas();
      S.checked = new Date();
      if (!res.igual) useData(res, true);
      else if (perfMudou && S.texto) useData({ text: S.texto, name: S.meta.name, modified: S.meta.modified, rev: S.meta.rev, origem: S.meta.origem }, false);
      else { if (manMudou) { compose(); render(); } showSource(S.meta); }
    }
    catch (e) { showSource(S.meta, e.message); if (!S.rows.length) render(); }
    finally { busy = false; btn.classList.remove('busy'); btn.removeAttribute('aria-busy'); }
  }

  // Atualização automática de 2 em 2 minutos (só com a página visível) e ao voltar à página
  const INTERVALO = 2 * 60 * 1000;
  // se a app ficou aberta de um dia para o outro, volta a fazer as contas com a data nova
  let diaVisto = isoDia(new Date());
  const novoDia = () => { const d = isoDia(new Date()); if (d === diaVisto) return; if (S.mes === diaVisto.slice(0, 7)) S.mes = d.slice(0, 7); diaVisto = d; compose(); render(); };
  setInterval(() => { if (document.visibilityState === 'visible') { novoDia(); refresh(true); } }, INTERVALO);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') novoDia();
    if (document.visibilityState === 'visible' && Date.now() - lastRefresh > INTERVALO) refresh(true);
  });

  // ---------- Definições ----------
  function openSheet(msg) {
    $('cfg-key').value = appKey();
    $('cfg-folder').value = folder();
    $('cfg-redirect').textContent = redirectUri();
    $('cfg-msg').textContent = msg || (store.get(CFG.tok) ? 'Dropbox ligado.' : 'Dropbox não ligado.');
    $('sheet').hidden = false;
  }
  const closeSheet = () => { $('sheet').hidden = true; };

  $('aj-dropbox').onclick = () => openSheet();
  if ($('onboard-settings')) $('onboard-settings').onclick = () => openSheet();
  $('onboard-settings2').onclick = () => openSheet();
  $('cfg-close').onclick = closeSheet;
  $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  $('cfg-connect').onclick = async () => {
    store.set(CFG.key, $('cfg-key').value.trim());
    store.set(CFG.folder, $('cfg-folder').value.trim() || '/Saldo');
    try { await connect(); } catch (e) { $('cfg-msg').textContent = e.message; }
  };
  $('cfg-logout').onclick = () => { if (modoLocal()) { store.del(CFG.tok); $('cfg-msg').textContent = 'Dropbox desligado. Os teus dados continuam neste iPhone.'; desenhaDados(); return; } store.del(CFG.tok); store.del(CFG.cache); store.del(MAN_KEY); M = migraNomes(normaliza(null)); S.base = []; S.rows = []; S.meta = null; showSource(null); render(); $('cfg-msg').textContent = 'Desligado. Os dados guardados neste dispositivo foram apagados.'; };
  const pickFile = () => $('file').click();
  $('cfg-file').onclick = pickFile;
  if ($('onboard-file')) $('onboard-file').onclick = pickFile;
  $('file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      if (modoLocal()) { const n = importarMovimentos(parseExport(await f.text())); await saveManuais(null); toast(n ? n + ' movimentos importados' : 'Não havia movimentos novos'); closeSheet(); }
      else { useData({ text: await f.text(), name: f.name, modified: new Date(f.lastModified).toISOString(), origem: 'Ficheiro local' }, true); closeSheet(); }
    }
    catch (err) { openSheet(err.message); }
    e.target.value = '';
  };
  $('refresh').onclick = () => refresh(false);
  $('conta').onchange = e => set({ conta: e.target.value });
  $('per-ant').onclick = () => mudaPeriodo(-1); $('per-seg').onclick = () => mudaPeriodo(1);
  $('per').onclick = () => { const ms = mesesDe(S.rows); PE_ANO = (S.mes || S.ano || ms[ms.length - 1] || hoje()).slice(0, 4); peDesenha(); abrir('sh-per'); };
  const peMuda = d => { const anos = anosEscolha(), v = anos[anos.indexOf(PE_ANO) + d]; if (v) { PE_ANO = v; peDesenha(); } };
  $('pe-ant').onclick = () => peMuda(-1); $('pe-seg').onclick = () => peMuda(1);
  $('pe-tudo').onclick = () => escolhePeriodo({ mes: '', ano: '' }); $('pe-todo').onclick = () => escolhePeriodo({ mes: '', ano: PE_ANO });
  $('search').addEventListener('input', e => { S.q = e.target.value; drawList(); });
  // volta a desenhar o gráfico sempre que o espaço dele muda (rodar o ecrã, mudar de separador, meia largura no Painel)
  let rt; const redesenhaBarras = () => { clearTimeout(rt); rt = setTimeout(() => { const b = $('barras'); if (S.rows.length && b.clientWidth && (b.dataset.pendente || +b.dataset.w !== b.clientWidth)) drawBars(); }, 120); };
  window.addEventListener('resize', redesenhaBarras);
  $('ml-ant').addEventListener('click', () => mudaMesLinhas(-1)); $('ml-seg').addEventListener('click', () => mudaMesLinhas(1));
  if ('ResizeObserver' in window) new ResizeObserver(redesenhaBarras).observe($('barras'));

  // ---------- Inserir e editar dados ----------
  const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const novoId = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const posC = c => { const i = ORDEM_CONTAS.findIndex(re => re.test(c)); return i < 0 ? 99 : i; };
  const listaContas = () => [...new Set(contas().map(c => c.conta).concat(M.contas))].sort((a, b) => posC(a) - posC(b) || a.localeCompare(b, 'pt'));
  const listaCats = () => [...new Set(rowsTodas().filter(r => r.tipo !== 'Transferência').map(r => r.categoria).concat(M.comerciantes || []))].sort((a, b) => a.localeCompare(b, 'pt'));

  let toastT;
  function toastAcao(msg, rotulo, fn) {
    const t = $('toast'); t.replaceChildren(el('span', '', msg)); t.classList.remove('erro');
    const b = el('button', 'toast-b', rotulo); b.type = 'button'; b.onclick = () => { t.hidden = true; clearTimeout(toastT); fn(); }; t.append(b);
    t.classList.add('com-acao'); t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; t.classList.remove('com-acao'); }, 6000);
  }
  function toast(msg, erro) {
    $('toast').classList.remove('com-acao');
    const t = $('toast'); t.textContent = msg; t.classList.toggle('erro', !!erro); t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, erro ? 6000 : 2600);
  }
  // Enquanto há uma folha aberta, a página de trás não rola (iOS incluído)
  function bloquearFundo() {
    const aberta = [...document.querySelectorAll('.sheet-wrap, .tv, .story')].some(w => !w.hidden);
    const b = document.body;
    b.classList.toggle('bloqueado', aberta);
  }
  // Janelas abertas: o foco entra na de cima, o que está por trás fica inativo e, ao fechar, o foco volta ao botão que a abriu
  const JAN = []; let focoFora = null;
  document.addEventListener('focusin', e => { if (!JAN.length || JAN[JAN.length - 1].w.contains(e.target)) focoFora = e.target; });
  function gerirFoco() {
    const todas = [...document.querySelectorAll('.sheet-wrap, .tv')], abertas = todas.filter(w => !w.hidden);
    const novas = abertas.filter(w => !JAN.some(j => j.w === w)), fechadas = JAN.filter(j => j.w.hidden);
    if (!novas.length && !fechadas.length) return;
    fechadas.forEach(j => JAN.splice(JAN.indexOf(j), 1));
    const a = document.activeElement;
    for (const w of novas) JAN.push({ w, de: fechadas.length && !JAN.length ? fechadas[0].de : a && a !== document.body && !w.contains(a) ? a : focoFora && !w.contains(focoFora) ? focoFora : null });
    const topo = JAN.length ? JAN[JAN.length - 1].w : null;
    for (const n of document.body.children) {
      if (/^(SCRIPT|STYLE|DATALIST)$/.test(n.tagName) || n.id === 'toast') continue;
      n.inert = !!topo && n !== topo && !(n.id === 'calc' && topo.id === 'sh-form');
    }
    if (novas.length) {
      if (!topo.contains(document.activeElement)) { const s = topo.querySelector('.sheet') || topo; s.tabIndex = -1; s.focus({ preventScroll: true }); }
    } else {
      const de = fechadas[0].de, vivo = de && de.isConnected && !de.closest('[inert]') && de.getClientRects().length;
      const alvo = vivo ? de : topo ? topo.querySelector('.sheet') || topo : document.querySelector('main.ios');
      if (alvo) { if (!vivo) alvo.tabIndex = -1; alvo.focus({ preventScroll: true }); }
    }
  }
  new MutationObserver(() => { bloquearFundo(); gerirFoco(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  const abrir = id => { $(id).hidden = false; };
  const fechar = id => { $(id).hidden = true; if (id === 'sh-form') fecharCalc(); };
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => fechar(b.closest('.sheet-wrap').id)));
  document.querySelectorAll('.sheet-wrap').forEach(w => w.addEventListener('click', e => { if (e.target === w) fechar(w.id); }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { document.querySelectorAll('.sheet-wrap').forEach(w => { w.hidden = true; }); fecharCalc(); } });

  function adicionar(mov) { const id = novoId(); M.movimentos.push({ id, ...mov }); return id; }
  // apaga um movimento posto na app, com «Anular» durante uns segundos
  function apagarMov(id) {
    const i = M.movimentos.findIndex(m => m.id === id); if (i < 0) return;
    const m = M.movimentos[i], rep = m.repetir && m.repetir !== 'nunca';
    if (rep && !window.confirm('Este movimento repete-se. Apagar também todas as repetições?')) return;
    M.movimentos.splice(i, 1); fecharLinhas();
    saveManuais(null);
    toastAcao('Movimento apagado', 'Anular', () => { M.movimentos.splice(Math.min(i, M.movimentos.length), 0, m); saveManuais('Movimento reposto'); });
  }
  function repetir(r) {
    adicionar({ data: hoje(), tipo: r.tipo, montante: r.montante, conta: r.conta, categoria: r.categoria, etiquetas: r.etiquetas || '' });
    fecharLinhas(); saveManuais('Repetido com a data de hoje');
  }

  // Deslizar as linhas da lista para mostrar Repetir e Editar
  let linhaAberta = null;
  function fecharLinhas() { if (linhaAberta) { linhaAberta.classList.remove('open'); linhaAberta.firstChild.setAttribute('aria-expanded', 'false'); } linhaAberta = null; }
  function abrirLinha(li) { if (linhaAberta !== li) fecharLinhas(); li.classList.add('open'); li.firstChild.setAttribute('aria-expanded', 'true'); linhaAberta = li; }
  const alternaLinha = li => { if (li.classList.contains('open')) fecharLinhas(); else abrirLinha(li); };
  function ligarDeslizar(li, row) {
    let x0 = null, ultDedo = 0;
    // teclado e leitor de ecrã: Enter ou espaço mostra Repetir e Editar
    row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-expanded', 'false');
    row.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternaLinha(li); } });
    row.addEventListener('click', () => { if (Date.now() - ultDedo > 700) alternaLinha(li); });
    row.addEventListener('pointerdown', e => { x0 = e.clientX; ultDedo = Date.now(); });
    row.addEventListener('pointerup', e => {
      ultDedo = Date.now(); if (x0 == null) return; const dx = e.clientX - x0; x0 = null;
      if (dx < -30) abrirLinha(li);
      else if (dx > 30) fecharLinhas();
      else if (Math.abs(dx) < 6) alternaLinha(li);
    });
  }

  // 1. Formulário completo (estilo MoneyStats)
  const REP = { nunca: 'Nunca', semanal: 'Todas as semanas', mensal: 'Todos os meses', anual: 'Todos os anos' };
  const F = {};
  let fEdit = null;
  function fDesenha() {
    $('f-title').textContent = F.tipo;
    $('f-tipo').querySelectorAll('button').forEach(b => { const on = b.dataset.v === F.tipo; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const sinal = F.tipo === 'Receita' ? '+' : F.tipo === 'Despesa' ? '−' : '';
    const calcAberta = !$('calc').hidden;
    $('f-valor').textContent = calcAberta ? (C ? sinal + ' ' + bonito(C) : sinal || '0') : (F.valor && parseFloat(F.valor.replace(',', '.')) ? sinal + ' ' + L.format(',.2f')(parseFloat(F.valor.replace(',', '.'))) : (sinal || '0'));
    $('f-valor').classList.toggle('a-escrever', calcAberta);
    $('f-valor-res').textContent = calcAberta && temOp(C) ? '= ' + L.format(',.2f')(calcAvalia(C)) : '';
    if (calcAberta) calcFaixa();
    $('f-conta').textContent = F.conta || 'Escolher';
    $('f-cat').textContent = F.categoria || 'Sem';
    $('f-etq').textContent = F.etiquetas || 'Sem';
    $('f-rep').textContent = REP[F.repetir || 'nunca'];
    const ic = $('f-cat-ico');
    ic.classList.remove('com-capa');
    if (F.categoria) { ic.textContent = ico(F.categoria); ic.style.background = gcol(grupoDe(F.categoria, F.etiquetas, F.tipo)); ic.classList.add('cheio'); aplicaCapa(ic, F.categoria); }
    else { ic.textContent = ''; ic.style.background = ''; ic.classList.remove('cheio'); }
  }
  $('f-tipo').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { F.tipo = b.dataset.v; fDesenha(); }));
  // ---------- Calendário do formulário (substitui o seletor de data do sistema) ----------
  const DP_MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const DP_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const dpIso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dpData = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(); };
  const dpMais = n => { const d = new Date(); d.setDate(d.getDate() + n); return dpIso(d); };
  let dpVer = null; // primeiro dia do mês que está à vista
  function dpTexto(iso) {
    if (iso === dpMais(0)) return 'Hoje';
    if (iso === dpMais(-1)) return 'Ontem';
    if (iso === dpMais(1)) return 'Amanhã';
    const d = dpData(iso);
    return d.getDate() + ' ' + DP_CURTO[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
  }
  function dpSet(iso) {
    $('f-data').value = iso; $('f-data-btn').textContent = dpTexto(iso);
    const d = dpData(iso); dpVer = new Date(d.getFullYear(), d.getMonth(), 1);
    if ($('dp').classList.contains('open')) dpDesenha(0);
  }
  function dpDesenha(dir) {
    const sel = $('f-data').value, hj = dpMais(0), y = dpVer.getFullYear(), m = dpVer.getMonth();
    $('dp-mes').textContent = DP_MESES[m] + ' ' + y;
    const vazios = (new Date(y, m, 1).getDay() + 6) % 7, dias = new Date(y, m + 1, 0).getDate(), cel = [];
    for (let i = 0; i < vazios; i++) cel.push(el('span'));
    for (let d = 1; d <= dias; d++) {
      const iso = dpIso(new Date(y, m, d)), b = el('button', (iso === sel ? 'on' : '') + (iso === hj ? ' hoje' : ''), String(d));
      b.type = 'button'; b.dataset.d = iso; b.setAttribute('aria-label', d + ' de ' + DP_MESES[m] + ' de ' + y);
      if (iso === sel) b.setAttribute('aria-pressed', 'true');
      cel.push(b);
    }
    const g = $('dp-dias'); g.replaceChildren(...cel);
    for (const b of document.querySelectorAll('.dp-atalhos button')) b.classList.toggle('on', dpMais(+b.dataset.dp) === sel);
    if (dir) { g.classList.remove('anim'); g.style.setProperty('--dx', (dir > 0 ? 24 : -24) + 'px'); void g.offsetWidth; g.classList.add('anim'); }
  }
  function dpAbre(sim) {
    const dp = $('dp'); sim = sim === undefined ? !dp.classList.contains('open') : sim;
    if (sim) { const d = dpData($('f-data').value); dpVer = new Date(d.getFullYear(), d.getMonth(), 1); dpDesenha(0); }
    dp.classList.toggle('open', sim); $('f-data-btn').setAttribute('aria-expanded', String(sim));
  }
  const dpMes = n => { dpVer = new Date(dpVer.getFullYear(), dpVer.getMonth() + n, 1); dpDesenha(n); };
  $('f-data-btn').addEventListener('click', () => dpAbre());
  $('dp-ant').addEventListener('click', () => dpMes(-1));
  $('dp-seg').addEventListener('click', () => dpMes(1));
  $('dp-dias').addEventListener('click', e => {
    const b = e.target.closest('button[data-d]'); if (!b) return;
    dpSet(b.dataset.d); setTimeout(() => dpAbre(false), 160);
  });
  document.querySelector('.dp-atalhos').addEventListener('click', e => {
    const b = e.target.closest('button[data-dp]'); if (!b) return;
    dpSet(dpMais(+b.dataset.dp)); setTimeout(() => dpAbre(false), 160);
  });
  // deslizar o dedo para mudar de mês
  let dpX = null;
  $('dp-dias').addEventListener('touchstart', e => { dpX = e.touches[0].clientX; }, { passive: true });
  $('dp-dias').addEventListener('touchend', e => { if (dpX === null) return; const dx = e.changedTouches[0].clientX - dpX; dpX = null; if (Math.abs(dx) > 50) dpMes(dx < 0 ? 1 : -1); }, { passive: true });
  function abrirForm(r, comoNovo) {
    fecharLinhas();
    fEdit = r && r.manual && !comoNovo ? r.id : null;
    const base = fEdit ? (M.movimentos.find(m => m.id === fEdit) || r) : r;
    Object.assign(F, {
      tipo: base ? base.tipo : 'Despesa',
      valor: base && base.montante ? String(Math.abs(+base.montante).toFixed(2)).replace('.', ',').replace(/,00$/, '') : '',
      conta: base && base.conta ? base.conta : (listaContas()[0] || ''),
      categoria: base ? base.categoria || '' : '', etiquetas: base ? base.etiquetas || '' : '',
      repetir: fEdit && base.repetir ? base.repetir : 'nunca'
    });
    const agora = new Date();
    dpSet(fEdit ? base.data : hoje()); dpAbre(false);
    $('f-hora').value = fEdit && base.hora ? base.hora : String(agora.getHours()).padStart(2, '0') + ':' + String(agora.getMinutes()).padStart(2, '0');
    $('f-titulo').value = fEdit ? base.titulo || '' : ''; $('f-receb').value = fEdit ? base.recebedor || '' : ''; $('f-uso').value = fEdit ? base.uso || '' : '';
    $('f-del').hidden = !fEdit; $('f-msg').textContent = '';
    fDesenha();
    fecharCalc(); C = ''; abrir('sh-form');
    // abre sempre já pronto a escrever o valor (cursor a piscar no Montante)
    C = F.valor && F.valor !== '0' && parseFloat(String(F.valor).replace(',', '.')) ? String(F.valor) : ''; abrirCalc(); fDesenha();
  }

  // Lista de escolha (conta, categoria, hashtags, repetir)
  let P = null;
  function pick(cfg) {
    P = { ...cfg, sel: new Set(cfg.multi ? cfg.atual : [cfg.atual]) };
    $('p-title').textContent = cfg.titulo; $('p-q').value = ''; $('p-q').hidden = cfg.semPesquisa; $('p-ok').hidden = !cfg.multi;
    pDesenha(); abrir('sh-pick');
    if (!cfg.semPesquisa && window.matchMedia('(pointer:fine)').matches) $('p-q').focus();
  }
  function pDesenha() {
    const q = $('p-q').value.trim(), ql = q.toLowerCase();
    let ops = P.opcoes.filter(o => !ql || o.label.toLowerCase().includes(ql));
    const linhas = ops.map(o => {
      const b = el('button', 'mf-row'); b.type = 'button';
      const i = el('span', 'mf-ico', o.ini || ico(o.label)); i.style.background = o.cor || '#8E8E93'; if (P && P.titulo === 'Categoria') aplicaCapa(i, o.v);
      b.append(i, el('span', 'mf-lab', o.label));
      if (P.sel.has(o.v)) b.append(el('span', 'p-check', '✓'));
      b.onclick = () => escolhe(o.v);
      return b;
    });
    if (P.novo) {
      // categorias: abre a folha «Nova categoria» (nome, ícone e hashtags no mesmo sítio)
      const b = el('button', 'mf-row p-novo'); b.type = 'button';
      const i = el('span', 'mf-ico', '+'); i.style.background = 'var(--ac)';
      b.append(i, el('span', 'mf-lab', 'Nova categoria'));
      if (q && !P.opcoes.some(o => o.label.toLowerCase() === ql)) b.append(el('span', 'mf-val', q));
      b.append(el('span', 'mf-chev', '›')); b.onclick = () => P.novo(q);
      linhas.unshift(b);
    } else if (P.criar && q && !P.opcoes.some(o => o.label.toLowerCase() === ql)) {
      const b = el('button', 'mf-row'); b.type = 'button';
      const i = el('span', 'mf-ico', '+'); i.style.background = 'var(--ac)';
      b.append(i, el('span', 'mf-lab', 'Criar «' + q + '»')); b.onclick = () => escolhe(q, true);
      linhas.unshift(b);
    }
    if (!linhas.length) linhas.push(el('p', 'empty', 'Sem resultados.'));
    $('p-list').replaceChildren(...linhas);
  }
  function escolhe(v, nova) {
    if (P.multi) {
      if (nova) P.opcoes.unshift({ v, label: v });
      P.sel.has(v) ? P.sel.delete(v) : P.sel.add(v); $('p-q').value = ''; pDesenha(); return;
    }
    fechar('sh-pick'); P.fim(v, nova); fDesenha();
  }
  $('p-q').addEventListener('input', pDesenha);
  $('p-back').addEventListener('click', () => { if (P && P.multi) P.fim([...P.sel]); fechar('sh-pick'); fDesenha(); });
  $('p-ok').addEventListener('click', () => { P.fim([...P.sel]); fechar('sh-pick'); fDesenha(); });

  $('f-conta-btn').addEventListener('click', () => pick({ titulo: 'Conta', atual: F.conta, criar: true,
    opcoes: listaContas().map((c, i) => ({ v: c, label: c, cor: COLORS[i % COLORS.length] })),
    fim: (v, nova) => { F.conta = v; if (nova && !M.contas.includes(v)) { M.contas.push(v); saveManuais('Conta ' + v + ' criada'); } } }));
  $('conta-ini').addEventListener('click', () => pick({ titulo: 'Conta ao abrir', atual: M.contaInicial || '',
    opcoes: [{ v: '', label: 'A primeira da lista', cor: 'var(--ac)' }, { v: '*', label: 'Todas as contas', cor: 'var(--ac)' }].concat(contas().filter(c => !c.oculta).map((c, i) => ({ v: c.conta, label: c.conta, cor: COLORS[i % COLORS.length] }))),
    fim: v => { M.contaInicial = v; const c = contaDeAbertura(); set({ conta: c }); saveManuais('A app passa a abrir em ' + (c || 'todas as contas')); } }));
  $('f-cat-btn').addEventListener('click', () => pick({ titulo: 'Categoria', atual: F.categoria,
    opcoes: listaCats().map(c => ({ v: c, label: c, cor: gcol(grupoDe(c, '', F.tipo === 'Transferência' ? 'Despesa' : F.tipo)) })),
    novo: q => { fechar('sh-pick'); abrirNova(q, v => { F.categoria = v; fDesenha(); }); },
    fim: v => { F.categoria = v; } }));
  $('f-etq-btn').addEventListener('click', () => {
    const todas = todasTags();
    pick({ titulo: 'Hashtags', multi: true, criar: true, atual: String(F.etiquetas || '').split(',').map(x => x.trim()).filter(Boolean),
      opcoes: todas.map(t => ({ v: t, label: t, ini: '#', cor: 'var(--ac)' })), fim: arr => { F.etiquetas = arr.join(', '); } });
  });
  $('f-rep-btn').addEventListener('click', () => pick({ titulo: 'Repetir', atual: F.repetir || 'nunca', semPesquisa: true,
    opcoes: Object.entries(REP).map(([v, label]) => ({ v, label, ini: '↻', cor: 'var(--ac)' })), fim: v => { F.repetir = v; } }));

  // Teclado calculadora (estilo MoneyStats), preso ao fundo do formulário
  const OPS = '+−×÷';
  let C = '';
  function calcAvalia(s) {
    const t = String(s || '').match(/\d+(?:,\d*)?|[+−×÷]/g) || [];
    while (t.length && OPS.includes(t[t.length - 1])) t.pop();
    if (!t.length || OPS.includes(t[0])) return 0;
    const v = t.map(x => OPS.includes(x) ? x : parseFloat(x.replace(',', '.')) || 0);
    const p = [v[0]];
    for (let i = 1; i < v.length; i += 2) {
      const o = v[i], n = v[i + 1];
      if (o === '×') p[p.length - 1] *= n; else if (o === '÷') p[p.length - 1] = n ? p[p.length - 1] / n : 0; else p.push(o, n);
    }
    let r = p[0]; for (let i = 1; i < p.length; i += 2) r = p[i] === '+' ? r + p[i + 1] : r - p[i + 1];
    return Math.round(r * 100) / 100;
  }
  const temOp = s => /[+−×÷]/.test(String(s || '').replace(/^[+−×÷]/, ''));
  const bonito = s => String(s || '').replace(/\d+/g, (d, i, all) => all[i - 1] === ',' ? d : L.format(',')(+d)).replace(/([+−×÷])/g, ' $1 ');
  function calcTecla(k) {
    let s = C;
    const ultimo = s.slice(-1), numAtual = (s.match(/[\d,]*$/) || [''])[0];
    if (k === 'AC') s = '';
    else if (k === '⌫') s = s.slice(0, -1);
    else if (k === '±') { F.tipo = F.tipo === 'Receita' ? 'Despesa' : 'Receita'; }
    else if (OPS.includes(k)) { if (!s) return; s = OPS.includes(ultimo) ? s.slice(0, -1) + k : (ultimo === ',' ? s.slice(0, -1) : s) + k; }
    else if (k === ',') { if (numAtual.includes(',')) return; s += numAtual ? ',' : '0,'; }
    else { const dec = numAtual.split(',')[1]; if (dec != null && dec.length >= 2) return; if (numAtual.replace(',', '').length >= 9) return; s = (numAtual === '0' ? s.slice(0, -1) : s) + k; }
    C = s; F.valor = String(calcAvalia(C)).replace('.', ','); fDesenha();
  }
  const CALC_ESQ = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '±', ',', '0', '⌫'];
  const CALC_DIR = ['+', '−', '×', '÷', 'AC'];
  const CALC_BOT = {};
  (function montaCalc() {
    const esq = el('div', 'c-esq'), dir = el('div', 'c-dir');
    for (const k of CALC_ESQ) {
      const b = el('button', 'c-key' + (k === '±' || k === ',' ? ' c-mini' : '') + (k === '⌫' ? ' c-fn' : ''), k === '⌫' ? '' : k); b.type = 'button';
      if (k === '⌫') { b.setAttribute('aria-label', 'Apagar'); b.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M9 5h11a1 1 0 011 1v12a1 1 0 01-1 1H9l-6-7z M12 9l6 6M18 9l-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>'; }
      if (k === '±') b.setAttribute('aria-label', 'Trocar despesa e receita');
      b.addEventListener('click', () => calcTecla(k)); esq.append(b); CALC_BOT[k] = b;
    }
    for (const k of CALC_DIR) { const b = el('button', 'c-key c-op', k === '−' ? '-' : k); b.type = 'button'; if (k === 'AC') b.setAttribute('aria-label', 'Limpar'); b.addEventListener('click', () => calcTecla(k)); dir.append(b); CALC_BOT[k] = b; }
    $('c-grid').replaceChildren(esq, dir);
  })();
  // Teclado físico (Mac/PC): números, operações, vírgula, apagar e Enter para salvar
  const CALC_TECLAS = { '+': '+', '-': '−', '−': '−', '*': '×', 'x': '×', 'X': '×', '×': '×', '/': '÷', '÷': '÷', ',': ',', '.': ',', 'Backspace': '⌫', 'Delete': 'AC', 'Clear': 'AC', 'c': 'AC', 'C': 'AC' };
  function calcAcende(k) {
    const b = CALC_BOT[k]; if (!b) return;
    b.classList.remove('prem'); void b.offsetWidth; b.classList.add('prem');
    clearTimeout(b._prem); b._prem = setTimeout(() => b.classList.remove('prem'), 130);
  }
  document.addEventListener('keydown', e => {
    if ($('calc').hidden || $('sh-form').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t && t.closest && (t.isContentEditable || t.closest('input, textarea, select'))) return;
    if (e.key === 'Enter') {
      if (t && t.closest && t.closest('button') && !t.closest('#calc, #f-valor-btn')) return;
      e.preventDefault(); $('f-ok').click(); return;
    }
    const k = /^\d$/.test(e.key) ? e.key : CALC_TECLAS[e.key];
    if (!k) return;
    e.preventDefault(); calcTecla(k); calcAcende(k);
  });
  const abrev = s => { const w = String(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean); return w.length > 1 ? (w[0][0] + w[1][0]).toUpperCase() : (w[0] || '?').slice(0, 2).replace(/^./, c => c.toUpperCase()); };
  function calcFaixa() {
    const tipo = F.tipo === 'Receita' ? 'Receita' : 'Despesa', cont = new Map();
    for (const r of rowsTodas()) if (r.tipo === tipo || (F.tipo === 'Transferência' && r.tipo === 'Transferência')) cont.set(r.categoria, (cont.get(r.categoria) || 0) + 1);
    let cats = [...cont].sort((a, b) => b[1] - a[1]).map(x => x[0]);
    if (F.categoria && !cats.includes(F.categoria)) cats.unshift(F.categoria);
    $('c-strip').replaceChildren(...cats.map(c => {
      const b = el('button', 'c-cat' + (F.categoria === c ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-label', c); b.setAttribute('aria-pressed', F.categoria === c);
      const t = el('span', 'c-tile', abrev(c)); t.style.background = gcol(grupoDe(c, '', F.tipo)); aplicaCapa(t, c);
      b.append(t, el('span', 'c-nome', c)); b.onclick = () => { F.categoria = c; fDesenha(); };
      return b;
    }));
  }
  function abrirCalc() { $('calc').hidden = false; $('sh-form').classList.add('com-calc'); calcFaixa(); $('sh-form').querySelector('.sheet').style.paddingBottom = ($('calc').offsetHeight + 24) + 'px'; const sel = $('c-strip').querySelector('.on'); if (sel && sel.scrollIntoView) sel.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  function fecharCalc() { const aberta = !$('calc').hidden; $('calc').hidden = true; if (aberta) fDesenha(); $('sh-form').classList.remove('com-calc'); $('sh-form').querySelector('.sheet').style.paddingBottom = ''; }
  $('f-valor-btn').addEventListener('click', e => { e.stopPropagation(); C = F.valor && F.valor !== '0' ? F.valor : ''; abrirCalc(); fDesenha(); });
  $('sh-form').querySelector('.sheet').addEventListener('click', e => { if (!$('calc').hidden && !e.target.closest('#calc, #f-valor-btn, #f-tipo, #f-ok')) fecharCalc(); });

  $('f-ok').addEventListener('click', () => {
    if (!$('calc').hidden && C) F.valor = String(calcAvalia(C)).replace('.', ',');
    const v = F.valor ? parseFloat(F.valor.replace(',', '.')) : 0; const data = $('f-data').value;
    const erro = !(v > 0) ? 'Toca em Montante e escreve o valor.' : !/^\d{4}-\d{2}-\d{2}$/.test(data) ? 'Escolhe a data.' : !F.conta ? 'Escolhe a conta.' : !F.categoria ? 'Escolhe a categoria.' : '';
    if (erro) { $('f-msg').textContent = erro; return; }
    const mov = { data, hora: $('f-hora').value || '', tipo: F.tipo, montante: F.tipo === 'Receita' ? v : -v, conta: F.conta, categoria: F.categoria, etiquetas: F.etiquetas || '',
      repetir: F.repetir && F.repetir !== 'nunca' ? F.repetir : undefined, titulo: $('f-titulo').value.trim() || undefined, recebedor: $('f-receb').value.trim() || undefined, uso: $('f-uso').value.trim() || undefined };
    Object.keys(mov).forEach(k => mov[k] === undefined && delete mov[k]);
    if (fEdit) { const i = M.movimentos.findIndex(m => m.id === fEdit); if (i >= 0) M.movimentos[i] = { id: fEdit, ...mov }; fechar('sh-form'); saveManuais('Movimento atualizado'); }
    else {
      const novo = adicionar(mov); fechar('sh-form'); saveManuais(null);
      toastAcao('Movimento adicionado', 'Anular', () => { M.movimentos = M.movimentos.filter(m => m.id !== novo); saveManuais('Movimento anulado'); });
    }
  });
  $('f-del').addEventListener('click', () => { if (!fEdit) return; const id = fEdit; fechar('sh-form'); apagarMov(id); });

  // 2. Botão + abre o formulário já com o teclado
  $('fab').addEventListener('click', () => { abrirForm(null); C = ''; abrirCalc(); fDesenha(); });


  // Acertar o saldo real de uma conta
  let acertoConta = null;
  function abrirAcerto(r) {
    acertoConta = r;
    $('a-titulo').textContent = r.conta;
    $('a-calc').textContent = eur(r.calc).replace(/\s*€/, '');
    $('a-valor').value = r.acerto ? L.format(',.2f')(r.saldo).replace(/\u00a0/g, '') : '';
    $('a-remover').hidden = !r.acerto; $('a-msg').textContent = '';
    $('a-limite').value = r.limite ? L.format(',.2f')(r.limite).replace(/\u00a0/g, '') : '';
    $('a-nome').textContent = r.conta;
    const ai = $('a-img-ico'); ai.className = 'a-foto'; ai.textContent = ico(r.conta); ai.style.background = COLORS[Math.max(0, contas().map(c => c.conta).indexOf(r.conta)) % COLORS.length]; aplicaCapa(ai, 'conta:' + r.conta);
    $('a-img-val').textContent = M.capas && M.capas['conta:' + r.conta] ? 'Mudar imagem' : 'Escolher imagem';
    abrir('sh-acerto');
    if (window.matchMedia('(pointer:fine)').matches) $('a-valor').focus();
  }
  $('a-img').addEventListener('click', () => { if (!acertoConta) return; const c = acertoConta.conta; fechar('sh-acerto'); const rc = acertoConta; abrirFotos('conta:' + c, 'Imagem de ' + c, () => abrirAcerto(rc)); });
  $('a-ok').addEventListener('click', () => {
    const txt = $('a-valor').value.replace(/\s/g, '').replace(/−/g, '-');
    const v = txt ? numPT(txt) : NaN;
    const lt = $('a-limite').value.replace(/\s/g, '');
    const lim = lt ? numPT(lt) : 0;
    if (lt && !(lim >= 0)) { $('a-msg').textContent = 'O limite tem de ser um número, por exemplo 500.'; return; }
    M.limites = M.limites || {}; M.limites[acertoConta.conta] = Math.round(lim * 100) / 100;
    if (!txt) { fechar('sh-acerto'); saveManuais('Limite de ' + acertoConta.conta + ' guardado'); return; }
    if (!isFinite(v)) { $('a-msg').textContent = 'Escreve o saldo que a app do banco mostra, por exemplo 1234,56.'; return; }
    M.saldos[acertoConta.conta] = { real: Math.round(v * 100) / 100, calc: Math.round(acertoConta.calc * 100) / 100, em: new Date().toISOString() };
    if (!S.rows.some(r => r.conta === acertoConta.conta) && !M.contas.includes(acertoConta.conta)) M.contas.push(acertoConta.conta);
    fechar('sh-acerto'); saveManuais('Saldo de ' + acertoConta.conta + ' acertado');
  });
  $('a-remover').addEventListener('click', () => { delete M.saldos[acertoConta.conta]; fechar('sh-acerto'); saveManuais('Acerto removido'); });
  $('nova-conta').addEventListener('click', () => {
    const nome = (window.prompt('Nome da conta nova (por exemplo, Dinheiro):') || '').trim();
    if (!nome) return;
    if (contas().some(c => c.conta.toLowerCase() === nome.toLowerCase())) { toast('Essa conta já existe.', true); return; }
    abrirAcerto({ conta: nome, calc: 0, saldo: 0, acerto: null });
  });

  // ---------- Vista "Total disponível" (como o Saldo Positivo) ----------
  const TV = { revelados: new Set(), aberta: false };
  const TV_AVISO = 500, TV_PERIGO = 100, TV_MASK = '•••••';
  const TV_EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const TV_EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  const tvPct = new Intl.NumberFormat('pt-PT', { style: 'percent', maximumFractionDigits: 0 });
  const tvEuro = (v, esc) => esc ? TV_MASK : eur(v);
  const TV_ESTADO = { '': 'Saudável', warning: 'Atenção', danger: 'Baixo' };
  const tvEstado = v => v < TV_PERIGO ? 'danger' : v < TV_AVISO ? 'warning' : '';
  const TV_GENERICAS = new Set(['conta', 'contas', 'cc', 'c', 'cartao', 'corrente', 'ordem', 'poupanca', 'ordenado', 'de', 'do', 'da', 'e', 'a', 'o']);
  const tvNorm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const tvInicial = nome => { const w = nome.split(/[\s./\\()\-–—,:;|]+/).filter(Boolean).find(x => x.length > 1 && !TV_GENERICAS.has(tvNorm(x))); return ((w || nome).match(/[\p{L}\p{N}]/u) || ['?'])[0].toUpperCase(); };
  // saldo total de cada dia (contas ativas), recuando a partir de hoje
  TV.dias = +(store.get('saldo.tv.dias') || 30);
  function tvSerie(n, conta) {
    const lista = conta ? contasAtivas().filter(c => c.conta === conta) : contasAtivas();
    const ativas = new Set(lista.map(c => c.conta)), total = d3.sum(lista, c => c.saldo);
    const dias = []; const d = new Date(); for (let i = n - 1; i >= 0; i--) dias.push(isoDia(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i, 12)));
    const porDia = d3.rollup(S.rows.filter(r => ativas.has(r.conta) && r.data > dias[0]), v => d3.sum(v, r => r.montante), r => r.data);
    const depois = [...porDia].filter(([dd]) => dd > dias[dias.length - 1]).reduce((a, [, v]) => a + v, 0);
    let saldo = total - depois; const out = [];
    for (let i = dias.length - 1; i >= 0; i--) { out.unshift({ d: dias[i], v: saldo }); saldo -= porDia.get(dias[i]) || 0; }
    return out;
  }
  function tvLinha(esc) {
    const n = TV.dias, serie = tvSerie(n), w = 340, h = 120, ns = 'http://www.w3.org/2000/svg';
    const wrap = el('div', 'tv-linha'), seg = el('div', 'tv-seg');
    [14, 30, 90].forEach(k => { const b = el('button', k === n ? 'on' : '', k + 'd'); b.type = 'button'; b.setAttribute('aria-label', k + ' dias'); b.setAttribute('aria-pressed', String(k === n)); b.onclick = ev => { ev.stopPropagation(); TV.dias = k; store.set('saldo.tv.dias', String(k)); tvDesenha(); }; seg.append(b); });
    const vs = serie.map(s2 => s2.v), mn = Math.min(...vs), mx = Math.max(...vs), pad = (mx - mn) * 0.15 || 10, lo = mn - pad, hi = mx + pad;
    const X = i => 6 + i * ((w - 12) / Math.max(1, n - 1)), Y = v => 8 + (hi - v) / (hi - lo) * (h - 16);
    const subiu = serie[serie.length - 1].v >= serie[0].v, cor = subiu ? 'var(--t-green)' : 'var(--t-red)';
    const pts = serie.map((s2, i) => X(i).toFixed(1) + ',' + Y(s2.v).toFixed(1));
    const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('class', 'tv-linha-svg'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Saldo total nos últimos ' + n + ' dias: de ' + (esc ? 'valor escondido' : eur(serie[0].v)) + ' para ' + (esc ? 'valor escondido' : eur(serie[n - 1].v)));
    const gid = 'tvg' + n;
    svg.innerHTML = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${cor};stop-opacity:.28"/><stop offset="1" style="stop-color:${cor};stop-opacity:0"/></linearGradient></defs>` +
      (lo < 0 && hi > 0 ? `<line x1="0" x2="${w}" y1="${Y(0)}" y2="${Y(0)}" style="stroke:var(--t-sep)" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>` : '') +
      `<path d="M${pts.join(' L')} L${X(n - 1)},${h} L${X(0)},${h} Z" fill="url(#${gid})"/>` +
      `<path d="M${pts.join(' L')}" fill="none" style="stroke:${cor}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` +
      `<line class="tv-guia" x1="0" x2="0" y1="0" y2="${h}" style="stroke:var(--t-sep);opacity:0" vector-effect="non-scaling-stroke"/>`;
    // balão com o dia e o total, por cima do ponto tocado
    const ponto = el('span', 'tv-ponto'), balao = el('div', 'tv-balao'); ponto.style.setProperty('--c', cor); ponto.hidden = balao.hidden = true;
    const area = el('div', 'tv-linha-area');
    const leitura = el('div', 'tv-leitura');
    const fmtD = d => (+d.slice(8)) + ' ' + MES3[+d.slice(5, 7) - 1];
    const delta = serie[n - 1].v - serie[0].v;
    const repor = () => { leitura.replaceChildren(el('span', null, 'Hoje'), el('b', delta >= 0 ? 'tv-up' : 'tv-down', (delta >= 0 ? '▲ ' : '▼ ') + (esc ? TV_MASK : eur(Math.abs(delta))) + ' em ' + n + ' dias')); svg.querySelector('.tv-guia').style.opacity = 0; ponto.hidden = balao.hidden = true; };
    const ver = ev => {
      ev.stopPropagation(); const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round((ev.clientX - r.left) / r.width * (n - 1))));
      const g = svg.querySelector('.tv-guia'); g.setAttribute('x1', X(i)); g.setAttribute('x2', X(i)); g.style.opacity = 1;
      const px = X(i) / w * r.width, py = Y(serie[i].v) / h * r.height, dia = i ? serie[i].v - serie[i - 1].v : null;
      ponto.style.left = px + 'px'; ponto.style.top = py + 'px'; ponto.hidden = false;
      const mud = dia == null ? '' : Math.abs(dia) < 0.005 ? 'sem movimentos' : (esc ? (dia > 0 ? 'subiu' : 'desceu') : (dia > 0 ? '+' : '−') + eur(Math.abs(dia))) + ' neste dia';
      balao.replaceChildren(el('span', 'tv-b-dia', fmtD(serie[i].d) + ' ' + serie[i].d.slice(0, 4)), el('b', null, esc ? TV_MASK : eur(serie[i].v)), ...(mud ? [el('span', 'tv-b-mud ' + (dia > 0.005 ? 'up' : dia < -0.005 ? 'down' : ''), mud)] : []));
      balao.hidden = false;
      const bw = balao.offsetWidth; balao.style.left = Math.max(bw / 2, Math.min(r.width - bw / 2, px)) + 'px'; balao.style.top = py + 'px';
      balao.classList.toggle('baixo', py < balao.offsetHeight + 14);
    };
    svg.addEventListener('pointermove', ver); svg.addEventListener('pointerdown', ver);
    // com o rato esconde ao sair; no iPhone fica até tocares fora do gráfico
    svg.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') repor(); });
    document.addEventListener('pointerdown', ev => { if (!area.isConnected) return; if (!area.contains(ev.target)) repor(); });
    repor();
    const eixo = el('div', 'tv-eixo'); eixo.append(el('span', null, fmtD(serie[0].d)), el('span', null, 'hoje'));
    area.append(svg, ponto, balao);
    // os botões 14/30/90 dias ficam ao lado do total, encostados à direita
    const slot = $('tv-seg-slot'); if (slot) slot.replaceChildren(seg); else wrap.append(seg);
    wrap.append(area, eixo, leitura);
    return wrap;
  }
  // linha pequena de cada conta (mesmo período do gráfico principal)
  function tvMiniLinha(conta, esc) {
    const n = TV.dias, serie = tvSerie(n, conta), w = 80, h = 26, ns = 'http://www.w3.org/2000/svg';
    const vs = serie.map(x => x.v), mn = Math.min(...vs), mx = Math.max(...vs), plano = mx - mn < 0.005;
    const X = i => 2 + i * ((w - 6) / Math.max(1, n - 1)), Y = v => plano ? h / 2 : 3 + (mx - v) / (mx - mn) * (h - 6);
    const d = vs[n - 1] - vs[0], dir = Math.abs(d) < 0.005 ? 'flat' : d > 0 ? 'up' : 'down';
    const cor = dir === 'up' ? 'var(--t-green)' : dir === 'down' ? 'var(--t-red)' : 'var(--t-label2)';
    const pts = serie.map((x, i) => X(i).toFixed(1) + ',' + Y(x.v).toFixed(1)).join(' L');
    const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('class', 'tv-mini'); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', conta + ': ' + (dir === 'flat' ? 'sem alteração' : (dir === 'up' ? 'subiu ' : 'desceu ') + (esc ? '' : eur(Math.abs(d)))) + ' em ' + n + ' dias');
    svg.innerHTML = `<path d="M${pts}" fill="none" style="stroke:${cor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(n - 1)}" cy="${Y(vs[n - 1])}" r="2.8" style="fill:${cor}"/>`;
    const w2 = el('span', 'tv-mini-w'); w2.append(svg, el('small', 'tv-mini-d ' + dir, dir === 'flat' ? '=' : (dir === 'up' ? '▲ ' : '▼ ') + (esc ? '' : eur0(Math.abs(d)))));
    return w2;
  }
  const tvBotaoOlho = (chave, esc, nome) => { const b = el('button', 'tv-reveal'); b.type = 'button'; b.dataset.tvreveal = chave; b.setAttribute('aria-pressed', String(!esc)); const l = (esc ? 'Mostrar' : 'Esconder') + ' saldo ' + nome; b.setAttribute('aria-label', l); b.title = l; b.innerHTML = esc ? TV_EYE_OFF : TV_EYE; return b; };
  function tvDesenha(forcar) {
    if (!TV.aberta && !forcar) return;
    TV.pronto = true;
    const itens = contasAtivas(), total = d3.sum(itens, i => i.saldo), chaves = ['__total', ...itens.map(i => i.conta)];
    const todos = chaves.every(k => TV.revelados.has(k));
    const ra = $('tv-reveal-all'), la = todos ? 'Esconder todos os saldos' : 'Mostrar todos os saldos';
    ra.setAttribute('aria-pressed', String(todos)); ra.setAttribute('aria-label', la); ra.title = la; ra.innerHTML = todos ? TV_EYE : TV_EYE_OFF;
    const hm = x => String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0');
    $('tv-updated').textContent = S.checked ? 'Atualizado às ' + hm(S.checked) : S.meta ? 'Dados de ' + (new Date(S.meta.modified)).toLocaleDateString('pt-PT') : modoLocal() ? 'Guardado neste iPhone' : 'Sem dados';
    const escT = !TV.revelados.has('__total');
    $('tv-total').classList.toggle('is-hidden', escT);
    const hh = $('tv-total').querySelector('.tv-hero-head'); hh.replaceChild(tvBotaoOlho('__total', escT, 'total'), hh.querySelector('.tv-reveal'));
    $('tv-total-amount').textContent = tvEuro(total, escT);
    const atencao = itens.filter(i => tvEstado(i.disponivel)).length, st = tvEstado(total);
    $('tv-total-meta').replaceChildren(el('span', 'tv-st ' + st, TV_ESTADO[st]), el('span', 'tv-meta-l', itens.length + (itens.length === 1 ? ' conta' : ' contas') + (atencao ? ' · ' + atencao + ' a precisar de atenção' : '')));
    $('tv-total-trend').replaceChildren(tvLinha(escT));
    const positivos = d3.sum(itens, i => Math.max(i.saldo, 0)), cor = idx => `var(--s${(idx % 6) + 1})`;
    const quotas = itens.map(i => positivos > 0 ? Math.max(i.saldo, 0) / positivos : 0);
    $('tv-stack').replaceChildren(...itens.map((i, idx) => { if (!(quotas[idx] > 0)) return ''; const x = el('i'); x.style.flexGrow = quotas[idx]; x.style.background = cor(idx); x.title = i.conta; return x; }));
    $('tv-legend').replaceChildren(...itens.map((i, idx) => ({ i, idx, q: quotas[idx] })).sort((a, b) => b.q - a.q).map(({ i, idx, q }) => {
      const li = el('li'), sw = el('span', 'sw'); sw.style.background = cor(idx); li.append(sw, el('span', 'name', i.conta), el('span', 'val', tvPct.format(q))); return li; }));
    $('tv-cards').replaceChildren(...itens.map((i, idx) => {
      const esc = !TV.revelados.has(i.conta), st = tvEstado(i.disponivel);
      const li = el('li', 'tv-row' + (esc ? ' is-hidden' : '')); li.style.setProperty('--c', cor(idx));
      const tile = el('span', 'tv-tile', tvInicial(i.conta)); tile.setAttribute('aria-hidden', 'true'); aplicaCapa(tile, 'conta:' + i.conta);
      const txt = el('span', 'tv-text'), sub = el('span', 'tv-sub');
      sub.append(el('span', 'tv-st ' + st, TV_ESTADO[st]), el('span', null, '· ' + tvPct.format(quotas[idx])));
      if (i.limite > 0) sub.append(el('span', 'tv-disp', 'Disponível ' + tvEuro(i.disponivel, esc)));
      let nota = 'Calculado'; if (i.acerto) { const d = new Date(i.acerto.em); nota = 'Acertado a ' + d.getDate() + ' ' + MES3[d.getMonth()]; }
      const notaEl = el('span', 'tv-nota' + (i.acerto ? ' ok' : ''), nota);
      txt.append(el('span', 'tv-name', i.conta), sub, notaEl);
      const dir = el('span', 'tv-right'); dir.append(el('span', 'tv-value', tvEuro(i.saldo, esc)), tvMiniLinha(i.conta, esc));
      const lapis = el('button', 'tv-reveal tv-edit'); lapis.type = 'button'; lapis.setAttribute('aria-label', 'Acertar saldo de ' + i.conta); lapis.title = 'Acertar saldo';
      lapis.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>';
      lapis.onclick = e => { e.stopPropagation(); abrirAcerto(i); };
      const acoes = el('span', 'tv-acoes'); acoes.append(tvBotaoOlho(i.conta, esc, 'de ' + i.conta), lapis);
      li.append(tile, txt, dir, acoes);
      li.classList.add('tv-click'); li.tabIndex = 0; li.setAttribute('aria-label', 'Ver movimentos de ' + i.conta);
      const ir = () => { fecharTotal(); verConta(i.conta); };
      li.addEventListener('click', e => { if (!e.target.closest('button')) ir(); });
      li.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === li) { e.preventDefault(); ir(); } });
      return li;
    }));
  }
  // Trocar entre as duas páginas tem de ser imediato: a página do saldo só se volta a desenhar quando algo mudou
  function abrirTotal() {
    tvJaAbriu = true; TV.aberta = true;
    const tv = $('tv'); tv.hidden = false;
    if (!TV.pronto) tvDesenha();
    tv.scrollTop = 0;
  }
  function fecharTotal() {
    TV.aberta = false; $('tv').hidden = true;
    // da próxima vez os saldos voltam a aparecer escondidos
    if (TV.revelados.size) { TV.revelados.clear(); TV.pronto = false; }
  }
  // reage ao levantar o dedo (como o menu de baixo); o click fica de reserva
  // (o "click" que o telemóvel envia a seguir é anulado, senão caía no botão que fica no mesmo sítio da outra página)
  let ultToque = 0;
  function toqueRapido(b, fn) {
    let ini = null;
    b.addEventListener('pointerdown', e => { ini = { x: e.clientX, y: e.clientY }; });
    b.addEventListener('pointerup', e => { const t = ini; ini = null; if (t && Math.abs(e.clientX - t.x) < 12 && Math.abs(e.clientY - t.y) < 12) { ultToque = Date.now(); fn(); } });
    b.addEventListener('touchend', e => { if (Date.now() - ultToque < 300) e.preventDefault(); });
    b.addEventListener('pointercancel', () => { ini = null; });
    b.addEventListener('click', () => { if (Date.now() - ultToque > 700) fn(); });
  }
  toqueRapido($('abrir-total'), abrirTotal);
  toqueRapido($('abrir-total-topo'), abrirTotal);
  // da página principal vai-se sempre para o separador Contas
  toqueRapido($('tv-fechar'), () => { fecharTotal(); irPara('contas'); });
  $('tv-nova-conta').addEventListener('click', () => $('nova-conta').click());
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && TV.aberta) fecharTotal(); });
  $('tv-reveal-all').addEventListener('click', () => {
    const chaves = ['__total', ...contasAtivas().map(i => i.conta)];
    if (chaves.every(k => TV.revelados.has(k))) TV.revelados.clear(); else chaves.forEach(k => TV.revelados.add(k));
    tvDesenha();
  });
  $('tv').addEventListener('click', e => {
    const b = e.target.closest('[data-tvreveal]');
    if (b) { const k = b.dataset.tvreveal; TV.revelados.has(k) ? TV.revelados.delete(k) : TV.revelados.add(k); tvDesenha();
      const de = [...$('tv').querySelectorAll('[data-tvreveal]')].find(x => x.dataset.tvreveal === k); if (de) de.focus(); return; }
  });

  // ---------- Capas das categorias (imagens da pasta Photos no Dropbox) ----------
  const CAPA_KEY = 'saldo.capas.cache';
  const fotosPasta = () => folder() + '/Photos';
  let capaCache = (() => { try { return JSON.parse(store.get(CAPA_KEY) || '{}'); } catch (e) { return {}; } })();
  // Se o telemóvel não tiver espaço para guardar as miniaturas, ficam na memória na mesma (antes apagavam-se todas)
  const guardaCapaCache = () => { try { store.set(CAPA_KEY, JSON.stringify(capaCache)); } catch (e) { try { store.del(CAPA_KEY); } catch (e2) {} } };
  // Encontra a imagem de um comerciante/conta mesmo quando o MoneyStats escreve o nome de outra forma:
  // ".Loja X" usa a de "Loja X", uma categoria com o nome de uma conta usa a da conta, "Farmacia" a de "Farmácia"…
  const capaNorm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^conta:/, '').replace(/[^a-z0-9+&]/g, '');
  let capaIdx = null, capaIdxDe = null;
  function capaChave(cat) {
    const cs = M.capas; if (!cs || !cat) return null;
    if (cs[cat]) return cat;
    if (capaIdxDe !== cs) {
      capaIdx = new Map(); capaIdxDe = cs;
      // primeiro as dos comerciantes, depois as das contas (quando há os dois nomes, ganha o comerciante)
      for (const k of Object.keys(cs).sort((a, b) => a.startsWith('conta:') - b.startsWith('conta:'))) { const n = capaNorm(k); if (n && !capaIdx.has(n)) capaIdx.set(n, k); }
    }
    const n = capaNorm(cat); if (!n) return null;
    if (capaIdx.has(n)) return capaIdx.get(n);
    // ".Banco" → a conta que começa por "Banco"
    if (n.length >= 4) { const c = [...capaIdx].filter(([k, v]) => v.startsWith('conta:') && k.startsWith(n)); if (c.length) return c[0][1]; }
    return null;
  }
  // Imagens guardadas neste iPhone: { id: { n: nome, d: dataURL } }. M.capas aponta para elas com 'local:<id>'
  const IMG_KEY = 'saldo.imagens';
  let IMGS = (() => { try { return JSON.parse(store.get(IMG_KEY) || 'null') || {}; } catch (e) { return {}; } })();
  const guardaImgs = () => { try { store.set(IMG_KEY, JSON.stringify(IMGS)); return true; } catch (e) { toast('Não há espaço neste iPhone para mais imagens. Tira algumas que não uses.', true); return false; } };
  // Logótipos partilhados por toda a gente: pasta logos/ no GitHub, descrita em logos/logos.json
  // (a lista é refeita sozinha quando entra uma imagem nova). { f: ficheiro, n: nome, o: 1 = só no seletor }
  const LOGOS_KEY = 'saldo.logos';
  let LOGOS = [], LOGO_ANT = {}, logoPor = new Map();
  function usaLogos(j) {
    if (!j || !Array.isArray(j.logos)) return false;
    LOGOS = j.logos.filter(l => l && typeof l.f === 'string' && typeof l.n === 'string');
    LOGO_ANT = j.antigos && typeof j.antigos === 'object' ? j.antigos : {};
    logoPor = new Map(LOGOS.map(l => [l.f, l])); logoIdx = null;
    return true;
  }
  const logoUrl = f => 'logos/' + String(f).split('/').map(encodeURIComponent).join('/');
  const logoNome = f => (logoPor.get(f) || {}).n || String(f).replace(/^.*\//, '').replace(/\.[a-z0-9]+$/i, '');
  async function carregaLogos() {
    try {
      const r = await fetch('logos/logos.json', { cache: 'no-cache' }); if (!r.ok) return;
      const t = await r.text(); if (t === store.get(LOGOS_KEY)) return;
      if (usaLogos(JSON.parse(t))) { store.set(LOGOS_KEY, t); render(); }
    } catch (e) {}
  }
  // Sem capa escolhida, um comerciante com nome de marca usa o logótipo dela ("Lidl", "Pingo Doce Lisboa"…)
  let logoIdx = null;
  // a última lista conhecida fica guardada: os logótipos aparecem logo ao abrir, mesmo sem rede
  try { usaLogos(JSON.parse(store.get(LOGOS_KEY) || 'null')); } catch (e) {}
  function logoAuto(cat) {
    if (!logoIdx) { logoIdx = new Map(); for (const l of LOGOS) if (!l.o) { const n = capaNorm(l.n); if (n && !logoIdx.has(n)) logoIdx.set(n, l.f); } }
    const n = capaNorm(cat); if (!n) return null;
    if (logoIdx.has(n)) return logoIdx.get(n);
    let melhor = null; for (const [k, id] of logoIdx) if (k.length >= 4 && n.startsWith(k) && (!melhor || k.length > melhor[0].length)) melhor = [k, id];
    return melhor ? melhor[1] : null;
  }
  // Ícones genéricos (logos/genericos/*.svg): quando não há logótipo da marca, escolhe um pelo tipo de gasto,
  // olhando primeiro para as hashtags do comerciante (#Groceries → Supermercado) e depois para o nome.
  const GENERICOS = [
    ['Supermercado', 'groceries grocery supermercado supermercados super hipermercado mercearia minimercado mercado continente pingo lidl aldi mercadona minipreco intermarche auchan jumbo froiz spar amanhecer meusuper'],
    ['Casa', 'rent renda rendas casa home house habitacao housing condominio hipoteca mortgage apartamento'],
    ['Transporte', 'transporte transportes transport uber bolt metro carris autocarro autocarros bus train mobilidade navegante trotinete'],
    ['Combustível', 'combustivel combustiveis gasolina gasoleo fuel galp repsol bp cepsa prio abastecimento'],
    ['Restaurante', 'restaurante restaurantes restaurant restauracao jantar almoco food comida mcdonalds burger pizza sushi glovo ubereats takeaway kfc'],
    ['Café', 'cafe cafes coffee pastelaria padaria bakery starbucks'],
    ['Bar', 'bar bares pub cerveja beer drinks bebidas discoteca'],
    ['Farmácia', 'farmacia farmacias pharmacy medicamentos'],
    ['Saúde', 'saude health hospital analises optica oculista cuf'],
    ['Telemóvel', 'telemovel telefone phone mobile meo nos vodafone nowo digi uzo moche woo'],
    ['Internet', 'internet wifi fibra net tv'],
    ['Eletricidade', 'eletricidade electricidade luz energia edp endesa goldenergy iberdrola electricity power gas'],
    ['Água', 'agua water epal aguas'],
    ['Transferência', 'transferencia transferencias transfer mbway'],
    ['Salário', 'salario ordenado vencimento salary payroll income rendimento rendimentos subsidio'],
    ['Banco', 'banco bancos bank banks banking juros comissao comissoes cgd caixageral millennium bcp santander novobanco bpi activobank montepio creditoagricola bankinter'],
    ['Multibanco', 'multibanco atm levantamento levantamentos cash withdrawal numerario'],
    ['Carteira', 'carteira wallet dinheiro money poupanca poupancas savings'],
    ['Ginásio', 'ginasio gym fitness crossfit padel yoga pilates piscina solinca'],
    ['Roupa', 'roupa clothes clothing vestuario zara primark mango pullbear bershka sapatos shoes moda fashion shein'],
    ['Compras', 'compras shopping loja lojas store amazon aliexpress temu fnac worten online'],
    ['Educação', 'educacao education escola school universidade propinas curso cursos colegio'],
    ['Viagens', 'viagens viagem travel ferias holidays holiday'],
    ['Lazer', 'lazer leisure teatro entretenimento entertainment museu'],
    ['Subscrições', 'subscricoes subscricao subscription subscriptions streaming netflix spotify disney hbo primevideo youtube icloud chatgpt'],
    ['Animais', 'animais animal pets pet veterinario vet cao gato dog petshop zooplus'],
    ['Estacionamento', 'estacionamento parking parque emel'],
    ['Seguros', 'seguro seguros insurance fidelidade allianz tranquilidade ageas generali'],
    ['Impostos', 'impostos imposto taxes tax financas irs iuc imi segurancasocial'],
    ['Beleza', 'beleza beauty cabeleireiro barbeiro barber unhas nails estetica spa cosmetica sephora perfumaria'],
    ['Presentes', 'presentes presente gifts gift prendas prenda aniversario natal'],
    ['Obras', 'obras reparacao reparacoes manutencao bricolage leroy leroymerlin aki maxmat canalizador eletricista repairs diy'],
    ['Crianças', 'criancas crianca kids kid filhos filho filha bebe baby fraldas creche infantario babysitter'],
    ['Brinquedos', 'brinquedos brinquedo toys toy lego toysrus'],
    ['Cinema', 'cinema cinemas filme filmes movie movies cinemax'],
    ['Música', 'musica music concerto concertos festival festivais bilhetes tickets ticketline'],
    ['Livros', 'livros livro books book livraria bertrand kindle'],
    ['Jogos', 'jogos jogo games game playstation xbox nintendo steam'],
    ['Desporto', 'desporto desportos sport sports futebol football bola decathlon sportzone'],
    ['Hotel', 'hotel hoteis alojamento airbnb booking hostel'],
    ['Avião', 'aviao voo voos flight flights aeroporto airport ryanair easyjet'],
    ['Comboio', 'comboio comboios train trains cp fertagus'],
    ['Táxi', 'taxi taxis cabify freenow'],
    ['Portagens', 'portagem portagens tolls toll viaverde autoestrada'],
    ['Mobília', 'mobilia moveis furniture ikea sofa colchao'],
    ['Jardim', 'jardim garden plantas flores florista'],
    ['Limpeza', 'limpeza cleaning lavandaria laundry detergente'],
    ['Tabaco', 'tabaco cigarros tabacaria tobacco iqos vape'],
    ['Médico', 'medico medica doctor consulta consultas dentista clinica'],
    ['Doações', 'doacao doacoes donation donations caridade charity'],
  ].map(([n, k]) => ({ n, f: 'genericos/' + n + '.svg', k: k.split(' ') }));
  const genPalavras = t => String(t || '').replace(/([a-z])([A-Z])/g, '$1 $2').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const genCache = new Map();
  const genAuto = cat => genDe(String(cat || '').replace(/^conta:/, ''), (M.regras && M.regras[cat]) || []);
  function genDe(nome, tags) {
    const chave = nome + '|' + tags.join(' ');
    if (genCache.has(chave)) return genCache.get(chave);
    // por ordem: cada hashtag inteira e as palavras dela, depois o nome inteiro e as palavras dele
    const fichas = [];
    for (const t of tags.concat(nome)) { const p = genPalavras(t); fichas.push(p.replace(/[^a-z0-9]/g, '')); fichas.push(...p.split(/[^a-z0-9]+/)); }
    let r = null;
    for (const w of fichas) {
      if (!w) continue;
      const g = GENERICOS.find(x => x.k.some(k => w === k || (k.length >= 5 && w.startsWith(k))));
      if (g) { r = g.f; break; }
    }
    if (genCache.size > 2000) genCache.clear();
    genCache.set(chave, r); return r;
  }
  // a imagem que aparece sozinha: o logótipo da marca e, se não houver, um ícone genérico
  const capaAuto = cat => logoAuto(cat) || genAuto(cat);
  const SEM_CAPA = 'nenhuma'; // capa tirada à mão: nem o logótipo automático aparece
  const imgDe = p => {
    p = String(p || '');
    if (!p || p === SEM_CAPA) return null;
    if (p.startsWith('local:')) { const i = IMGS[p.slice(6)]; return i ? i.d : null; }
    if (p.startsWith('logo:')) return logoUrl(p.slice(5));
    const c = capaCache[p.toLowerCase()]; if (c) return c;
    // capas antigas que apontam para Photos/man_….png no Dropbox: usa a mesma imagem que vem com a app
    const m = p.match(/man_(\d+)\.png$/i); return m && LOGO_ANT[m[1]] ? logoUrl(LOGO_ANT[m[1]]) : null;
  };
  const capaDe = cat => {
    const k = capaChave(cat);
    if (k && M.capas[k] === SEM_CAPA) return null;
    const u = k ? imgDe(M.capas[k]) : null; if (u) return u;
    const a = capaAuto(cat); return a ? logoUrl(a) : null;
  };
  const estadoCapa = c => {
    const v = M.capas && M.capas[c];
    if (v === SEM_CAPA) return 'Sem capa';
    if (v) return v.startsWith('logo:') ? logoNome(v.slice(5)) : 'Com capa';
    const k = capaChave(c); if (k && M.capas[k] !== SEM_CAPA) return 'Usa a de ' + k.replace(/^conta:/, '');
    return logoAuto(c) ? 'Logótipo automático' : genAuto(c) ? 'Ícone automático' : 'Sem capa';
  };
  // Põe a capa (se houver) dentro de um ícone; senão deixa a inicial colorida
  function aplicaCapa(elIco, cat) {
    const url = capaDe(cat); if (!url) return elIco;
    const txt = elIco.textContent, bg = elIco.style.background;
    const img = document.createElement('img'); img.src = url; img.alt = ''; img.className = 'capa-img';
    // se a imagem não carregar (sem rede, ficheiro em falta), volta à inicial colorida
    img.onerror = () => { img.remove(); elIco.classList.remove('com-capa'); elIco.style.background = bg; elIco.textContent = txt; };
    elIco.replaceChildren(img); elIco.classList.add('com-capa'); elIco.style.background = 'transparent';
    return elIco;
  }
  async function miniaturas(paths) {
    const out = {};
    for (let i = 0; i < paths.length; i += 25) {
      const lote = paths.slice(i, i + 25);
      const r = await dbx('https://content.dropboxapi.com/2/files/get_thumbnail_batch', { headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: lote.map(path => ({ path, format: 'png', size: 'w128h128', mode: 'fitone_bestfit' })) }) });
      const j = await r.json();
      (j.entries || []).forEach((e, k) => { if (e['.tag'] === 'success' && e.thumbnail) out[lote[k].toLowerCase()] = 'data:image/png;base64,' + e.thumbnail; });
    }
    return out;
  }
  async function carregaCapas() {
    if (!ligado() || !M.capas) return;
    const falta = [...new Set(Object.values(M.capas))].filter(p => p && p !== SEM_CAPA && !/^(local|logo):/.test(p) && !capaCache[p.toLowerCase()]);
    if (!falta.length) return;
    try { Object.assign(capaCache, await miniaturas(falta)); guardaCapaCache(); render(); } catch (e) {}
  }
  let fotosLista = null, fotosThumbs = {};
  async function carregaFotos() {
    if (fotosLista) return fotosLista;
    let r = await listFolder(fotosPasta()); let j = await r.json(), entradas = j.entries;
    while (j.has_more) { r = await dbx('https://api.dropboxapi.com/2/files/list_folder/continue', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cursor: j.cursor }) }); j = await r.json(); entradas = entradas.concat(j.entries); }
    fotosLista = entradas.filter(e => e['.tag'] === 'file' && /\.(png|jpe?g|heic|webp|gif)$/i.test(e.name)).sort((a, b) => String(b.client_modified).localeCompare(String(a.client_modified)));
    return fotosLista;
  }
  // ---------- Imagens neste iPhone (modo local) ----------
  // reduz a foto escolhida para 160 px; PNG quando tem transparência (logótipos), JPEG nas outras
  function reduzImagem(file) {
    return new Promise((ok, falha) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const L = 160, k = Math.min(1, L / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
        let alfa = false; try { const d = g.getImageData(0, 0, w, h).data; for (let i = 3; i < d.length; i += 16) if (d[i] < 250) { alfa = true; break; } } catch (e) {}
        URL.revokeObjectURL(url); ok(alfa ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .85));
      };
      im.onerror = () => { URL.revokeObjectURL(url); falha(new Error('Não consegui ler essa imagem.')); };
      im.src = url;
    });
  }
  function fotosLocais(cat, atual, volta, nomeC, grelha, busca) {
    const escolhe = id => { M.capas = M.capas || {}; M.capas[cat] = 'local:' + id; fechar('sh-fotos'); volta(); saveManuais('Imagem de ' + nomeC + ' guardada'); };
    const nova = el('button', 'fo-item'); nova.type = 'button'; nova.setAttribute('aria-label', 'Escolher uma foto nova');
    const q = el('span', 'fo-q fo-nova'); q.append(el('span', null, '+')); nova.append(q, el('span', 'fo-nome', 'Escolher foto'));
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true;
    nova.onclick = () => inp.click();
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      try {
        const d = await reduzImagem(f), id = 'i' + Date.now().toString(36);
        IMGS[id] = { n: nomeC, d }; if (!guardaImgs()) { delete IMGS[id]; return; }
        escolhe(id);
      } catch (e) { $('fo-msg').textContent = e.message; }
    };
    const ids = Object.keys(IMGS).sort((a, b) => (atual === 'local:' + b) - (atual === 'local:' + a) || String(IMGS[a].n).localeCompare(String(IMGS[b].n), 'pt'));
    const botoes = ids.map(id => {
      const on = atual === 'local:' + id, nome = IMGS[id].n || 'Imagem';
      const b = el('button', 'fo-item' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-label', nome); b.dataset.n = semAcento(nome);
      b.append(fotoQuadro(IMGS[id].d), el('span', 'fo-nome', nome)); b.onclick = () => escolhe(id); return b;
    });
    // logótipos da app: primeiro o atual e os que se parecem com o nome, depois por ordem alfabética
    const cn = capaNorm(nomeC), auto = logoAuto(cat);
    const parecido = l => { const n = capaNorm(l.n); return n && cn && (n === cn || (n.length >= 3 && cn.includes(n)) || (cn.length >= 3 && n.includes(cn))); };
    const pont = l => (atual === 'logo:' + l.f ? 4 : 0) + (auto === l.f ? 2 : 0) + (parecido(l) ? 1 : 0);
    const ordLogos = LOGOS.slice().sort((a, b) => pont(b) - pont(a) || (a.o || 0) - (b.o || 0) || a.n.localeCompare(b.n, 'pt'));
    const logos = ordLogos.map(({ f: id, n: nome }) => {
      const on = atual === 'logo:' + id;
      const b = el('button', 'fo-item' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-label', nome); b.dataset.n = semAcento(nome);
      b.append(fotoQuadro(logoUrl(id)), el('span', 'fo-nome', nome));
      b.onclick = () => { M.capas = M.capas || {}; M.capas[cat] = 'logo:' + id; fechar('sh-fotos'); volta(); saveManuais('Imagem de ' + nomeC + ' guardada'); };
      return b;
    });
    // ícones genéricos: o atual e o automático primeiro
    const gAuto = genAuto(cat), gPont = g => (atual === 'logo:' + g.f ? 2 : 0) + (gAuto === g.f ? 1 : 0);
    const gens = GENERICOS.slice().sort((x, y) => gPont(y) - gPont(x)).map(g => {
      const on = atual === 'logo:' + g.f;
      const b = el('button', 'fo-item' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-label', g.n); b.dataset.n = semAcento(g.n + ' ' + g.k.join(' '));
      b.append(fotoQuadro(logoUrl(g.f)), el('span', 'fo-nome', g.n));
      b.onclick = () => { M.capas = M.capas || {}; M.capas[cat] = 'logo:' + g.f; fechar('sh-fotos'); volta(); saveManuais('Imagem de ' + nomeC + ' guardada'); };
      return b;
    });
    const secMinhas = el('p', 'fo-sec', 'As tuas fotos'), secGen = el('p', 'fo-sec', 'Genéricos'), secLogos = el('p', 'fo-sec', 'Logótipos');
    const vazio = el('p', 'fo-vazio', 'Nenhuma imagem com esse nome.'); vazio.hidden = true;
    grelha.replaceChildren(secMinhas, nova, inp, ...botoes, secGen, ...gens, secLogos, ...logos, vazio);
    $('fo-msg').textContent = '';
    busca.hidden = false;
    const todos = botoes.concat(gens, logos);
    busca.oninput = () => {
      const qq = semAcento(busca.value.trim()); let n = 0, nl = 0, ng = 0;
      for (const b of todos) { const v = !qq || b.dataset.n.includes(qq); b.hidden = !v; if (v) { n++; if (logos.includes(b)) nl++; else if (gens.includes(b)) ng++; } }
      secLogos.hidden = !nl; secGen.hidden = !ng; nova.hidden = secMinhas.hidden = !!qq && n - nl - ng === 0; vazio.hidden = n > 0; grelha.scrollTop = 0;
    };
  }

  // Lista de categorias para escolher capa
  function abrirCapas() {
    const cont = new Map(); for (const r of rowsTodas()) if (r.tipo !== 'Transferência') cont.set(r.categoria, (cont.get(r.categoria) || 0) + 1);
    const cats = [...cont].sort((a, b) => b[1] - a[1]).map(x => x[0]).concat((M.comerciantes || []).filter(c => !cont.has(c)));
    const linhaConta = c => {
      const b = el('button', 'mf-row'), k = 'conta:' + c; b.type = 'button';
      const t = el('span', 'mf-ico', ico(c)); t.style.background = '#0A84FF'; t.style.color = '#fff'; t.style.fontWeight = '700'; aplicaCapa(t, k);
      b.append(t, el('span', 'mf-lab', c), el('span', 'mf-val', capaDe(k) ? (M.capas && M.capas[k] && M.capas[k] !== SEM_CAPA ? 'Com imagem' : 'Logótipo automático') : 'Sem imagem'), el('span', 'mf-chev', '›'));
      b.onclick = () => abrirFotos(k, 'Imagem de ' + c); return b;
    };
    $('cp-contas').replaceChildren(...listaContas().map(linhaConta));
    $('cp-list').replaceChildren(...cats.map(c => {
      const b = el('button', 'mf-row'); b.type = 'button';
      const t = el('span', 'mf-ico', ico(c)); t.style.background = gcol(grupoDe(c, '', 'Despesa')); t.style.color = '#fff'; t.style.fontWeight = '700'; aplicaCapa(t, c);
      b.append(t, el('span', 'mf-lab', c), el('span', 'mf-val', estadoCapa(c)), el('span', 'mf-chev', '›'));
      b.onclick = () => abrirFotos(c);
      return b;
    }));
    abrir('sh-capas');
  }
  const nomeFoto = n => String(n || '').replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function fotoQuadro(url) { const q = el('span', 'fo-q'); if (url) { const im = document.createElement('img'); im.src = url; im.alt = ''; im.loading = 'lazy'; q.append(im); } return q; }
  async function abrirFotos(cat, titulo, depois) {
    const volta = depois || abrirCapas, nomeC = cat.replace(/^conta:/, ''), eConta = cat.startsWith('conta:');
    $('fo-title').textContent = titulo || 'Capa de ' + cat; $('fo-msg').textContent = '';
    const grelha = $('fo-grid'), busca = $('fo-busca'); grelha.replaceChildren(); busca.value = ''; busca.hidden = true;
    const guardada = M.capas && M.capas[cat], atual = guardada === SEM_CAPA ? null : guardada;
    const auto = !guardada ? capaAuto(cat) : null;
    // Cabeçalho: imagem atual + botão para tirar
    const cab = $('fo-cab'), urlAtual = atual ? (imgDe(atual) || fotosThumbs[atual.toLowerCase()]) : auto ? logoUrl(auto) : null;
    const qAtual = fotoQuadro(urlAtual);
    const nomeAtual = !atual ? (auto ? logoNome(auto) + ' · automático' : (eConta ? 'Sem imagem' : 'Sem capa'))
      : atual.startsWith('local:') ? ((IMGS[atual.slice(6)] || {}).n || 'Imagem') : atual.startsWith('logo:') ? logoNome(atual.slice(5)) : nomeFoto(atual.split('/').pop());
    const txt = el('span', 'fo-cab-txt'); txt.append(el('b', null, nomeC), el('span', null, nomeAtual));
    const partesCab = [qAtual, txt];
    if (atual || auto) {
      const t = el('button', 'fo-tirar', 'Tirar'); t.type = 'button';
      // sem isto, um logótipo automático voltava a aparecer
      t.onclick = () => { M.capas = M.capas || {}; if (capaAuto(cat)) M.capas[cat] = SEM_CAPA; else delete M.capas[cat]; fechar('sh-fotos'); volta(); saveManuais('Imagem removida'); };
      partesCab.push(t);
    }
    cab.replaceChildren(...partesCab);
    abrir('sh-fotos');
    if (modoLocal()) return fotosLocais(cat, atual, volta, nomeC, grelha, busca);
    if (!ligado()) { $('fo-msg').textContent = 'Liga o Dropbox em Ajustes para ver as fotos.'; return; }
    let fotos;
    try { fotos = await carregaFotos(); } catch (e) { $('fo-msg').textContent = /not_found/.test(e.summary || '') ? 'Não encontrei a pasta ' + fotosPasta() + '. Cria-a no Dropbox e põe lá as fotos.' : e.message; return; }
    if (!fotos.length) { $('fo-msg').textContent = 'A pasta ' + fotosPasta() + ' não tem imagens.'; return; }
    // A atual primeiro, depois por nome
    const ord = fotos.slice().sort((x, y) => (atual && y.path_lower === atual.toLowerCase()) - (atual && x.path_lower === atual.toLowerCase()) || nomeFoto(x.name).localeCompare(nomeFoto(y.name), 'pt', { sensitivity: 'base' }));
    const botoes = ord.map(f => {
      const on = atual && atual.toLowerCase() === f.path_lower, nome = nomeFoto(f.name);
      const b = el('button', 'fo-item' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-label', nome); if (on) b.setAttribute('aria-current', 'true');
      const url = fotosThumbs[f.path_lower] || capaCache[f.path_lower];
      b.append(fotoQuadro(url), el('span', 'fo-nome', nome)); if (!url) b.classList.add('a-carregar');
      b.dataset.p = f.path_lower; b.dataset.n = semAcento(nome);
      b.onclick = () => {
        M.capas = M.capas || {}; M.capas[cat] = f.path_display;
        const u = fotosThumbs[f.path_lower]; if (u) { capaCache[f.path_lower] = u; guardaCapaCache(); }
        fechar('sh-fotos'); volta(); saveManuais('Imagem de ' + nomeC + ' guardada'); carregaCapas();
      };
      return b;
    });
    const vazio = el('p', 'fo-vazio', 'Nenhuma imagem com esse nome.'); vazio.hidden = true;
    grelha.append(...botoes, vazio);
    busca.hidden = fotos.length < 9;
    busca.oninput = () => { const q = semAcento(busca.value.trim()); let n = 0; for (const b of botoes) { const v = !q || b.dataset.n.includes(q); b.hidden = !v; if (v) n++; } vazio.hidden = n > 0; grelha.scrollTop = 0; };
    const falta = ord.filter(f => !fotosThumbs[f.path_lower]).map(f => f.path_display);
    for (let i = 0; i < falta.length; i += 25) {
      try {
        const t = await miniaturas(falta.slice(i, i + 25)); Object.assign(fotosThumbs, t);
        for (const [p, u] of Object.entries(t)) {
          const b = grelha.querySelector('[data-p="' + CSS.escape(p) + '"]'); if (b) { b.firstChild.replaceWith(fotoQuadro(u)); b.classList.remove('a-carregar'); }
          if (atual && p === atual.toLowerCase() && !urlAtual) cab.firstChild.replaceWith(fotoQuadro(u));
        }
      } catch (e) { $('fo-msg').textContent = 'Algumas fotos não carregaram: ' + e.message; break; }
    }
  }
  $('abrir-capas').addEventListener('click', abrirCapas);

  // ---------- Folha «Nova categoria»: nome, ícone e hashtags no mesmo sítio ----------
  let NV = null;
  function abrirNova(nome, fim) {
    NV = { fim, ico: null, manual: false, tags: new Set() };
    $('nv-nome').value = String(nome || '').trim().replace(/\s+/g, ' '); $('nv-tag').value = ''; $('nv-busca').value = ''; $('nv-msg').textContent = '';
    $('nv-tags').replaceChildren(...todasTags().map(t => {
      const b = el('button', 'lchip', '#' + t); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.onclick = () => { const on = !NV.tags.has(t); on ? NV.tags.add(t) : NV.tags.delete(t); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); nvAuto(); };
      return b;
    }));
    $('nv-tags').hidden = !todasTags().length;
    nvAuto(); abrir('sh-nova'); $('sh-nova').querySelector('.sheet').scrollTop = 0;
    if (!$('nv-nome').value || window.matchMedia('(pointer:fine)').matches) $('nv-nome').focus();
  }
  const nvNome = () => $('nv-nome').value.trim().replace(/\s+/g, ' ');
  const nvTags = () => [...new Set([...NV.tags, ...partirTags($('nv-tag').value)])];
  // o ícone sugerido: logótipo da marca pelo nome, senão um genérico pelas hashtags e pelo nome
  const nvSugere = () => { const n = nvNome(), l = n && logoAuto(n), g = n || NV.tags.size ? genDe(n, nvTags()) : null; return l ? 'logo:' + l : g ? 'logo:' + g : null; };
  function nvAuto() { if (!NV.manual) NV.ico = nvSugere(); nvGrelha(); nvPreview(); }
  function nvPreview() {
    const n = nvNome(), i = $('nv-ico');
    i.replaceChildren(); i.classList.remove('com-capa');
    const url = NV.ico ? imgDe(NV.ico) : null;
    if (url) { const im = document.createElement('img'); im.src = url; im.alt = ''; im.className = 'capa-img'; i.append(im); i.classList.add('com-capa'); i.style.background = 'transparent'; }
    else { i.textContent = n ? ico(n) : '+'; i.style.background = n ? gcol(grupoDe(n, '', 'Despesa')) : '#8E8E93'; }
    $('nv-ok').classList.toggle('pronto', !!n);
  }
  function nvGrelha() {
    const sug = nvSugere(), on = NV.ico;
    const item = (v, nome, chave) => {
      const b = el('button', 'fo-item' + (on === v ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-label', nome); b.dataset.n = semAcento(chave || nome);
      b.append(fotoQuadro(logoUrl(v.slice(5))), el('span', 'fo-nome', nome));
      // tocar outra vez no escolhido tira o ícone (fica a inicial)
      b.onclick = () => { NV.manual = true; NV.ico = NV.ico === v ? null : v; nvGrelha(); nvPreview(); };
      return b;
    };
    const gens = GENERICOS.map(g => item('logo:' + g.f, g.n, g.n + ' ' + g.k.join(' ')));
    const logos = LOGOS.slice().sort((a, b) => (a.o || 0) - (b.o || 0) || a.n.localeCompare(b.n, 'pt')).map(l => item('logo:' + l.f, l.n));
    // o escolhido e o sugerido vão para o início
    const pont = b => (b.classList.contains('on') ? 2 : 0) + (sug && b.getAttribute('aria-label') === logoNome(sug.slice(5)) ? 1 : 0);
    const ord = arr => arr.map((b, i) => [b, i]).sort((x, y) => pont(y[0]) - pont(x[0]) || x[1] - y[1]).map(x => x[0]);
    const ga = ord(gens), la = ord(logos);
    const secGen = el('p', 'fo-sec', 'Ícones'), secLogos = el('p', 'fo-sec', 'Logótipos');
    const vazio = el('p', 'fo-vazio', 'Nenhum ícone com esse nome.');
    // um logótipo da marca encontrado pelo nome aparece antes dos ícones
    const topo = la.filter(b => pont(b) > 0), resto = la.filter(b => pont(b) === 0);
    $('nv-grid').replaceChildren(...(topo.length ? [el('p', 'fo-sec', 'Sugestão'), ...topo] : []), secGen, ...ga, ...(resto.length ? [secLogos, ...resto] : []), vazio);
    const qq = semAcento($('nv-busca').value.trim()); let n = 0;
    for (const b of $('nv-grid').querySelectorAll('.fo-item')) { const v = !qq || b.dataset.n.includes(qq); b.hidden = !v; if (v) n++; }
    secGen.hidden = !ga.some(b => !b.hidden); secLogos.hidden = !resto.some(b => !b.hidden); vazio.hidden = n > 0;
    const sSug = $('nv-grid').querySelector('.fo-sec'); if (topo.length && sSug) sSug.hidden = !topo.some(b => !b.hidden);
  }
  function nvCriar() {
    const nome = nvNome();
    if (!nome) { $('nv-msg').textContent = 'Escreve o nome da categoria.'; $('nv-nome').focus(); return; }
    if (listaCats().some(c => semAcento(c) === semAcento(nome))) { $('nv-msg').textContent = 'Já existe uma categoria com esse nome.'; $('nv-nome').focus(); return; }
    const tags = nvTags();
    M.comerciantes = (M.comerciantes || []).concat(nome);
    if (tags.length) { M.regras = M.regras || {}; M.regras[nome] = tags; }
    // guarda só o que difere do automático, para continuar a seguir logótipos novos
    const auto = capaAuto(nome); M.capas = M.capas || {};
    if (NV.ico && NV.ico !== 'logo:' + auto) M.capas[nome] = NV.ico;
    else if (!NV.ico && auto) M.capas[nome] = SEM_CAPA;
    const fim = NV.fim; fechar('sh-nova'); document.activeElement && document.activeElement.blur();
    saveManuais('Categoria ' + nome + ' criada' + (tags.length ? ' com ' + tags.map(t => '#' + t).join(' ') : ''));
    if (fim) fim(nome);
  }
  $('nv-nome').addEventListener('input', () => { $('nv-msg').textContent = ''; nvAuto(); });
  $('nv-tag').addEventListener('input', nvAuto);
  $('nv-busca').addEventListener('input', nvGrelha);
  $('nv-ok').addEventListener('click', nvCriar);
  ['nv-nome', 'nv-tag'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); nvCriar(); } }));

  // ---------- Comerciantes: criar novos e escolher a capa de cada um ----------
  function abrirComerciantes() {
    const q = $('cm-nome').value.trim().replace(/\s+/g, ' '), qn = semAcento(q);
    const tcs = new Set(M.transfCats || []);
    const cont = new Map(); for (const r of rowsTodas()) if (r.tipo !== 'Transferência' || tcs.has(r.categoria)) cont.set(r.categoria, (cont.get(r.categoria) || 0) + 1);
    const todos = [...new Set(listaCats().concat([...tcs]))].sort((a, b) => a.localeCompare(b, 'pt')), existe = !!q && todos.some(c => semAcento(c) === qn);
    $('cm-criar').disabled = !q || existe;
    $('cm-msg').textContent = existe ? 'Já existe uma categoria com esse nome.' : '';
    // a hashtag só aparece quando há um nome novo para criar
    $('cm-tagbox').classList.toggle('on', !!q && !existe); $('cm-tag').tabIndex = q && !existe ? 0 : -1;
    $('dl-tags').replaceChildren(...todasTags().map(t => new Option('#' + t)));
    const linhas = todos.filter(c => !qn || semAcento(c).includes(qn)).map(c => {
      const n = cont.get(c) || 0, row = el('div', 'mf-row cm-row');
      const b = el('button', 'cm-abre'); b.type = 'button'; b.setAttribute('aria-label', c);
      const t = el('span', 'mf-ico', ico(c)); t.style.background = gcol(grupoDe(c, '', 'Despesa')); aplicaCapa(t, c);
      const tags = tagsCom(c), sub = el('small', null, (n ? n + (n === 1 ? ' movimento' : ' movimentos') : 'Sem movimentos') + (tcs.has(c) ? ' · conta como transferência' : ''));
      if (tags.length) sub.append(' · ', el('span', 'cm-tags', tags.map(x => '#' + x).join(' ')));
      const lab = el('span', 'cm-lab'); lab.append(el('span', 'mf-lab', c), sub);
      b.append(t, lab, el('span', 'mf-val', estadoCapa(c)), el('span', 'mf-chev', '›'));
      b.onclick = () => abrirCm1(c);
      row.append(b);
      if (!n && (M.comerciantes || []).includes(c)) {
        const x = el('button', 'cm-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Apagar ' + c);
        x.onclick = () => {
          if (!window.confirm('Apagar a categoria ' + c + '?')) return;
          M.comerciantes = M.comerciantes.filter(v => v !== c); if (M.capas) delete M.capas[c]; if (M.regras) delete M.regras[c];
          saveManuais('Categoria apagada'); abrirComerciantes();
        };
        row.append(x);
      }
      return row;
    });
    if (!linhas.length) linhas.push(el('p', 'empty', q ? 'Nenhuma categoria com esse nome. Toca em Criar.' : 'Ainda não há categorias. Escreve um nome em cima para criar a primeira.'));
    $('cm-list').replaceChildren(...linhas);
    abrir('sh-com');
  }
  $('abrir-comerciantes').addEventListener('click', () => { $('cm-nome').value = ''; $('cm-tag').value = ''; abrirComerciantes(); $('sh-com').querySelector('.sheet').scrollTop = 0; });
  $('cm-nome').addEventListener('input', abrirComerciantes);
  $('cm-form').addEventListener('submit', e => {
    e.preventDefault();
    const nome = $('cm-nome').value.trim().replace(/\s+/g, ' ');
    if (!nome || listaCats().some(c => semAcento(c) === semAcento(nome))) return;
    const tags = partirTags($('cm-tag').value);
    M.comerciantes = (M.comerciantes || []).concat(nome);
    if (tags.length) { M.regras = M.regras || {}; M.regras[nome] = tags; }
    $('cm-nome').value = ''; $('cm-tag').value = ''; document.activeElement && document.activeElement.blur();
    saveManuais('Categoria ' + nome + ' criada' + (tags.length ? ' com ' + tags.map(t => '#' + t).join(' ') : '')); abrirComerciantes();
    abrirFotos(nome, 'Capa de ' + nome, () => abrirCm1(nome));
  });

  // Hashtags de um comerciante: "#Groceries, #Food" ou "Groceries" → ['Groceries', 'Food'], com a grafia já usada
  const partirTags = txt => {
    const ja = todasTags();
    return [...new Set(String(txt || '').split(/[,#]+/).map(limpaTag).map(t => t.replace(/\s+/g, ' ')).filter(Boolean)
      .map(t => ja.find(x => x.toLowerCase() === t.toLowerCase()) || t))];
  };
  const tagsCom = c => ((M.regras && M.regras[c]) || []).map(limpaTag).filter(Boolean);

  // Página de um comerciante: capa e hashtags
  let CM1 = null;
  function abrirCm1(c) {
    CM1 = c;
    const eTc = (M.transfCats || []).includes(c);
    const cont = rowsTodas().filter(r => r.categoria === c && (r.tipo !== 'Transferência' || eTc)).length;
    $('cm1-transf').checked = eTc;
    const ic = $('cm1-ico'); ic.className = 'mf-ico cm1-ico'; ic.textContent = ico(c); ic.style.background = gcol(grupoDe(c, '', 'Despesa')); aplicaCapa(ic, c);
    $('cm1-nome').textContent = c; $('cm1-n').textContent = cont ? cont + (cont === 1 ? ' movimento' : ' movimentos') : 'Sem movimentos';
    $('cm1-capa-val').textContent = estadoCapa(c);
    const tags = tagsCom(c);
    $('cm1-tags').replaceChildren(...(tags.length ? tags.map(t => {
      const b = el('button', 'lchip on cm1-chip'); b.type = 'button'; b.setAttribute('aria-label', 'Tirar #' + t);
      b.append('#' + t, el('span', 'x', '×'));
      b.onclick = () => { M.regras[c] = tags.filter(v => v !== t); if (!M.regras[c].length) delete M.regras[c]; saveManuais('#' + t + ' tirada de ' + c); abrirCm1(c); };
      return b;
    }) : [el('p', 'cm1-vazio', 'Ainda sem hashtags.')]));
    // sugestões: as hashtags mais usadas que este comerciante ainda não tem
    const sug = todasTags().filter(t => !tags.some(x => x.toLowerCase() === t.toLowerCase())).slice(0, 10);
    $('cm1-sug').replaceChildren(...sug.map(t => { const b = el('button', 'lchip', '+ #' + t); b.type = 'button'; b.onclick = () => juntaTags(c, [t]); return b; }));
    $('cm1-sug').hidden = !sug.length;
    $('dl-tags').replaceChildren(...todasTags().map(t => new Option('#' + t)));
    $('cm1-add').disabled = !partirTags($('cm1-tag').value).length;
    abrir('sh-cm1');
  }
  function juntaTags(c, novas) {
    if (!novas.length) return;
    M.regras = M.regras || {}; M.regras[c] = [...new Set(tagsCom(c).concat(novas))];
    $('cm1-tag').value = '';
    saveManuais('Todos os movimentos de ' + c + ' passam a ter ' + novas.map(t => '#' + t).join(' ')); abrirCm1(c);
  }
  $('cm1-tag').addEventListener('input', () => { $('cm1-add').disabled = !partirTags($('cm1-tag').value).length; });
  $('cm1-form').addEventListener('submit', e => { e.preventDefault(); if (CM1) juntaTags(CM1, partirTags($('cm1-tag').value)); });
  $('cm1-capa').addEventListener('click', () => { if (CM1) abrirFotos(CM1, 'Capa de ' + CM1, () => abrirCm1(CM1)); });
  $('cm1-transf').addEventListener('change', e => {
    if (!CM1) return;
    const c = CM1, on = e.target.checked, l = new Set(M.transfCats || []);
    on ? l.add(c) : l.delete(c); M.transfCats = [...l].sort((a, b) => a.localeCompare(b, 'pt'));
    compose(); saveManuais(on ? c + ' passa a contar como transferência' : c + ' volta a contar nas despesas e receitas'); abrirCm1(c);
  });
  $('cm1-voltar').addEventListener('click', () => { fechar('sh-cm1'); $('cm1-tag').value = ''; abrirComerciantes(); });

  // ---------- Hashtags, regras por comerciante e listas (filtros guardados) ----------
  const limpaTag = t => String(t || '').replace(/^#+/, '').trim();
  function tagsDe(etq, cat) {
    const base = String(etq || '').split(',').map(limpaTag).filter(Boolean);
    const regra = (M.regras && M.regras[cat]) || [];
    return [...new Set(base.concat(regra.map(limpaTag).filter(Boolean)))];
  }
  const listaAtiva = () => (M.listas || []).find(l => l.id === S.lista) || null;
  function passaLista(r, l) {
    if (!l) return true;
    if (l.tipo === 'Despesa' && r.tipo !== 'Despesa') return false;
    if (l.tipo === 'Receita' && r.tipo !== 'Receita') return false;
    const temT = l.tags && l.tags.length, temC = l.cats && l.cats.length;
    if ((temT || temC) && !((temT && l.tags.some(t => r.tags.includes(t))) || (temC && l.cats.includes(r.categoria)))) return false;
    if (l.contas && l.contas.length && !l.contas.includes(r.conta)) return false;
    return true;
  }
  const passaFiltro = r => (!S.multi.length || (r.ftags || []).some(t => S.multi.includes(t))) && (!S.tag || (r.tags || []).includes(S.tag)) && passaLista(r, listaAtiva());
  function todasTags() {
    const cont = new Map();
    for (const r of rowsTodas()) for (const t of r.tags || []) cont.set(t, (cont.get(t) || 0) + 1);
    for (const ts of Object.values(M.regras || {})) for (const t of ts) if (!cont.has(limpaTag(t))) cont.set(limpaTag(t), 0);
    return [...cont].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt')).map(x => x[0]);
  }

  function drawListas() {
    const box = $('listas-chips'); if (!box) return;
    const chip = (txt, on, fn, cls) => { const b = el('button', 'lchip' + (on ? ' on' : '') + (cls ? ' ' + cls : ''), txt); b.type = 'button'; b.setAttribute('aria-pressed', !!on); b.onclick = fn; return b; };
    const itens = [chip('Tudo', !S.tag && !S.lista, () => set({ tag: '', lista: '' }))];
    for (const l of M.listas || []) itens.push(chip('★ ' + l.nome, S.lista === l.id, () => set({ lista: S.lista === l.id ? '' : l.id, tag: '' }), 'lista'));
    if ((M.listas || []).length) itens.push(el('span', 'lsep'));
    for (const t of todasTags()) itens.push(chip('#' + t, S.tag === t, () => set({ tag: S.tag === t ? '' : t, lista: '' })));
    box.replaceChildren(...itens);
    const on = box.querySelector('.on'); if (on && box.scrollWidth > box.clientWidth) box.scrollLeft = on.offsetLeft - box.clientWidth / 2 + on.offsetWidth / 2;
    const res = $('listas-resumo'), l = listaAtiva();
    if (!S.tag && !l) { res.hidden = true; return; }
    const rows = rowsVis().filter(r => r.tipo !== 'Transferência' && (!S.mes || r.mes === S.mes) && (!S.ano || r.mes.slice(0, 4) === S.ano) && (!S.conta || r.conta === S.conta) && passaFiltro(r));
    const desp = -d3.sum(rows.filter(r => r.montante < 0), r => r.montante), rec = d3.sum(rows.filter(r => r.montante > 0), r => r.montante);
    const partes = [el('b', null, S.tag ? '#' + S.tag : l.nome), ': '];
    if (desp) partes.push('despesas ', el('b', 'neg', eur(desp)));
    if (desp && rec) partes.push(' · ');
    if (rec) partes.push('receitas ', el('b', 'pos', eur(rec)));
    if (!desp && !rec) partes.push('sem movimentos neste período');
    partes.push(' · ' + rows.length + ' movimentos');
    if (l) { const e = el('button', 'link', 'Editar lista'); e.type = 'button'; e.onclick = () => abrirLista(l); partes.push(' ', e); }
    res.replaceChildren(...partes); res.hidden = false;
  }

  // Regras: comerciante (categoria) -> hashtags
  function abrirTags() {
    const cats = listaCats();
    $('tg-cat').replaceChildren(new Option('Escolhe a categoria', ''), ...cats.map(c => new Option(c, c)));
    $('dl-tags').replaceChildren(...todasTags().map(t => new Option('#' + t)));
    $('tg-tag').value = ''; $('tg-msg').textContent = '';
    desenhaRegras(); abrir('sh-tags');
  }
  function desenhaRegras() {
    const regras = Object.entries(M.regras || {}).filter(([, ts]) => ts && ts.length).sort((a, b) => a[0].localeCompare(b[0], 'pt'));
    if (!regras.length) { $('tg-list').replaceChildren(el('p', 'empty', 'Ainda não tens regras. Escolhe uma categoria e escreve a hashtag.')); return; }
    $('tg-list').replaceChildren(...regras.flatMap(([cat, ts]) => ts.map(t => {
      const row = el('div', 'mf-row');
      const i = el('span', 'mf-ico', ico(cat)); i.style.background = gcol(grupoDe(cat, '', 'Despesa')); i.style.color = '#fff'; i.style.fontWeight = '700'; aplicaCapa(i, cat);
      const x = el('button', 'tg-del', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Apagar regra ' + cat + ' #' + t);
      x.onclick = () => { M.regras[cat] = M.regras[cat].filter(v => v !== t); if (!M.regras[cat].length) delete M.regras[cat]; desenhaRegras(); saveManuais('Regra apagada'); };
      row.append(i, el('span', 'mf-lab', cat), el('span', 'mf-val tg-tag', '#' + t), x);
      return row;
    })));
  }
  $('tg-add').addEventListener('click', () => {
    const cat = $('tg-cat').value, t = limpaTag($('tg-tag').value);
    if (!cat) { $('tg-msg').textContent = 'Escolhe a categoria.'; return; }
    if (!t) { $('tg-msg').textContent = 'Escreve a hashtag, por exemplo #Alimentação.'; return; }
    M.regras = M.regras || {}; M.regras[cat] = [...new Set((M.regras[cat] || []).concat(t))];
    $('tg-tag').value = ''; $('tg-msg').textContent = ''; desenhaRegras(); saveManuais('Todos os movimentos de ' + cat + ' passam a ter #' + t);
  });
  $('abrir-tags').addEventListener('click', abrirTags);

  // Listas: filtros guardados
  let LE = null;
  // as escolhidas ficam sempre no início (pela ordem em que as escolheste) e as outras por ordem alfabética;
  // também aparecem as escolhidas que já não têm movimentos, para as poderes tirar
  function chipsMulti(box, opcoes, sel, pref, aoMudar) {
    const extra = [...sel].filter(o => !opcoes.includes(o)), bot = new Map();
    const base = extra.length ? opcoes.concat(extra).sort((x, y) => String(x).localeCompare(String(y), 'pt')) : opcoes;
    const ordena = anima => {
      const antes = new Map([...bot].filter(([, b]) => anima && !b.hidden && b.isConnected).map(([o, b]) => [o, b.getBoundingClientRect()]));
      const nova = [...sel].filter(o => bot.has(o)).concat(base.filter(o => !sel.has(o)));
      nova.forEach(o => box.insertBefore(bot.get(o), vazio));
      if (!anima || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      // movimento suave até ao novo lugar
      for (const [o, r0] of antes) {
        const b = bot.get(o), r1 = b.getBoundingClientRect(), dx = r0.left - r1.left, dy = r0.top - r1.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
        b.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    };
    const vazio = el('p', 'chip-vazio', 'Nada encontrado.');
    for (const o of base) { const b = el('button', 'lchip' + (sel.has(o) ? ' on' : ''), (pref || '') + o); b.type = 'button'; b.setAttribute('aria-pressed', sel.has(o));
      b.onclick = () => { sel.has(o) ? sel.delete(o) : sel.add(o); b.classList.toggle('on', sel.has(o)); b.setAttribute('aria-pressed', sel.has(o)); ordena(true); if (aoMudar) aoMudar(); }; bot.set(o, b); }
    box.replaceChildren(vazio); ordena();
    const q = document.querySelector('[data-filtra="' + box.id + '"]'); if (q) { q.value = ''; filtraChips(box, ''); }
    if (aoMudar) aoMudar();
  }
  // pesquisa nas listas de botões (ignora acentos e maiúsculas)
  const semAc = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^#/, '');
  function filtraChips(box, q) {
    const k = semAc(q.trim()); let n = 0;
    box.querySelectorAll('.lchip').forEach(b => { const ok = !k || semAc(b.textContent).includes(k); b.hidden = !ok; if (ok) n++; });
    const v = box.querySelector('.chip-vazio'); if (v) v.hidden = n > 0;
  }
  document.querySelectorAll('[data-filtra]').forEach(i => i.addEventListener('input', () => filtraChips($(i.dataset.filtra), i.value)));
  function abrirLista(l) {
    LE = { id: l ? l.id : null, tipo: l ? l.tipo || 'Tudo' : 'Tudo', tags: new Set(l ? l.tags : (S.tag ? [S.tag] : [])), cats: new Set(l ? l.cats : []), contas: new Set(l ? l.contas : []) };
    $('ls-title').textContent = l ? 'Editar lista' : 'Nova lista';
    $('ls-nome').value = l ? l.nome : (S.tag || '');
    $('ls-tipo').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === LE.tipo));
    chipsMulti($('ls-tags'), todasTags(), LE.tags, '#');
    chipsMulti($('ls-cats'), listaCats(), LE.cats);
    chipsMulti($('ls-contas'), listaContas(), LE.contas);
    $('ls-del').hidden = !l; $('ls-msg').textContent = '';
    abrir('sh-lista');
  }
  $('ls-tipo').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { LE.tipo = b.dataset.v; $('ls-tipo').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }));
  $('ls-ok').addEventListener('click', () => {
    const nome = $('ls-nome').value.trim();
    if (!nome) { $('ls-msg').textContent = 'Dá um nome à lista, por exemplo Supermercado.'; return; }
    if (!LE.tags.size && !LE.cats.size && !LE.contas.size && LE.tipo === 'Tudo') { $('ls-msg').textContent = 'Escolhe pelo menos uma hashtag, categoria, conta ou tipo.'; return; }
    const l = { id: LE.id || novoId(), nome, tipo: LE.tipo, tags: [...LE.tags], cats: [...LE.cats], contas: [...LE.contas] };
    M.listas = (M.listas || []).filter(x => x.id !== l.id).concat(l);
    S.lista = l.id; S.tag = '';
    fechar('sh-lista'); saveManuais(LE.id ? 'Lista atualizada' : 'Lista «' + nome + '» criada');
  });
  $('ls-del').addEventListener('click', () => {
    if (!window.confirm('Apagar esta lista? Os movimentos não são apagados.')) return;
    M.listas = (M.listas || []).filter(x => x.id !== LE.id); if (S.lista === LE.id) S.lista = '';
    fechar('sh-lista'); saveManuais('Lista apagada');
  });
  $('nova-lista').addEventListener('click', () => abrirLista(null));
  $('so-conta').addEventListener('change', e => {
    const sc = e.target; if (sc.value !== '__nova') { SE.contaAnt = sc.value; return; }
    const nome = (window.prompt('Nome da conta (como aparece no banco, por exemplo WiZink):') || '').trim();
    if (!nome) { sc.value = SE.contaAnt; return; }
    const ja = [...sc.options].find(o => o.value.toLowerCase() === nome.toLowerCase() && o.value !== '__nova');
    if (!ja) sc.add(new Option(nome, nome), sc.options.length - 1);
    sc.value = ja ? ja.value : nome; SE.contaAnt = sc.value;
  });
  $('so-ok').addEventListener('click', () => {
    const nome = $('so-nome').value.trim();
    if (!nome) { $('so-msg').textContent = 'Dá um nome a esta soma, por exemplo Comida.'; return; }
    if (!SE.tags.size) { $('so-msg').textContent = 'Escolhe pelo menos uma hashtag.'; return; }
    const limTxt = $('so-lim').value.trim();
    const limite = limTxt ? numPT(limTxt) : 0;
    if (limTxt && !(limite >= 0)) { $('so-msg').textContent = 'O limite tem de ser um número, por exemplo 350.'; return; }
    const sm = { id: SE.id || novoId(), nome, tags: [...SE.tags] }; if (limite > 0) sm.limite = Math.round(limite * 100) / 100;
    // guarda a conta só quando é diferente da que a app sugere sozinha (assim continua a seguir contas novas)
    const conta = $('so-conta').value === '__nova' ? '' : $('so-conta').value, auto = contaAuto(sm);
    if (conta !== (auto ? auto.conta : '')) sm.conta = conta;
    const contaNova = conta && !contas().some(c => c.conta === conta) ? conta : '';
    if (contaNova) M.contas = (M.contas || []).concat(contaNova);
    const lst = M.somas || [], i = lst.findIndex(x => x.id === sm.id);
    M.somas = i >= 0 ? lst.map(x => x.id === sm.id ? sm : x) : lst.concat(sm);
    if (!SE.id) { SOMA = []; guardaSel(); }
    fechar('sh-soma'); saveManuais(SE.id ? 'Soma atualizada' : 'Soma «' + nome + '» guardada');
    // conta nova: pede logo o saldo que o banco mostra
    if (contaNova) setTimeout(() => abrirAcerto(contas().find(c => c.conta === contaNova)), 350);
  });
  $('so-del').addEventListener('click', () => {
    if (!window.confirm('Apagar esta soma guardada? As hashtags e os movimentos não são apagados.')) return;
    M.somas = (M.somas || []).filter(x => x.id !== SE.id);
    fechar('sh-soma'); saveManuais('Soma apagada');
  });
  $('nova-soma').addEventListener('click', () => abrirSoma(null, SOMA));
  $('ordenar-somas').addEventListener('click', () => {
    ORD_SOMAS = !ORD_SOMAS; drawSoma();
    if (!ORD_SOMAS && ORD_MUDOU) { ORD_MUDOU = false; saveManuais('Ordem das somas guardada'); }
  });

  // 5. Editor de grupos
  const NOMES_G = Object.keys(GRUPOS).filter(g => g !== 'Rendimentos' && g !== 'Dinheiro').concat(['Rendimentos', 'Dinheiro', 'Outros']);
  let gPend = {};
  function abrirGrupos() {
    gPend = { ...M.grupos };
    const cats = listaCats();
    const atual = c => gPend[c] || grupoBase(c);
    const porGrupo = new Map(NOMES_G.map(g => [g, []]));
    for (const c of cats) { const g = atual(c); if (!porGrupo.has(g)) porGrupo.set(g, []); porGrupo.get(g).push(c); }
    const out = [];
    for (const [g, cs] of porGrupo) {
      if (!cs.length) continue;
      const h = el('div', 'g-head'); const dot = el('span', 'g-dot'); dot.style.background = gcol(g); h.append(dot, el('span', null, g + ' · ' + cs.length));
      out.push(h);
      for (const c of cs) {
        const linha = el('label', 'g-row'); const sel = el('select', 'g-sel'); sel.setAttribute('aria-label', 'Grupo de ' + c);
        sel.replaceChildren(...NOMES_G.map(n => new Option(n, n))); sel.value = atual(c);
        sel.onchange = () => { if (sel.value === grupoBase(c)) delete gPend[c]; else gPend[c] = sel.value; linha.classList.add('mudou'); };
        linha.append(el('span', 'g-cat', c), sel); out.push(linha);
      }
    }
    $('g-list').replaceChildren(...out);
    abrir('sh-grupos');
  }
  $('edit-grupos').addEventListener('click', abrirGrupos);
  $('g-ok').addEventListener('click', () => { M.grupos = gPend; fechar('sh-grupos'); saveManuais('Grupos guardados'); });
  $('g-reset').addEventListener('click', () => { if (!window.confirm('Voltar aos grupos originais?')) return; M.grupos = {}; fechar('sh-grupos'); saveManuais('Grupos repostos'); });

  // ---------- Os teus dados: cópias para o iCloud/Ficheiros, restaurar, passar do Dropbox para o iPhone ----------
  const ALT_KEY = 'saldo.alterado', COPIA_KEY = 'saldo.copia', ADIA_KEY = 'saldo.copia.adiada', DIAS_COPIA = 7;
  const temDados = () => M.movimentos.length > 0 || M.contas.length > 0 || Object.keys(M.saldos).length > 0;
  const diasDesde = t => Math.floor((Date.now() - (+t || 0)) / 864e5);
  function fmtQuando(t) { if (!+t) return 'nunca'; const d = diasDesde(t); return d === 0 ? 'hoje' : d === 1 ? 'ontem' : 'há ' + d + ' dias'; }
  function pacoteCopia() {
    return { app: 'Saldo', formato: 1, criada: new Date().toISOString(), dados: M, imagens: IMGS, perfil: PERFIL };
  }
  async function guardarCopia() {
    const hj = hoje(), nome = 'Saldo-copia-' + hj + '.json';
    const blob = new Blob([JSON.stringify(pacoteCopia())], { type: 'application/json' });
    const ficheiro = new File([blob], nome, { type: 'application/json' });
    let feito = false;
    // no iPhone abre o menu de partilha: escolhe "Guardar em Ficheiros" → iCloud Drive
    if (navigator.canShare && navigator.canShare({ files: [ficheiro] })) {
      try { await navigator.share({ files: [ficheiro], title: nome }); feito = true; }
      catch (e) { if (e && e.name === 'AbortError') return false; }
    }
    if (!feito) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.append(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); feito = true;
    }
    store.set(COPIA_KEY, String(Date.now())); store.del(ADIA_KEY);
    toast('Cópia criada'); desenhaDados(); avisoCopia();
    return true;
  }
  function aplicaCopia(j) {
    if (!j || j.app !== 'Saldo' || !j.dados) throw new Error('Este ficheiro não é uma cópia do Saldo.');
    M = migraNomes(normaliza(j.dados));
    IMGS = j.imagens && typeof j.imagens === 'object' ? j.imagens : {};
    if (j.perfil && typeof j.perfil === 'object') { PERFIL = j.perfil; store.set(PERFIL_KEY, JSON.stringify(PERFIL)); aplicaPerfil(); }
    store.set(MAN_KEY, JSON.stringify(M)); guardaImgs();
    store.set(MODO_KEY, 'local'); store.del(CFG.cache); S.base = []; S.meta = null;
    store.set(COPIA_KEY, String(Date.now())); store.set(ALT_KEY, String(Date.now()));
  }
  async function restaurarCopia(file) {
    let j; try { j = JSON.parse(await file.text()); } catch (e) { throw new Error('Não consegui ler esse ficheiro.'); }
    if (j && j.app === 'Saldo' && j.dados) {
      const n = (j.dados.movimentos || []).length;
      if (temDados() && !window.confirm('Substituir os dados deste iPhone pela cópia de ' + String(j.criada || '').slice(0, 10) + ' (' + n + ' movimentos)?')) return;
      aplicaCopia(j); compose(); render(); desenhaDados(); avisoCopia(); toast('Cópia restaurada: ' + n + ' movimentos');
      return;
    }
    throw new Error('Este ficheiro não é uma cópia do Saldo.');
  }
  // Movimentos de uma exportação do MoneyStats passam a ser movimentos da app (sem repetir os que já lá estão)
  function importarMovimentos(rows) {
    const ja = new Set(M.movimentos.map(m => m.imp).filter(Boolean));
    const vistos = new Map(), extra = M.tagsMov || {}, novos = [];
    for (const r of rows) {
      if (r.manual) continue;
      const kb = [r.data, r.conta, r.montante, r.categoria].join('|'), n = (vistos.get(kb) || 0) + 1; vistos.set(kb, n);
      const imp = kb + '#' + n; if (ja.has(imp)) continue;
      const m = { id: novoId() + novos.length.toString(36), data: r.data, montante: r.montante, conta: r.conta, categoria: r.categoria, etiquetas: r.etiquetas || '', tipo: r.tipo, imp };
      if (Array.isArray(extra[imp])) { extra['m:' + m.id + ':' + m.data + '#1'] = extra[imp]; delete extra[imp]; }
      novos.push(m);
    }
    M.tagsMov = extra; M.movimentos = M.movimentos.concat(novos);
    return novos.length;
  }
  async function passarParaIphone() {
    if (!S.base || !S.base.length) { toast('Ainda não há dados do Dropbox para passar. Toca em Atualizar primeiro.', true); return; }
    if (!window.confirm('Passar os ' + S.base.length + ' movimentos e as imagens para este iPhone? A partir daí registas tudo no Saldo e o Dropbox deixa de ser usado. O que está no Dropbox fica lá, sem alterações.')) return;
    $('dd-msg').textContent = 'A preparar as imagens…';
    // imagens: as miniaturas do Dropbox passam a ficar guardadas neste iPhone
    const caminhos = [...new Set(Object.values(M.capas || {}).filter(p => p && p !== SEM_CAPA && !/^(local|logo):/.test(String(p))))];
    const falta = caminhos.filter(p => !capaCache[p.toLowerCase()]);
    if (falta.length && ligado()) { try { Object.assign(capaCache, await miniaturas(falta)); } catch (e) {} }
    const idDe = new Map();
    for (const p of caminhos) {
      const d = capaCache[p.toLowerCase()]; if (!d) continue;
      const id = 'd' + (idDe.size + 1).toString(36) + Date.now().toString(36).slice(-4);
      idDe.set(p, id); IMGS[id] = { n: nomeFoto(p.split('/').pop()), d };
    }
    for (const [k, p] of Object.entries(M.capas || {})) if (idDe.has(p)) M.capas[k] = 'local:' + idDe.get(p);
    // os nomes das imagens passam a ser os da conta/comerciante onde estão a ser usadas
    for (const [k, p] of Object.entries(M.capas || {})) { const id = String(p).replace(/^local:/, ''); if (IMGS[id] && /^man_|^\d/.test(IMGS[id].n)) IMGS[id].n = k.replace(/^conta:/, ''); }
    const n = importarMovimentos(S.base);
    try { store.del(CFG.cache); store.del(CAPA_KEY); } catch (e) {}
    if (!guardaImgs()) { $('dd-msg').textContent = 'Não houve espaço para as imagens; os movimentos passaram na mesma.'; IMGS = {}; }
    store.set(MODO_KEY, 'local');
    S.base = []; S.meta = null;
    try { store.set(MAN_KEY, JSON.stringify(M)); } catch (e) { toast('Não há espaço neste iPhone para guardar os movimentos.', true); store.set(MODO_KEY, 'dropbox'); return; }
    store.set(ALT_KEY, String(Date.now())); store.del(COPIA_KEY);
    compose(); render(); desenhaDados(); avisoCopia();
    $('dd-msg').textContent = n + ' movimentos e ' + idDe.size + ' imagens passaram para este iPhone. Faz já a primeira cópia.';
  }
  function desenhaDados() {
    const local = modoLocal();
    $('dd-onde').textContent = local ? 'Neste iPhone' : 'No Dropbox';
    $('dd-copia').textContent = fmtQuando(store.get(COPIA_KEY));
    $('dd-mov').textContent = S.rows.length + ' movimentos' + (S.agendados ? ' · mais ' + S.agendados + (S.agendados === 1 ? ' de um mês seguinte, que entra' : ' de meses seguintes, que entram') + ' nos saldos quando chegar o mês' : '');
    $('dd-passar').hidden = local || !S.base || !S.base.length;
    $('dd-dropbox').hidden = !local || !ligadoDbx();
    $('dd-local-only').hidden = !local;
    const sub = $('aj-dados-sub'); if (sub) sub.textContent = local ? 'Neste iPhone · última cópia ' + fmtQuando(store.get(COPIA_KEY)) : 'No Dropbox';
    document.body.classList.toggle('modo-local', local);
    if (local && !S.meta) showSource(null);
  }
  function abrirDados() { $('dd-msg').textContent = ''; desenhaDados(); abrir('sh-dados'); }
  // aviso para fazer cópia: só no modo local, com dados alterados e sem cópia há 7 dias (ou adiado até amanhã)
  function avisoCopia() {
    const av = $('aviso-copia'); if (!av) return;
    const c = +store.get(COPIA_KEY) || 0, alt = +store.get(ALT_KEY) || 0, adia = +store.get(ADIA_KEY) || 0;
    const mostra = modoLocal() && temDados() && alt > c && (!c || diasDesde(c) >= DIAS_COPIA) && Date.now() > adia;
    av.hidden = !mostra;
    if (mostra) $('aviso-copia-t').textContent = c ? 'A tua última cópia foi ' + fmtQuando(c) + '. Guarda uma nova no iCloud Drive.' : 'Ainda não tens nenhuma cópia dos teus dados. Guarda uma no iCloud Drive.';
  }
  $('aj-dados').addEventListener('click', abrirDados);
  $('dd-guardar').addEventListener('click', () => guardarCopia().catch(e => toast(e.message, true)));
  $('dd-restaurar').addEventListener('click', () => $('dd-ficheiro').click());
  $('dd-ficheiro').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { await restaurarCopia(f); } catch (err) { $('dd-msg').textContent = err.message; }
  });
  $('dd-passar').addEventListener('click', () => passarParaIphone().catch(e => { $('dd-msg').textContent = e.message; }));
  $('dd-dropbox').addEventListener('click', () => { if (!window.confirm('Voltar a ler os dados do Dropbox (exportação do MoneyStats)? Os dados deste iPhone ficam guardados, mas deixam de aparecer.')) return; store.set(MODO_KEY, 'dropbox'); fechar('sh-dados'); location.reload(); });
  $('dd-importar').addEventListener('click', () => $('dd-export').click());
  $('dd-export').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const n = importarMovimentos(parseExport(await f.text())); await saveManuais(null); $('dd-msg').textContent = n ? n + ' movimentos novos importados.' : 'Não havia movimentos novos nesse ficheiro.'; desenhaDados(); }
    catch (err) { $('dd-msg').textContent = err.message; }
  });
  $('aviso-copia-ok').addEventListener('click', () => guardarCopia().catch(e => toast(e.message, true)));
  $('aviso-copia-x').addEventListener('click', () => { store.set(ADIA_KEY, String(Date.now() + 864e5)); avisoCopia(); });
  // boas-vindas: três passos → pergunta do saldo da conta principal
  const onbPasso = n => { $('onb-1').hidden = n !== 1; $('onb-2').hidden = n !== 2; $('onb-erro').textContent = ''; if (n === 2) setTimeout(() => $('onb-nome').focus(), 50); };
  $('onb-comecar').addEventListener('click', () => onbPasso(2));
  $('onb-voltar').addEventListener('click', () => onbPasso(1));
  $('onb-copia').addEventListener('click', () => $('dd-ficheiro').click());
  for (const id of ['onb-nome', 'onb-valor']) $(id).addEventListener('input', () => { $('onb-erro').textContent = ''; });
  $('onb-2').addEventListener('submit', e => {
    e.preventDefault();
    const nome = $('onb-nome').value.trim() || 'Conta à ordem';
    const txt = $('onb-valor').value.replace(/\s/g, '').replace(/€/g, '').replace(/−/g, '-');
    const v = txt ? numPT(txt) : 0;
    if (!isFinite(v)) { $('onb-erro').textContent = 'Escreve o saldo que a app do banco mostra, por exemplo 1250,00.'; $('onb-valor').focus(); return; }
    if (!M.contas.includes(nome)) M.contas.push(nome);
    M.saldos[nome] = { real: Math.round(v * 100) / 100, calc: 0, em: new Date().toISOString() };
    M.limites = M.limites || {}; M.limites[nome] = 0;
    onbPasso(1); $('onb-nome').value = ''; $('onb-valor').value = '';
    saveManuais('Conta ' + nome + ' criada');
    abrirTotal();
  });
  $('onboard-restaurar').addEventListener('click', () => $('dd-ficheiro').click());

  // ---------- Arranque ----------
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  (async function start() {
    try { await finishLogin(); } catch (e) { openSheet(e.message); }
    const c = modoLocal() ? null : JSON.parse(store.get(CFG.cache) || 'null');
    if (c && c.text) { try { useData(c, false); } catch (e) { store.del(CFG.cache); } }
    else if (M.movimentos.length || temDados()) { compose(); }
    render(); desenhaDados(); avisoCopia();
    carregaLogos();
    // o ecrã do saldo é a página principal: abre sempre primeiro
    if (S.rows.length || (modoLocal() && temDados())) abrirTotal();
    if (ligado()) refresh(true);
    // pede ao iPhone para não apagar os dados desta app quando falta espaço
    if (modoLocal() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  })();
})();
