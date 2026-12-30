/* =====================================================================
   DONA BELA – Loja de encomendas (frontend)
   ===================================================================== */
(function () {
  'use strict';

  var CFG = window.DONA_BELA_CONFIG;
  var STEP = 5, MIN = 5, MAX = 5000;
  var MIN_PEDIDO = 50; // total mínimo de salgados, somando todos os sabores
  var MODS = {
    congelado: { label: 'Congelado', full: 'Congelados (para fritar em casa)' },
    airfryer: { label: 'Air Fryer', full: 'Preparados para Air Fryer' }
  };
  var LS_CART = 'donabela_cart_v1', LS_MOD = 'donabela_mod_v1', LS_CLI = 'donabela_cliente_v1';

  var state = {
    config: JSON.parse(JSON.stringify(CFG.PADRAO)),
    cart: [],
    modality: null,
    cards: {},
    requestId: null,
    submitting: false,
    cliente: null,
    lastFocus: null
  };

  /* ---------- utilidades ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function brl(cents) {
    return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function prod(id) { return CFG.PRODUTOS.filter(function (p) { return p.id === id; })[0]; }
  function uid() {
    var a = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function fmtDate(iso) { var p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  /* ---------- preços (em centavos por cento) ---------- */
  function precoCento(pid, mod) {
    var pr = state.config.precos, p = pr.produtos && pr.produtos[pid] && pr.produtos[pid][mod];
    var v = (p && p > 0) ? p : pr[mod];
    return Math.round(v * 100);
  }
  function subtotal(pid, mod, qty) { return Math.round(precoCento(pid, mod) * qty / 100); }
  function cartTotal() {
    return state.cart.reduce(function (s, i) { return s + subtotal(i.pid, i.mod, i.qty); }, 0);
  }
  function cartUnits() { return state.cart.reduce(function (s, i) { return s + i.qty; }, 0); }

  /* ---------- carrinho (localStorage) ---------- */
  function loadCart() {
    var c = lsGet(LS_CART);
    state.cart = (Array.isArray(c) ? c : []).filter(function (i) {
      return i && prod(i.pid) && MODS[i.mod] && i.qty >= MIN && i.qty <= MAX && i.qty % STEP === 0;
    });
    var m = lsGet(LS_MOD);
    state.modality = MODS[m] ? m : null;
  }
  function saveCart() {
    lsSet(LS_CART, state.cart.map(function (i) { return { pid: i.pid, mod: i.mod, qty: i.qty }; }));
  }
  function addToCart(pid, mod, qty) {
    var ex = state.cart.filter(function (i) { return i.pid === pid && i.mod === mod; })[0];
    if (ex) ex.qty = Math.min(MAX, ex.qty + qty);
    else state.cart.push({ pid: pid, mod: mod, qty: qty });
    saveCart(); renderCart();
    var b = $('#cartCount'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  }
  function setQty(idx, qty) {
    if (qty < MIN) return;
    state.cart[idx].qty = Math.min(MAX, qty);
    saveCart(); renderCart();
  }
  function removeItem(idx) { state.cart.splice(idx, 1); saveCart(); renderCart(); }

  /* ---------- modalidade ---------- */
  function setModality(mod, silent) {
    state.modality = mod;
    lsSet(LS_MOD, mod);
    CFG.PRODUTOS.forEach(function (p) { state.cards[p.id].mod = mod; updateCard(p.id); });
    $$('#modToggle .mod-pill').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.mod === mod)); });
    $$('[data-mod-card]').forEach(function (c) { c.classList.toggle('selected', c.dataset.modCard === mod); });
    if (!silent) toast('Modalidade: ' + MODS[mod].label);
  }

  /* ---------- cardápio ---------- */
  function renderProducts() {
    var grid = $('#productGrid');
    grid.innerHTML = CFG.PRODUTOS.map(function (p) {
      state.cards[p.id] = { mod: state.modality, qty: 0 };
      return '<article class="product reveal" data-pid="' + esc(p.id) + '">' +
        '<img src="' + esc(p.imagem) + '" alt="' + esc(p.nome) + '" loading="lazy" width="518" height="296">' +
        '<div class="product-body">' +
        '<h3>' + esc(p.nome) + '</h3>' +
        '<p class="product-desc">' + esc(p.descricao) + '</p>' +
        '<div class="p-mods" role="radiogroup" aria-label="Modalidade de ' + esc(p.nome) + '">' +
        '<button type="button" class="p-mod" role="radio" data-mod="congelado"><svg width="16" height="16"><use href="#i-snow"/></svg> Congelado</button>' +
        '<button type="button" class="p-mod" role="radio" data-mod="airfryer"><svg width="16" height="16"><use href="#i-fryer"/></svg> Air Fryer</button>' +
        '</div>' +
        '<div class="p-price"><span data-role="hint">Escolha a modalidade</span><strong data-role="price"></strong></div>' +
        '<div class="qty"><button type="button" data-act="minus" aria-label="Diminuir quantidade"><svg width="20" height="20"><use href="#i-minus"/></svg></button>' +
        '<div class="qty-val"><input class="qty-input" data-role="qty" type="text" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="Quantidade de ' + esc(p.nome) + '"><small data-role="cento"></small></div>' +
        '<button type="button" data-act="plus" aria-label="Aumentar quantidade"><svg width="20" height="20"><use href="#i-plus"/></svg></button></div>' +
        '<div class="p-sub"><span>Subtotal</span><span data-role="sub">—</span></div>' +
        '<button type="button" class="btn btn-primary btn-block" data-act="add"><svg width="20" height="20"><use href="#i-cart"/></svg> Adicionar ao pedido</button>' +
        '</div></article>';
    }).join('');
    CFG.PRODUTOS.forEach(function (p) { updateCard(p.id); });
    observeReveal();
  }
  function updateCard(pid) {
    var el = $('[data-pid="' + pid + '"]'), c = state.cards[pid];
    if (!el) return;
    $$('.p-mod', el).forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.mod === c.mod)); });
    var cents = c.mod ? precoCento(pid, c.mod) : null;
    $('[data-role="price"]', el).textContent = c.mod ? brl(cents) + '/cento' : '';
    $('[data-role="hint"]', el).textContent = c.mod ? MODS[c.mod].label : 'Escolha a modalidade';
    $('[data-role="qty"]', el).value = c.qty;
    $('[data-role="cento"]', el).textContent = 'salgados';
    $('[data-role="sub"]', el).textContent = c.mod && c.qty ? brl(subtotal(pid, c.mod, c.qty)) : '—';
    $('[data-act="minus"]', el).disabled = c.qty <= 0;
    $('[data-act="plus"]', el).disabled = c.qty >= MAX;
  }
  function refreshPrices() {
    $('#priceCongelado').textContent = brl(Math.round(state.config.precos.congelado * 100));
    $('#priceAirfryer').textContent = brl(Math.round(state.config.precos.airfryer * 100));
    CFG.PRODUTOS.forEach(function (p) { updateCard(p.id); });
    renderCart();
  }

  /* ---------- carrinho (UI) ---------- */
  function faltam() { return Math.max(0, MIN_PEDIDO - cartUnits()); }
  function avisoMinimo() {
    var f = faltam();
    return 'Faltam ' + f + (f === 1 ? ' salgado' : ' salgados') + ' para o pedido mínimo de ' + MIN_PEDIDO + '.';
  }
  function bairroAtual() {
    var nome = $('#fBairro').value;
    return state.config.bairros.filter(function (b) { return b.nome === nome; })[0];
  }
  function feeCents() { var b = bairroAtual(); return b ? Math.round(b.taxa * 100) : 0; }
  function buildBairros() {
    var sel = $('#fBairro'), cur = sel.value;
    var lista = state.config.bairros.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    sel.innerHTML = '<option value="">Selecione…</option>' + lista.map(function (b) {
      return '<option value="' + esc(b.nome) + '">' + esc(b.nome) + ' – ' + (b.taxa > 0 ? brl(Math.round(b.taxa * 100)) : 'grátis') + '</option>';
    }).join('');
    sel.value = cur;
  }

  function renderCart() {
    var n = state.cart.length, total = cartTotal();
    var cnt = $('#cartCount');
    cnt.hidden = n === 0; cnt.textContent = n;
    var bar = $('#cartBar');
    bar.hidden = n === 0 || $('#cartDrawer').classList.contains('open') || $('#checkoutModal').classList.contains('open');
    $('#cartBarTotal').textContent = brl(total);
    $('#cartBarText').textContent = 'Ver pedido (' + cartUnits() + ' salgados)';

    var body = $('#cartBody'), foot = $('#cartFoot');
    if (!n) {
      body.innerHTML = '<div class="empty"><p><strong>Seu pedido está vazio.</strong></p><p>Escolha seus salgadinhos favoritos no cardápio.</p>' +
        '<button type="button" class="btn btn-primary" data-act="continue">Ver cardápio</button></div>';
      foot.hidden = true;
      return;
    }
    foot.hidden = false;
    body.innerHTML = state.cart.map(function (i, idx) {
      var p = prod(i.pid), pc = precoCento(i.pid, i.mod);
      return '<div class="c-item" data-idx="' + idx + '">' +
        '<div><h3>' + esc(p.nome) + '</h3><span class="c-tag">' + esc(MODS[i.mod].label) + '</span></div>' +
        '<div class="c-sub">' + brl(subtotal(i.pid, i.mod, i.qty)) + '</div>' +
        '<div class="c-unit">' + i.qty + ' un × ' + brl(pc / 100) + ' (' + brl(pc) + ' o cento)</div>' +
        '<div class="c-ctrl"><div class="qty">' +
        '<button type="button" data-act="c-minus" aria-label="Diminuir"' + (i.qty <= MIN ? ' disabled' : '') + '><svg width="18" height="18"><use href="#i-minus"/></svg></button>' +
        '<div class="qty-val">' + i.qty + ' un</div>' +
        '<button type="button" data-act="c-plus" aria-label="Aumentar"' + (i.qty >= MAX ? ' disabled' : '') + '><svg width="18" height="18"><use href="#i-plus"/></svg></button></div>' +
        '<button type="button" class="c-remove" data-act="c-remove"><svg width="18" height="18"><use href="#i-trash"/></svg> Remover</button></div></div>';
    }).join('');
    $('#cartTotal').textContent = brl(total);
    var falta = faltam();
    $('#checkoutBtn').disabled = falta > 0;
    $('#cartFee').textContent = falta > 0 ? avisoMinimo() : 'Total: ' + cartUnits() + ' salgados. A taxa de entrega depende do seu bairro.';
    $('#cartFee').classList.toggle('min-warn', falta > 0);
  }

  /* ---------- drawer / modal ---------- */
  function lock(on) { document.body.classList.toggle('lock', on); }
  function openDrawer() {
    state.lastFocus = document.activeElement;
    $('#overlay').hidden = false;
    var d = $('#cartDrawer'); d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
    lock(true); renderCart();
    setTimeout(function () { var b = $('[data-close]', d); if (b) b.focus(); }, 50);
  }
  function closeDrawer() {
    var d = $('#cartDrawer'); d.classList.remove('open'); d.setAttribute('aria-hidden', 'true');
    if (!$('#checkoutModal').classList.contains('open')) { $('#overlay').hidden = true; lock(false); }
    renderCart();
  }
  function openModal() {
    $('#overlay').hidden = true;
    var m = $('#checkoutModal'); m.classList.add('open'); m.setAttribute('aria-hidden', 'false'); lock(true); renderCart();
  }
  function closeModal() {
    var m = $('#checkoutModal'); m.classList.remove('open'); m.setAttribute('aria-hidden', 'true');
    if (!$('#cartDrawer').classList.contains('open')) lock(false);
    renderCart();
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
  }

  /* ---------- checkout ---------- */
  function showStep(name) {
    $('#checkoutForm').hidden = name !== 'form';
    $('#stepSummary').hidden = name !== 'summary';
    $('#stepDone').hidden = name !== 'done';
    $('#checkoutModal .modal-box').scrollTop = 0;
  }
  function buildTimes() {
    var c = state.config, sel = $('#fHora'), cur = sel.value;
    var a = (c.horarioInicio || '08:00').split(':'), b = (c.horarioFim || '18:00').split(':');
    var start = (+a[0]) * 60 + (+a[1] || 0), end = (+b[0]) * 60 + (+b[1] || 0), html = '<option value="">Selecione…</option>';
    for (var t = start; t <= end; t += 30) {
      var h = pad(Math.floor(t / 60)) + ':' + pad(t % 60);
      html += '<option value="' + h + '">' + h + '</option>';
    }
    sel.innerHTML = html; sel.value = cur;
  }
  function minDate() {
    var d = new Date(); d.setDate(d.getDate() + (state.config.antecedenciaDias || 0));
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function tipoAtual() { return $('input[name="tipo"]:checked').value; }
  function syncTipo() {
    var ent = tipoAtual() === 'Entrega';
    $('#addrField').hidden = !ent;
    $('#bairroField').hidden = !ent;
    var b = bairroAtual(), fee = feeCents();
    $('#feeHint').textContent = !ent ? 'Retire seu pedido com a Dona Bela.'
      : !b ? 'Escolha o bairro para ver a taxa de entrega.'
      : (fee > 0 ? 'Taxa de entrega: ' + brl(fee) + '.' : 'Entrega sem taxa.');
  }
  function openCheckout() {
    if (!state.cart.length) { toast('Seu pedido está vazio.'); return; }
    if (faltam()) { toast(avisoMinimo()); return; }
    if (!state.config.aceitando) { toast(state.config.mensagens.lojaFechada); return; }
    state.lastFocus = $('#checkoutBtn');
    closeDrawer();
    buildTimes();
    var d = $('#fData'); d.min = minDate();
    if (!d.value || d.value < d.min) d.value = '';
    var cli = lsGet(LS_CLI);
    if (cli) { if (!$('#fNome').value) $('#fNome').value = cli.nome || ''; if (!$('#fTel').value) $('#fTel').value = cli.telefone || ''; }
    var al = $('#apiAlert');
    al.hidden = !!CFG.API_URL;
    if (!CFG.API_URL) al.textContent = 'A loja ainda não foi conectada à planilha (API_URL vazia em js/config.js). Não é possível enviar pedidos até configurar.';
    syncTipo(); showStep('form'); openModal();
    setTimeout(function () { $('#fNome').focus(); }, 60);
  }

  function maskPhone(v) {
    var d = v.replace(/\D/g, '').slice(0, 11), o = '';
    if (d.length > 0) o = '(' + d.slice(0, 2);
    if (d.length >= 2) o += ') ';
    if (d.length > 2) o += d.length > 10 ? d.slice(2, 7) + '-' + d.slice(7) : d.slice(2, 6) + (d.length > 6 ? '-' + d.slice(6) : '');
    return o;
  }

  function readForm() {
    var f = $('#checkoutForm');
    return {
      nome: f.nome.value.trim().replace(/\s+/g, ' '),
      telefone: f.telefone.value.trim(),
      tipo: tipoAtual(),
      bairro: tipoAtual() === 'Entrega' ? f.bairro.value : '',
      endereco: f.endereco.value.trim(),
      data: f.data.value,
      horario: f.horario.value,
      obs: f.obs.value.trim(),
      website: f.website.value
    };
  }
  function validate(c) {
    var e = {};
    if (c.nome.length < 3 || c.nome.split(' ').length < 2) e.nome = 'Informe seu nome completo.';
    var dig = c.telefone.replace(/\D/g, '');
    if (dig.length < 10 || dig.length > 11) e.telefone = 'Informe um telefone com DDD.';
    if (c.tipo === 'Entrega' && !bairroAtual()) e.bairro = 'Escolha o bairro da entrega.';
    if (c.tipo === 'Entrega' && c.endereco.length < 8) e.endereco = 'Informe o endereço completo para entrega.';
    if (!c.data) e.data = 'Escolha a data desejada.';
    else if (c.data < minDate()) e.data = 'Escolha uma data a partir de ' + fmtDate(minDate()) + '.';
    if (!c.horario) e.horario = 'Escolha o horário.';
    return e;
  }
  function showErrors(errs) {
    $$('#checkoutForm [data-err]').forEach(function (s) {
      var k = s.dataset.err; s.textContent = errs[k] || '';
      var fld = s.closest('.field'); if (fld) fld.classList.toggle('invalid', !!errs[k]);
    });
  }

  function summaryHtml(c) {
    var items = state.cart.map(function (i) {
      return '<div class="sum-line"><span>' + esc(prod(i.pid).nome) + '<small>' + esc(MODS[i.mod].label) + ' · ' + i.qty + ' un × ' + brl(precoCento(i.pid, i.mod) / 100) + '</small></span><b>' + brl(subtotal(i.pid, i.mod, i.qty)) + '</b></div>';
    }).join('');
    var sub = cartTotal(), fee = c.tipo === 'Entrega' ? feeCents() : 0;
    var feeLine = fee > 0 ? '<div class="sum-line"><span>Taxa de entrega (' + esc(c.bairro) + ')</span><b>' + brl(fee) + '</b></div>' : '';
    return '<div class="sum-box">' + items + feeLine +
      '<div class="sum-line sum-total"><span>Total</span><b>' + brl(sub + fee) + '</b></div></div>' +
      '<dl class="sum-data sum-box">' +
      '<dt>Cliente</dt><dd>' + esc(c.nome) + ' · ' + esc(c.telefone) + '</dd>' +
      '<dt>Atendimento</dt><dd>' + esc(c.tipo) + '</dd>' +
      (c.tipo === 'Entrega' ? '<dt>Bairro</dt><dd>' + esc(c.bairro) + '</dd>' : '') +
      (c.tipo === 'Entrega' ? '<dt>Endereço</dt><dd>' + esc(c.endereco) + '</dd>' : '') +
      '<dt>Data e horário</dt><dd>' + fmtDate(c.data) + ' às ' + esc(c.horario) + '</dd>' +
      (c.obs ? '<dt>Observações</dt><dd>' + esc(c.obs) + '</dd>' : '') + '</dl>';
  }

  function toSummary(ev) {
    ev.preventDefault();
    if (faltam()) { toast(avisoMinimo()); return; }
    var c = readForm(), errs = validate(c);
    showErrors(errs);
    if (Object.keys(errs).length) {
      var first = $('#checkoutForm .invalid input, #checkoutForm .invalid select, #checkoutForm .invalid textarea');
      if (first) first.focus();
      return;
    }
    state.cliente = c;
    lsSet(LS_CLI, { nome: c.nome, telefone: c.telefone });
    if (!state.requestId) state.requestId = uid();
    $('#summaryBox').innerHTML = summaryHtml(c);
    $('#submitAlert').hidden = true;
    showStep('summary');
  }

  /* ---------- envio ao Google Sheets + WhatsApp ---------- */
  function post(payload) {
    var ctrl = new AbortController(), to = setTimeout(function () { ctrl.abort(); }, 30000);
    return fetch(CFG.API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload), signal: ctrl.signal
    }).then(function (r) { clearTimeout(to); return r.json(); })
      .catch(function (e) { clearTimeout(to); throw e; });
  }

  function buildWhatsApp(p) {
    // O servidor devolve valores em reais (precoCento, subtotal, taxa, total)
    var linhas = p.itens.map(function (i) {
      return '• ' + i.produto + ' (' + i.modalidade + ') – ' + i.quantidade + ' un × ' +
        brl(Math.round(i.precoCento * 100)) + '/cento = ' + brl(Math.round(i.subtotal * 100));
    });
    var msg = [
      'Olá, Dona Bela! Gostaria de fazer uma encomenda.', '',
      '*PEDIDO:* #' + p.id, '',
      '*CLIENTE:* ' + p.nome, '',
      '*PRODUTOS:*', linhas.join('\n'), '',
      '*MODALIDADE:* ' + p.modalidade, '',
      '*ENTREGA:* ' + p.tipo, '',
      '*BAIRRO:* ' + (p.tipo === 'Entrega' ? p.bairro : 'Não se aplica'), '',
      '*ENDEREÇO:* ' + (p.tipo === 'Entrega' ? p.endereco : 'Não se aplica (retirada)'), '',
      '*DATA DESEJADA:* ' + fmtDate(p.data), '',
      '*HORÁRIO:* ' + p.horario, '',
      '*OBSERVAÇÕES:* ' + (p.obs || 'Nenhuma')
    ];
    if (p.taxa > 0) msg.push('', '*TAXA DE ENTREGA:* ' + brl(Math.round(p.taxa * 100)));
    msg.push('', '*TOTAL:* ' + brl(Math.round(p.total * 100)), '', 'Aguardo a confirmação. Obrigado!');
    var num = String(state.config.whatsapp || CFG.PADRAO.whatsapp).replace(/\D/g, '');
    if (num.length <= 11) num = '55' + num;
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(msg.join('\n'));
  }

  function confirmar() {
    if (state.submitting) return;
    var alertEl = $('#submitAlert');
    alertEl.hidden = true;
    if (!CFG.API_URL) { alertEl.textContent = 'A loja ainda não está conectada à planilha. Configure a API_URL em js/config.js.'; alertEl.hidden = false; return; }
    var c = state.cliente, btn = $('#confirmBtn');
    state.submitting = true; btn.disabled = true;
    var original = btn.innerHTML; btn.textContent = 'Registrando pedido…';
    post({
      action: 'criarPedido', requestId: state.requestId, website: c.website,
      cliente: { nome: c.nome, telefone: c.telefone, tipo: c.tipo, bairro: c.bairro, endereco: c.endereco, data: c.data, horario: c.horario, obs: c.obs },
      itens: state.cart.map(function (i) { return { produto: i.pid, modalidade: i.mod, quantidade: i.qty }; })
    }).then(function (res) {
      if (!res || !res.ok) throw new Error((res && res.error) || 'Não foi possível registrar o pedido.');
      var p = res.pedido, url = buildWhatsApp(p);
      state.cart = []; saveCart(); state.requestId = null; renderCart();
      $('#doneId').textContent = '#' + p.id;
      $('#doneMsg').textContent = state.config.mensagens.sucesso;
      $('#doneWa').href = url;
      showStep('done');
      setTimeout(function () { window.location.href = url; }, 1200);
    }).catch(function (err) {
      alertEl.textContent = (err.name === 'AbortError' ? 'A conexão demorou demais. ' : '') +
        (err.message && err.name !== 'TypeError' && err.name !== 'AbortError' ? err.message : 'Não foi possível registrar o pedido agora. Verifique sua internet e tente novamente — seu pedido não será duplicado.');
      alertEl.hidden = false;
    }).then(function () {
      state.submitting = false; btn.disabled = false; btn.innerHTML = original;
    });
  }

  /* ---------- configuração vinda da planilha ---------- */
  function applyConfig(c) {
    var cur = state.config;
    state.config = {
      whatsapp: c.whatsapp || cur.whatsapp,
      aceitando: c.aceitando !== false,
      precos: { congelado: c.precos.congelado, airfryer: c.precos.airfryer, produtos: c.precos.produtos || {} },
      bairros: Array.isArray(c.bairros) ? c.bairros : cur.bairros,
      horarioTexto: c.horarioTexto || cur.horarioTexto,
      horarioInicio: c.horarioInicio || cur.horarioInicio,
      horarioFim: c.horarioFim || cur.horarioFim,
      antecedenciaDias: c.antecedenciaDias == null ? cur.antecedenciaDias : +c.antecedenciaDias,
      mensagens: {
        boasVindas: (c.mensagens && c.mensagens.boasVindas) || cur.mensagens.boasVindas,
        sucesso: (c.mensagens && c.mensagens.sucesso) || cur.mensagens.sucesso,
        lojaFechada: (c.mensagens && c.mensagens.lojaFechada) || cur.mensagens.lojaFechada
      }
    };
  }
  function applyStaticTexts() {
    var c = state.config;
    $('#msgBoasVindas').textContent = c.mensagens.boasVindas;
    $('#heroHorario').textContent = c.horarioTexto ? 'Atendimento: ' + c.horarioTexto : '';
    $('#footerHorario').textContent = c.horarioTexto ? 'Atendimento: ' + c.horarioTexto : '';
    var num = String(c.whatsapp).replace(/\D/g, '');
    $('#footerWa').href = 'https://wa.me/' + (num.length <= 11 ? '55' + num : num);
    var cb = $('#closedBanner');
    cb.hidden = c.aceitando; cb.textContent = c.mensagens.lojaFechada;
    refreshPrices();
    buildBairros(); syncTipo();
  }
  function loadRemoteConfig() {
    if (!CFG.API_URL) return;
    fetch(CFG.API_URL + (CFG.API_URL.indexOf('?') > -1 ? '&' : '?') + 'action=config')
      .then(function (r) { return r.json(); })
      .then(function (res) { if (res && res.ok) { applyConfig(res.config); applyStaticTexts(); } })
      .catch(function () { /* mantém valores padrão */ });
  }

  /* ---------- animações de entrada ---------- */
  var io;
  function observeReveal() {
    if (!('IntersectionObserver' in window)) { $$('.reveal').forEach(function (e) { e.classList.add('in'); }); return; }
    io = io || new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: .12 });
    $$('.reveal:not(.in)').forEach(function (e) { io.observe(e); });
  }

  /* ---------- eventos ---------- */
  function bind() {
    $('#menuBtn').addEventListener('click', function () {
      var nav = $('#nav'), open = nav.classList.toggle('open');
      this.setAttribute('aria-expanded', String(open));
    });
    $$('#nav a').forEach(function (a) { a.addEventListener('click', function () { $('#nav').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); }); });

    $('#modToggle').addEventListener('click', function (e) {
      var b = e.target.closest('.mod-pill'); if (b) setModality(b.dataset.mod);
    });
    $$('[data-choose-mod]').forEach(function (b) {
      b.addEventListener('click', function () {
        setModality(b.dataset.chooseMod, true);
        document.getElementById('cardapio').scrollIntoView({ behavior: 'smooth' });
        toast('Modalidade: ' + MODS[b.dataset.chooseMod].label + ' – agora escolha os sabores');
      });
    });

    $('#productGrid').addEventListener('click', function (e) {
      var card = e.target.closest('.product'); if (!card) return;
      var pid = card.dataset.pid, c = state.cards[pid];
      var pm = e.target.closest('.p-mod');
      if (pm) { c.mod = pm.dataset.mod; updateCard(pid); return; }
      var act = e.target.closest('[data-act]'); if (!act) return;
      if (act.dataset.act === 'minus') { c.qty = Math.max(0, c.qty - STEP); updateCard(pid); }
      else if (act.dataset.act === 'plus') { c.qty = Math.min(MAX, c.qty + STEP); updateCard(pid); }
      else if (act.dataset.act === 'add') {
        if (!c.mod) {
          var g = $('.p-mods', card); g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake');
          toast('Escolha primeiro a modalidade: Congelado ou Air Fryer'); return;
        }
        if (!c.qty) { toast('Informe quantos salgados você quer.'); $('.qty-input', card).focus(); return; }
        addToCart(pid, c.mod, c.qty);
        toast(c.qty + ' un de ' + prod(pid).nome + ' adicionadas ao pedido');
        c.qty = 0; updateCard(pid);
      }
    });

    /* quantidade digitada: só números; ao sair do campo ajusta para múltiplo de 5 */
    var grid = $('#productGrid');
    grid.addEventListener('focusin', function (e) { if (e.target.classList.contains('qty-input')) e.target.select(); });
    grid.addEventListener('input', function (e) {
      if (!e.target.classList.contains('qty-input')) return;
      var pid = e.target.closest('.product').dataset.pid, c = state.cards[pid];
      e.target.value = e.target.value.replace(/\D/g, '');
      var q = +e.target.value;
      $('[data-pid="' + pid + '"] [data-role="sub"]').textContent = c.mod && q ? brl(subtotal(pid, c.mod, q)) : '—';
      c.qty = Math.min(MAX, Math.ceil(q / STEP) * STEP);
      $('[data-pid="' + pid + '"] [data-act="minus"]').disabled = c.qty <= 0;
    });
    grid.addEventListener('change', function (e) {
      if (!e.target.classList.contains('qty-input')) return;
      var pid = e.target.closest('.product').dataset.pid, c = state.cards[pid], digitado = +e.target.value;
      updateCard(pid);
      if (digitado !== c.qty) toast('Quantidade ajustada para ' + c.qty + ' (de 5 em 5).');
    });

    $('#cartBtn').addEventListener('click', openDrawer);
    $('#cartBar').addEventListener('click', openDrawer);
    $('#footerOrder').addEventListener('click', function () { document.getElementById('modalidades').scrollIntoView({ behavior: 'smooth' }); });
    $('#overlay').addEventListener('click', closeDrawer);
    $('#continueBtn').addEventListener('click', function () { closeDrawer(); document.getElementById('cardapio').scrollIntoView({ behavior: 'smooth' }); });
    $('#checkoutBtn').addEventListener('click', openCheckout);

    $('#cartBody').addEventListener('click', function (e) {
      var a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'continue') { closeDrawer(); document.getElementById('cardapio').scrollIntoView({ behavior: 'smooth' }); return; }
      var it = e.target.closest('.c-item'); if (!it) return;
      var idx = +it.dataset.idx, item = state.cart[idx];
      if (a.dataset.act === 'c-plus') setQty(idx, item.qty + STEP);
      else if (a.dataset.act === 'c-minus') setQty(idx, item.qty - STEP);
      else if (a.dataset.act === 'c-remove') { removeItem(idx); toast('Item removido'); }
    });

    $$('#cartDrawer [data-close]').forEach(function (b) { b.addEventListener('click', closeDrawer); });
    $$('#checkoutModal [data-close]').forEach(function (b) { b.addEventListener('click', closeModal); });
    $('#checkoutModal').addEventListener('mousedown', function (e) { if (e.target === this && !state.submitting) closeModal(); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if ($('#checkoutModal').classList.contains('open') && !state.submitting) closeModal();
      else if ($('#cartDrawer').classList.contains('open')) closeDrawer();
    });

    $$('input[name="tipo"]').forEach(function (r) { r.addEventListener('change', syncTipo); });
    $('#fBairro').addEventListener('change', syncTipo);
    $('#fTel').addEventListener('input', function () { this.value = maskPhone(this.value); });
    $('#checkoutForm').addEventListener('submit', toSummary);
    $('#backBtn').addEventListener('click', function () { if (!state.submitting) showStep('form'); });
    $('#confirmBtn').addEventListener('click', confirmar);
  }

  /* ---------- instalar como app (PWA) ---------- */
  function setupInstall() {
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () { });
    var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (standalone) return;
    var deferred = null, btn = $('#installBtn');
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; btn.hidden = false; });
    btn.addEventListener('click', function () {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.then(function () { deferred = null; btn.hidden = true; });
    });
    window.addEventListener('appinstalled', function () { btn.hidden = true; toast('App instalado! 🎉'); });
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) $('#iosHint').hidden = false;
  }

  /* ---------- init ---------- */
  function init() {
    $('#year').textContent = new Date().getFullYear();
    loadCart();
    renderProducts();
    bind();
    if (state.modality) setModality(state.modality, true);
    applyStaticTexts();
    renderCart();
    observeReveal();
    loadRemoteConfig();
    setupInstall();
    window.addEventListener('storage', function (e) { if (e.key === LS_CART) { loadCart(); renderCart(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
