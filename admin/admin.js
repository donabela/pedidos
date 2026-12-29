/* Painel administrativo Dona Bela – usa o Apps Script (token temporário, sem senha no código) */
(function () {
  'use strict';
  var API = window.DONA_BELA_CONFIG.API_URL;
  var STATUS = ['Recebido', 'Confirmado', 'Em preparação', 'Pronto', 'Entregue'];
  var TK = 'donabela_admin_token';
  var pedidos = [], filtroStatus = '', produtos = [];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function brl(v) { return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function fdata(iso) { var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }
  function freg(s) { return s ? fdata(s) + ' ' + String(s).slice(11, 16) : ''; }
  function token() { try { return sessionStorage.getItem(TK) || ''; } catch (e) { return ''; } }
  function setToken(t) { try { t ? sessionStorage.setItem(TK, t) : sessionStorage.removeItem(TK); } catch (e) { /* ignore */ } }
  var tt;
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('show'); }, 2400); }

  function call(action, extra) {
    if (!API) return Promise.reject(new Error('API_URL não configurada em js/config.js.'));
    var body = Object.assign({ action: action, token: token() }, extra || {});
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) { var e = new Error(res.error || 'Erro.'); e.code = res.code; throw e; }
        return res;
      });
  }
  function onErr(e) {
    if (e.code === 'auth' && token()) { setToken(''); showLogin('Sessão expirada. Entre novamente.'); return; }
    toast(e.message || 'Erro de conexão.');
  }

  /* ---------- login ---------- */
  function showLogin(msg) {
    $('#appView').hidden = true; $('#loginView').hidden = false;
    var er = $('#loginErr'); er.hidden = !msg; er.textContent = msg || '';
    $('#senha').value = '';
  }
  function showApp() {
    $('#loginView').hidden = true; $('#appView').hidden = false;
    loadOrders();
  }
  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('#loginBtn'); btn.disabled = true; btn.textContent = 'Entrando…';
    call('login', { senha: $('#senha').value }).then(function (r) { setToken(r.token); showApp(); })
      .catch(function (err) { var er = $('#loginErr'); er.textContent = err.message; er.hidden = false; })
      .then(function () { btn.disabled = false; btn.textContent = 'Entrar'; });
  });
  $('#logoutBtn').addEventListener('click', function () { call('logout').catch(function () { }); setToken(''); showLogin(); });

  /* ---------- abas ---------- */
  $$('.tab').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('.tab').forEach(function (x) { x.classList.toggle('active', x === b); });
      $('#tabPedidos').hidden = b.dataset.tab !== 'pedidos';
      $('#tabConfig').hidden = b.dataset.tab !== 'config';
      $('#tabSenha').hidden = b.dataset.tab !== 'senha';
      if (b.dataset.tab === 'config') loadConfig(); else if (b.dataset.tab === 'pedidos') loadOrders();
    });
  });

  /* ---------- pedidos ---------- */
  function loadOrders() {
    $('#count').textContent = 'Carregando…';
    call('listarPedidos').then(function (r) { pedidos = r.pedidos; render(); }).catch(onErr);
  }
  function filtrados() {
    var q = $('#q').value.trim().toLowerCase(), campo = $('#fCampo').value, de = $('#fDe').value, ate = $('#fAte').value;
    return pedidos.filter(function (p) {
      if (filtroStatus && p.status !== filtroStatus) return false;
      if (q && (p.nome.toLowerCase().indexOf(q) === -1 && p.id.toLowerCase().indexOf(q.replace('#', '')) === -1)) return false;
      var d = String(campo === 'registro' ? p.registro : p.data).slice(0, 10);
      if (de && d < de) return false;
      if (ate && d > ate) return false;
      return true;
    });
  }
  function render() {
    var sel = $('#fStatus');
    if (sel.options.length === 1) STATUS.forEach(function (s) { sel.add(new Option(s, s)); });
    var cont = {}; STATUS.forEach(function (s) { cont[s] = 0; });
    pedidos.forEach(function (p) { if (cont[p.status] != null) cont[p.status]++; });
    $('#stats').innerHTML = '<button class="stat' + (!filtroStatus ? ' on' : '') + '" data-s=""><b>' + pedidos.length + '</b><span>Todos</span></button>' +
      STATUS.map(function (s) { return '<button class="stat' + (filtroStatus === s ? ' on' : '') + '" data-s="' + esc(s) + '"><b>' + cont[s] + '</b><span>' + esc(s) + '</span></button>'; }).join('');
    var lista = filtrados();
    $('#count').textContent = lista.length + ' pedido(s) exibido(s)';
    $('#orders').innerHTML = lista.length ? lista.map(function (p) {
      return '<article class="order st-' + esc(p.status) + '">' +
        '<div class="order-top"><div><span class="id">#' + esc(p.id) + '</span><h3>' + esc(p.nome) + '</h3></div><span class="pill">' + esc(p.status) + '</span></div>' +
        '<div class="meta">' + esc(p.tipo) + (p.bairro ? ' (' + esc(p.bairro) + ')' : '') + ' · para ' + fdata(p.data) + ' às ' + esc(p.horario) + ' · registrado em ' + freg(p.registro) + '</div>' +
        '<div class="prods">' + esc(p.produtos) + '</div>' +
        '<div class="order-bottom"><span class="total">' + brl(p.total) + '</span><div class="actions">' +
        '<select data-id="' + esc(p.id) + '" aria-label="Alterar status">' + STATUS.map(function (s) { return '<option' + (s === p.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
        '<button class="btn btn-ghost" data-open="' + esc(p.id) + '">Detalhes</button></div></div></article>';
    }).join('') : '<div class="empty">Nenhum pedido encontrado.</div>';
  }
  $('#stats').addEventListener('click', function (e) { var b = e.target.closest('.stat'); if (!b) return; filtroStatus = b.dataset.s; $('#fStatus').value = filtroStatus; render(); });
  ['q', 'fStatus', 'fCampo', 'fDe', 'fAte'].forEach(function (id) {
    $('#' + id).addEventListener('input', function () { if (id === 'fStatus') filtroStatus = this.value; render(); });
  });
  $('#clearBtn').addEventListener('click', function () { $('#q').value = ''; $('#fDe').value = ''; $('#fAte').value = ''; $('#fStatus').value = ''; filtroStatus = ''; render(); });
  $('#refreshBtn').addEventListener('click', loadOrders);

  $('#orders').addEventListener('change', function (e) {
    var s = e.target.closest('select[data-id]'); if (!s) return;
    mudarStatus(s.dataset.id, s.value);
  });
  $('#orders').addEventListener('click', function (e) { var b = e.target.closest('[data-open]'); if (b) openDetail(b.dataset.open); });

  function mudarStatus(id, st, after) {
    call('atualizarStatus', { id: id, status: st }).then(function () {
      pedidos.forEach(function (p) { if (p.id === id) p.status = st; });
      render(); toast('Status: ' + st); if (after) after();
    }).catch(function (e) { onErr(e); render(); });
  }

  /* ---------- detalhe ---------- */
  function openDetail(id) {
    var m = $('#detail'); m.classList.add('open'); m.setAttribute('aria-hidden', 'false');
    $('#dBody').innerHTML = '<p class="muted">Carregando…</p>';
    call('detalhePedido', { id: id }).then(function (r) { drawDetail(r.pedido); }).catch(function (e) { closeDetail(); onErr(e); });
  }
  function drawDetail(p) {
    $('#dTitle').textContent = 'Pedido #' + p.id;
    var tel = String(p.telefone).replace(/\D/g, ''), wa = 'https://wa.me/' + (tel.length <= 11 ? '55' + tel : tel) +
      '?text=' + encodeURIComponent('Olá, ' + p.nome.split(' ')[0] + '! Aqui é da Dona Bela, sobre o seu pedido #' + p.id + '.');
    $('#dBody').innerHTML =
      '<div class="st-btns">' + STATUS.map(function (s) { return '<button data-st="' + esc(s) + '" class="' + (s === p.status ? 'cur' : '') + '">' + esc(s) + '</button>'; }).join('') + '</div>' +
      '<dl><dt>Cliente</dt><dd>' + esc(p.nome) + '</dd><dt>Telefone</dt><dd>' + esc(p.telefone) + '</dd>' +
      '<dt>Atendimento</dt><dd>' + esc(p.tipo) + '</dd>' + (p.tipo === 'Entrega' ? '<dt>Bairro</dt><dd>' + esc(p.bairro || '—') + '</dd><dt>Endereço</dt><dd>' + esc(p.endereco) + '</dd>' : '') +
      '<dt>Data e horário desejados</dt><dd>' + fdata(p.data) + ' às ' + esc(p.horario) + '</dd>' +
      '<dt>Registrado em</dt><dd>' + freg(p.registro) + '</dd>' +
      '<dt>Observações</dt><dd>' + (esc(p.obs) || '—') + '</dd></dl>' +
      '<table class="d-items"><thead><tr><th>Produto</th><th>Qtd</th><th>Subtotal</th></tr></thead><tbody>' +
      p.itens.map(function (i) { return '<tr><td>' + esc(i.produto) + '<br><small>' + esc(i.modalidade) + ' · ' + brl(i.precoCento) + '/cento</small></td><td>' + i.quantidade + '</td><td>' + brl(i.subtotal) + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      (p.taxa > 0 ? '<div class="d-total" style="font-size:15px;font-weight:400"><span>Taxa de entrega</span><span>' + brl(p.taxa) + '</span></div>' : '') +
      '<div class="d-total"><span>Total</span><span>' + brl(p.total) + '</span></div>' +
      '<a class="wa" href="' + wa + '" target="_blank" rel="noopener">Falar com o cliente no WhatsApp</a>';
    $$('#dBody [data-st]').forEach(function (b) {
      b.addEventListener('click', function () { mudarStatus(p.id, b.dataset.st, function () { $$('#dBody [data-st]').forEach(function (x) { x.classList.toggle('cur', x === b); }); }); });
    });
  }
  function closeDetail() { var m = $('#detail'); m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); }
  $('#dClose').addEventListener('click', closeDetail);
  $('#detail').addEventListener('mousedown', function (e) { if (e.target === this) closeDetail(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDetail(); });

  /* ---------- configurações / preços ---------- */
  function loadConfig() {
    call('lerConfigAdmin').then(function (r) {
      var f = $('#cfgForm'), c = r.config; produtos = r.produtos;
      $$('[name]', f).forEach(function (el) { if (c[el.name] != null) el.value = c[el.name]; });
      f.aceitando_pedidos.value = /^(n|não|nao|false|0)$/i.test(c.aceitando_pedidos || '') ? 'NÃO' : 'SIM';
      $('#prodRows').innerHTML = produtos.map(function (p) {
        return '<tr><td>' + esc(p.nome) + '</td><td><input data-k="preco.' + p.id + '.congelado" inputmode="decimal" value="' + esc(p.congelado) + '" placeholder="padrão"></td>' +
          '<td><input data-k="preco.' + p.id + '.airfryer" inputmode="decimal" value="' + esc(p.airfryer) + '" placeholder="padrão"></td></tr>';
      }).join('');
      $('#bairroRows').innerHTML = (r.bairros || []).map(linhaBairro).join('');
    }).catch(onErr);
  }
  function linhaBairro(b) {
    return '<tr><td><input data-b="nome" value="' + esc(b.nome) + '" aria-label="Bairro"></td>' +
      '<td><input data-b="taxa" inputmode="decimal" value="' + esc(b.taxa == null ? '' : b.taxa) + '" aria-label="Taxa"></td></tr>';
  }
  $('#addBairro').addEventListener('click', function () { $('#bairroRows').insertAdjacentHTML('beforeend', linhaBairro({ nome: '', taxa: '' })); });
  $('#cfgForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, cfg = {}, er = $('#cfgErr'), btn = $('#cfgBtn');
    $$('[name]', f).forEach(function (el) { cfg[el.name] = el.value; });
    $$('#prodRows [data-k]').forEach(function (el) { cfg[el.dataset.k] = el.value; });
    var bairros = $$('#bairroRows tr').map(function (tr) { return { nome: $('[data-b="nome"]', tr).value, taxa: $('[data-b="taxa"]', tr).value }; });
    er.hidden = true; btn.disabled = true; btn.textContent = 'Salvando…';
    call('salvarConfig', { config: cfg, bairros: bairros }).then(function () { toast('Configurações salvas!'); })
      .catch(function (err) { if (err.code === 'auth') return onErr(err); er.textContent = err.message; er.hidden = false; })
      .then(function () { btn.disabled = false; btn.textContent = 'Salvar alterações'; });
  });

  /* ---------- trocar senha ---------- */
  $('#pwdForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, er = $('#pwdErr'), btn = $('#pwdBtn');
    er.hidden = true;
    if (f.nova.value !== f.conf.value) { er.textContent = 'As senhas novas não são iguais.'; er.hidden = false; return; }
    btn.disabled = true; btn.textContent = 'Trocando…';
    call('trocarSenha', { senhaAtual: f.atual.value, novaSenha: f.nova.value }).then(function (r) {
      setToken(r.token); f.reset(); toast('Senha alterada com sucesso!');
    }).catch(function (err) {
      if (err.code === 'auth') return onErr(err);
      er.textContent = err.message; er.hidden = false;
    }).then(function () { btn.disabled = false; btn.textContent = 'Trocar senha'; });
  });

  /* ---------- início ---------- */
  if (token()) showApp(); else showLogin(API ? '' : 'API_URL não configurada em js/config.js.');
})();
