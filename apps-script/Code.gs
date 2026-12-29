/**
 * DONA BELA – DOCES & SALGADOS
 * Backend em Google Apps Script (Web App) usando Google Sheets como banco de dados.
 *
 * Como usar: veja o README.md. Resumo:
 *  1. Crie uma planilha, abra Extensões > Apps Script e cole este arquivo (e o appsscript.json).
 *  2. Execute a função  configurarPlanilha  uma vez (autorize o acesso).
 *  3. Em Configurações do projeto > Propriedades do script, confira/defina ADMIN_PASSWORD.
 *  4. Implantar > Nova implantação > App da Web (Executar como: Eu | Acesso: Qualquer pessoa).
 *
 * Segurança: nenhuma credencial vai para o frontend. A senha do painel fica só nas
 * "Propriedades do script"; o painel recebe um token temporário (6 h).
 */

/* ===================== CONSTANTES ===================== */
var ABA_PEDIDOS = 'PEDIDOS';
var ABA_ITENS = 'ITENS_PEDIDO';
var ABA_CONFIG = 'CONFIGURAÇÕES';
var ABA_BAIRROS = 'TAXAS_ENTREGA';
var CAB_BAIRROS = ['Bairro', 'Taxa de entrega (R$)'];

// Taxas iniciais (sede no Santa Cruz). Depois edite na aba TAXAS_ENTREGA ou no painel.
var BAIRROS_PADRAO = [
  ["Santa Cruz", 5],
  ["Santa Cruz II", 5],
  ["Açude", 8],
  ["Belo Horizonte", 8],
  ["Retiro", 8],
  ["Vale Verde", 8],
  ["Vila Brasília", 8],
  ["Aero Clube", 12],
  ["Aterrado", 12],
  ["Barreira Cravo", 12],
  ["Dom Bosco", 12],
  ["Niterói", 12],
  ["São Luiz", 12],
  ["Vila Mury", 12],
  ["Voldac", 12],
  ["Brasilândia", 16],
  ["Centro", 16],
  ["Colina", 16],
  ["Conforto", 16],
  ["Eucaliptal (São Carlos)", 16],
  ["Jardim Amália", 16],
  ["Laranjal", 16],
  ["Monte Castelo", 16],
  ["Morada da Colina", 16],
  ["Santo Agostinho", 16],
  ["Sessenta", 16],
  ["Vila Americana", 16],
  ["Vila Rica", 16],
  ["Vila Santa Cecília", 16],
  ["Caieira", 20],
  ["Cajueiro", 20],
  ["Jardim Belvedere", 20],
  ["Jardim Esperança", 20],
  ["Jardim Europa", 20],
  ["Jardim Ponte Alta", 20],
  ["Jardim Suíça", 20],
  ["Jardim Tiradentes", 20],
  ["Mangueira", 20],
  ["Roma", 20],
  ["Siderlândia", 20],
  ["Siderópolis", 20],
  ["São Cristóvão", 20],
  ["Vila Elmira", 20],
  ["Água Limpa", 20]
];

var CAB_PEDIDOS = ['ID do pedido', 'Data e hora do registro', 'Nome do cliente', 'Telefone', 'Tipo de atendimento',
  'Endereço', 'Data desejada', 'Horário desejado', 'Produtos', 'Modalidade', 'Quantidade total', 'Valor total',
  'Observações', 'Status do pedido', 'Taxa de entrega', 'Chave de envio', 'Atualizado em', 'Bairro'];
var CAB_ITENS = ['ID do pedido', 'Produto', 'Modalidade', 'Quantidade', 'Preço unitário', 'Subtotal'];
var CAB_CONFIG = ['Chave', 'Valor', 'Descrição'];

var STATUS = ['Recebido', 'Confirmado', 'Em preparação', 'Pronto', 'Entregue'];
var MODALIDADES = { congelado: 'Congelado', airfryer: 'Air Fryer' };

// IDs iguais aos de js/config.js
var PRODUTOS = {
  'coxinha': 'Coxinha de frango',
  'queijo-alho': 'Bolinha de queijo com alho',
  'queijo-presunto': 'Bolinha de queijo e presunto',
  'pizza': 'Bolinha de pizza',
  'salsicha': 'Enroladinho de salsicha',
  'kibe': 'Kibe',
  'travesseirinho': 'Travesseirinho de carne'
};

var PEDIDO_MIN = 50; // total mínimo somando todos os itens
var QTD_MIN = 5, QTD_PASSO = 5, QTD_MAX = 5000, MAX_ITENS = 30;
var TOKEN_TTL = 21600; // 6 horas (máximo do CacheService)

function configPadrao_() {
  var linhas = [
    ['whatsapp', '5524999844114', 'Número do WhatsApp da loja (com 55 + DDD, só números)'],
    ['aceitando_pedidos', 'SIM', 'SIM ou NÃO – desliga as encomendas no site'],
    ['preco_cento_congelado', '45', 'Valor do cento – salgadinhos congelados (R$)'],
    ['preco_cento_airfryer', '55', 'Valor do cento – preparados para Air Fryer (R$)'],
    ['horario_atendimento', 'Segunda a sábado, das 8h às 18h', 'Texto exibido no site'],
    ['horario_inicio', '08:00', 'Primeiro horário disponível para retirada/entrega (HH:MM)'],
    ['horario_fim', '18:00', 'Último horário disponível (HH:MM)'],
    ['antecedencia_dias', '1', 'Antecedência mínima da encomenda (dias)'],
    ['msg_boas_vindas', 'Qualidade que faz bons momentos.', 'Frase de destaque na capa'],
    ['msg_sucesso', 'Pedido registrado! Agora é só enviar a mensagem no WhatsApp para a Dona Bela confirmar.', 'Mensagem após registrar o pedido'],
    ['msg_loja_fechada', 'No momento não estamos aceitando encomendas. Volte em breve!', 'Aviso quando aceitando_pedidos = NÃO']
  ];
  Object.keys(PRODUTOS).forEach(function (id) {
    Object.keys(MODALIDADES).forEach(function (m) {
      linhas.push(['preco.' + id + '.' + m, '', 'Preço do cento de "' + PRODUTOS[id] + '" (' + MODALIDADES[m] + '). Vazio = usa o preço padrão']);
    });
  });
  return linhas;
}

/* ===================== INSTALAÇÃO ===================== */

/** Execute UMA vez no editor: cria abas, cabeçalhos, configurações padrão e senha inicial. */
function configurarPlanilha() {
  garantirAbas_();
  var props = PropertiesService.getScriptProperties();
  var senha = props.getProperty('ADMIN_PASSWORD');
  if (!senha) {
    senha = gerarSenha_();
    props.setProperty('ADMIN_PASSWORD', senha);
    Logger.log('SENHA INICIAL DO PAINEL ADMIN: ' + senha + '  (troque em Configurações do projeto > Propriedades do script > ADMIN_PASSWORD)');
  } else {
    Logger.log('ADMIN_PASSWORD já definida. Nada alterado.');
  }
  Logger.log('Planilha pronta: ' + planilha_().getUrl());
}

function gerarSenha_() {
  var chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
  for (var i = 0; i < 12; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
}

function planilha_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Script sem planilha. Crie o script dentro da planilha (Extensões > Apps Script) ou defina SPREADSHEET_ID.');
  return ss;
}

function garantirAba_(ss, nome, cab) {
  var sh = ss.getSheetByName(nome);
  if (!sh) sh = ss.insertSheet(nome);
  var atual = sh.getRange(1, 1, 1, cab.length).getValues()[0];
  var ok = cab.every(function (c, i) { return atual[i] === c; });
  if (!ok) {
    sh.getRange(1, 1, 1, cab.length).setValues([cab]);
  }
  sh.getRange(1, 1, 1, cab.length).setFontWeight('bold').setBackground('#790B19').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  return sh;
}

function garantirAbas_() {
  var ss = planilha_();
  var p = garantirAba_(ss, ABA_PEDIDOS, CAB_PEDIDOS);
  var i = garantirAba_(ss, ABA_ITENS, CAB_ITENS);
  var c = garantirAba_(ss, ABA_CONFIG, CAB_CONFIG);
  // Aba de taxas: só é preenchida quando é criada, para não desfazer suas edições
  if (!ss.getSheetByName(ABA_BAIRROS)) {
    var b = garantirAba_(ss, ABA_BAIRROS, CAB_BAIRROS);
    b.getRange(2, 1, BAIRROS_PADRAO.length, 2).setValues(BAIRROS_PADRAO);
    b.setColumnWidth(1, 240); b.setColumnWidth(2, 180);
  }
  // Colunas de texto (evita que o Sheets converta datas, horários e telefones)
  [1, 2, 4, 7, 8, 16, 17].forEach(function (col) { p.getRange(2, col, p.getMaxRows() - 1, 1).setNumberFormat('@'); });
  p.getRange(2, 11, p.getMaxRows() - 1, 1).setNumberFormat('0');
  [12, 15].forEach(function (col) { p.getRange(2, col, p.getMaxRows() - 1, 1).setNumberFormat('"R$" #,##0.00'); });
  i.getRange(2, 1, i.getMaxRows() - 1, 1).setNumberFormat('@');
  i.getRange(2, 5, i.getMaxRows() - 1, 2).setNumberFormat('"R$" #,##0.00');
  c.getRange(2, 2, c.getMaxRows() - 1, 1).setNumberFormat('@');
  // Configurações padrão (só adiciona chaves que ainda não existem)
  var existentes = {};
  var ult = c.getLastRow();
  if (ult > 1) c.getRange(2, 1, ult - 1, 1).getValues().forEach(function (r) { existentes[r[0]] = true; });
  var novas = configPadrao_().filter(function (l) { return !existentes[l[0]]; });
  if (novas.length) c.getRange(c.getLastRow() + 1, 1, novas.length, 3).setValues(novas);
  c.setColumnWidth(1, 230); c.setColumnWidth(2, 260); c.setColumnWidth(3, 480);
  p.setColumnWidth(3, 180); p.setColumnWidth(6, 240); p.setColumnWidth(9, 320);
  // Validação do status
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUS, true).setAllowInvalid(false).build();
  p.getRange(2, 14, p.getMaxRows() - 1, 1).setDataValidation(rule);
  return ss;
}

/* ===================== HELPERS ===================== */

function tz_() { return planilha_().getSpreadsheetTimeZone() || 'America/Sao_Paulo'; }
function fmt_(d, f) { return Utilities.formatDate(d, tz_(), f); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function txt_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().substring(0, max || 200); }
/** Evita injeção de fórmulas (=, +, -, @) em textos vindos do site. */
function seguro_(s) { s = String(s); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; }
function num_(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isNaN(n) ? null : n; }
function arred_(n) { return Math.round(n * 100) / 100; }
function hora_(v) {
  if (v instanceof Date) return fmt_(v, 'HH:mm');
  var m = String(v == null ? '' : v).match(/^(\d{1,2}):(\d{2})/);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}
function aceita_(v) { return ['NAO', 'NÃO', 'N', 'FALSE', '0'].indexOf(String(v).trim().toUpperCase()) === -1; }

/* ===================== CONFIGURAÇÕES ===================== */

function lerConfig_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('cfg');
  if (hit) return JSON.parse(hit);
  var sh = garantirAbas_().getSheetByName(ABA_CONFIG), cfg = {};
  var ult = sh.getLastRow();
  if (ult > 1) sh.getRange(2, 1, ult - 1, 2).getValues().forEach(function (r) { if (r[0]) cfg[String(r[0])] = r[1] instanceof Date ? hora_(r[1]) : String(r[1]); });
  try { cache.put('cfg', JSON.stringify(cfg), 60); } catch (e) { /* ignore */ }
  return cfg;
}

function precoCento_(cfg, pid, mod) {
  var esp = num_(cfg['preco.' + pid + '.' + mod]);
  if (esp !== null && esp > 0) return esp;
  var pad = num_(cfg['preco_cento_' + mod]);
  if (pad === null || pad <= 0) throw new Error('Preço não configurado na planilha.');
  return pad;
}

function configPublica_() {
  var c = lerConfig_(), precos = { congelado: precoCento_(c, '', 'congelado'), airfryer: precoCento_(c, '', 'airfryer'), produtos: {} };
  Object.keys(PRODUTOS).forEach(function (id) {
    precos.produtos[id] = { congelado: precoCento_(c, id, 'congelado'), airfryer: precoCento_(c, id, 'airfryer') };
  });
  var zap = String(c.whatsapp || '').replace(/\D/g, '');
  return {
    whatsapp: zap, aceitando: aceita_(c.aceitando_pedidos || 'SIM'), precos: precos,
    bairros: bairrosAtendidos_(), horarioTexto: c.horario_atendimento || '',
    horarioInicio: hora_(c.horario_inicio) || '08:00', horarioFim: hora_(c.horario_fim) || '18:00',
    antecedenciaDias: num_(c.antecedencia_dias) === null ? 1 : num_(c.antecedencia_dias),
    mensagens: { boasVindas: c.msg_boas_vindas || '', sucesso: c.msg_sucesso || '', lojaFechada: c.msg_loja_fechada || '' }
  };
}

/** Bairros da aba TAXAS_ENTREGA. Taxa vazia = bairro não atendido. */
function lerBairros_() {
  var sh = garantirAbas_().getSheetByName(ABA_BAIRROS), ult = sh.getLastRow(), lista = [];
  if (ult > 1) sh.getRange(2, 1, ult - 1, 2).getValues().forEach(function (r) {
    var nome = String(r[0]).trim(), taxa = num_(r[1]);
    if (nome) lista.push({ nome: nome, taxa: taxa });
  });
  return lista;
}
function bairrosAtendidos_() {
  return lerBairros_().filter(function (b) { return b.taxa !== null && b.taxa >= 0; });
}

/* ===================== PONTOS DE ENTRADA ===================== */

function doGet(e) {
  try {
    var a = e && e.parameter && e.parameter.action;
    if (a === 'config') return json_({ ok: true, config: configPublica_() });
    return json_({ ok: true, servico: 'Dona Bela API' });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'Erro ao carregar configurações.' });
  }
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > 60000) return json_({ ok: false, error: 'Requisição inválida.' });
    var body = JSON.parse(raw);
    switch (body.action) {
      case 'criarPedido': return json_(criarPedido_(body));
      case 'login': return json_(login_(body));
      case 'trocarSenha': exigirAdmin_(body); return json_(trocarSenha_(body));
      case 'logout': CacheService.getScriptCache().remove('tok_' + body.token); return json_({ ok: true });
      case 'listarPedidos': exigirAdmin_(body); return json_({ ok: true, pedidos: listarPedidos_() });
      case 'detalhePedido': exigirAdmin_(body); return json_(detalhePedido_(body.id));
      case 'atualizarStatus': exigirAdmin_(body); return json_(atualizarStatus_(body.id, body.status));
      case 'lerConfigAdmin': exigirAdmin_(body); return json_(lerConfigAdmin_());
      case 'salvarConfig': exigirAdmin_(body); return json_(salvarConfig_(body.config, body.bairros));
      default: return json_({ ok: false, error: 'Ação desconhecida.' });
    }
  } catch (err) {
    console.error(err && err.stack || err);
    var msg = err && err.userMessage ? err.message : 'Erro interno. Tente novamente em instantes.';
    return json_({ ok: false, error: msg, code: err && err.code });
  }
}

function erroUsuario_(msg, code) { var e = new Error(msg); e.userMessage = true; e.code = code || 'invalid'; return e; }

/* ===================== PEDIDOS (público) ===================== */

function criarPedido_(b) {
  if (b.website) throw erroUsuario_('Requisição recusada.'); // honeypot
  var rid = txt_(b.requestId, 64);
  if (!/^[A-Za-z0-9-]{8,64}$/.test(rid)) throw erroUsuario_('Identificador do envio inválido. Recarregue a página.');

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw erroUsuario_('Sistema ocupado. Tente novamente em alguns segundos.', 'busy');
  try {
    var ss = garantirAbas_(), shP = ss.getSheetByName(ABA_PEDIDOS), shI = ss.getSheetByName(ABA_ITENS);

    // Evita duplicidade: mesma chave de envio => devolve o pedido já registrado
    var ult = shP.getLastRow();
    if (ult > 1) {
      var chaves = shP.getRange(2, 16, ult - 1, 1).getValues();
      for (var k = 0; k < chaves.length; k++) {
        if (String(chaves[k][0]) === rid) {
          var id0 = shP.getRange(k + 2, 1).getValue();
          var d0 = detalhePedido_(String(id0));
          d0.duplicado = true; return { ok: true, duplicado: true, pedido: d0.pedido };
        }
      }
    }

    var cfg = lerConfig_();
    if (!aceita_(cfg.aceitando_pedidos || 'SIM')) throw erroUsuario_(cfg.msg_loja_fechada || 'Encomendas indisponíveis no momento.', 'closed');

    // ---- validação do cliente ----
    var c = b.cliente || {};
    var nome = txt_(c.nome, 100), tel = String(c.telefone || '').replace(/\D/g, '');
    var tipo = c.tipo === 'Entrega' ? 'Entrega' : (c.tipo === 'Retirada' ? 'Retirada' : '');
    var end = txt_(c.endereco, 250), obs = txt_(c.obs, 500);
    var data = txt_(c.data, 10), hor = hora_(c.horario);
    if (nome.length < 3 || nome.indexOf(' ') === -1) throw erroUsuario_('Informe o nome completo.');
    if (tel.length < 10 || tel.length > 11) throw erroUsuario_('Telefone inválido.');
    if (!tipo) throw erroUsuario_('Escolha retirada ou entrega.');
    if (tipo === 'Entrega' && end.length < 8) throw erroUsuario_('Informe o endereço completo.');
    var bairro = '', taxa = 0;
    if (tipo === 'Entrega') {
      var pedidoBairro = txt_(c.bairro, 80);
      var achado = bairrosAtendidos_().filter(function (x) { return x.nome === pedidoBairro; })[0];
      if (!achado) throw erroUsuario_('Escolha um bairro atendido pela entrega. Se necessário, recarregue a página.');
      bairro = achado.nome; taxa = arred_(achado.taxa);
    }
    if (tipo === 'Retirada') end = '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw erroUsuario_('Data inválida.');
    var dias = num_(cfg.antecedencia_dias); if (dias === null) dias = 1;
    var limite = new Date(); limite.setDate(limite.getDate() + dias);
    if (data < fmt_(limite, 'yyyy-MM-dd')) throw erroUsuario_('A data desejada precisa ser a partir de ' + fmt_(limite, 'dd/MM/yyyy') + '.');
    var ini = hora_(cfg.horario_inicio) || '08:00', fim = hora_(cfg.horario_fim) || '18:00';
    if (!hor || hor < ini || hor > fim) throw erroUsuario_('Escolha um horário entre ' + ini + ' e ' + fim + '.');

    // ---- itens (preços sempre recalculados no servidor) ----
    var itensIn = b.itens;
    if (!Array.isArray(itensIn) || !itensIn.length || itensIn.length > MAX_ITENS) throw erroUsuario_('Pedido sem itens.');
    var itens = [], mods = {}, qtdTotal = 0, subtotal = 0;
    itensIn.forEach(function (it) {
      var pid = String(it.produto), mod = String(it.modalidade), q = Number(it.quantidade);
      if (!PRODUTOS[pid]) throw erroUsuario_('Produto inválido.');
      if (!MODALIDADES[mod]) throw erroUsuario_('Modalidade inválida.');
      if (!isFinite(q) || q < QTD_MIN || q > QTD_MAX || q % QTD_PASSO !== 0) throw erroUsuario_('Quantidade inválida (use múltiplos de ' + QTD_PASSO + ').');
      var pc = precoCento_(cfg, pid, mod), sub = Math.round(Math.round(pc * 100) * q / 100) / 100; // mesmo arredondamento do site
      itens.push({ produto: PRODUTOS[pid], modalidade: MODALIDADES[mod], quantidade: q, precoCento: pc, subtotal: sub });
      mods[MODALIDADES[mod]] = true; qtdTotal += q; subtotal += sub;
    });
    if (qtdTotal < PEDIDO_MIN) throw erroUsuario_('O pedido mínimo é de ' + PEDIDO_MIN + ' salgados.');
    subtotal = arred_(subtotal);
    var total = arred_(subtotal + taxa);

    // ---- ID único e gravação ----
    var agora = new Date(), dia = fmt_(agora, 'yyMMdd');
    var props = PropertiesService.getScriptProperties(), chave = 'SEQ_' + dia;
    var seq = (parseInt(props.getProperty(chave), 10) || 0) + 1;
    props.setProperty(chave, String(seq));
    var id = 'DB' + dia + '-' + ('00' + seq).slice(-3);

    var resumoProd = itens.map(function (i) { return i.produto + ' (' + i.modalidade + ', ' + i.quantidade + ' un)'; }).join('; ');
    var resumoMod = Object.keys(mods).join(' + ');
    var linha = shP.getLastRow() + 1;
    shP.getRange(linha, 1, 1, CAB_PEDIDOS.length).setValues([[
      id, fmt_(agora, 'yyyy-MM-dd HH:mm:ss'), seguro_(nome), tel, tipo, seguro_(end), data, hor,
      seguro_(resumoProd), resumoMod, qtdTotal, total, seguro_(obs), STATUS[0], taxa, rid, fmt_(agora, 'yyyy-MM-dd HH:mm:ss'), seguro_(bairro)
    ]]);
    var linhasItens = itens.map(function (i) { return [id, i.produto, i.modalidade, i.quantidade, i.precoCento / 100, i.subtotal]; });
    shI.getRange(shI.getLastRow() + 1, 1, linhasItens.length, 6).setValues(linhasItens);
    SpreadsheetApp.flush();

    return {
      ok: true,
      pedido: {
        id: id, nome: nome, telefone: tel, tipo: tipo, bairro: bairro, endereco: end, data: data, horario: hor, obs: obs,
        itens: itens, subtotal: subtotal, taxa: taxa, total: total, modalidade: resumoMod, status: STATUS[0]
      }
    };
  } finally {
    lock.releaseLock();
  }
}

/* ===================== ADMIN ===================== */

function hash_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8));
}

function login_(b) {
  var cache = CacheService.getScriptCache();
  if (Number(cache.get('lf') || 0) >= 5) throw erroUsuario_('Muitas tentativas. Aguarde 10 minutos.', 'locked');
  var senha = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!senha) throw erroUsuario_('Senha do painel não definida. Execute configurarPlanilha no Apps Script.', 'nopass');
  if (hash_(b.senha || '') !== hash_(senha)) {
    cache.put('lf', String(Number(cache.get('lf') || 0) + 1), 600);
    Utilities.sleep(800);
    throw erroUsuario_('Senha incorreta.', 'auth');
  }
  cache.remove('lf');
  var token = Utilities.getUuid() + Utilities.getUuid();
  cache.put('tok_' + token, versaoSessao_(), TOKEN_TTL);
  return { ok: true, token: token, expiraEm: TOKEN_TTL };
}

function exigirAdmin_(b) {
  var t = String(b.token || '');
  var v = t.length < 40 ? null : CacheService.getScriptCache().get('tok_' + t);
  // O token vale só enquanto a "versão da sessão" for a mesma (muda ao trocar a senha)
  if (v === null || v !== versaoSessao_()) throw erroUsuario_('Sessão expirada. Entre novamente.', 'auth');
}

function versaoSessao_() { return PropertiesService.getScriptProperties().getProperty('SESSION_VERSION') || 'v0'; }

/** Troca a senha do painel. Encerra todas as outras sessões e devolve um novo token para esta. */
function trocarSenha_(b) {
  var cache = CacheService.getScriptCache(), props = PropertiesService.getScriptProperties();
  if (Number(cache.get('lf') || 0) >= 5) throw erroUsuario_('Muitas tentativas. Aguarde 10 minutos.', 'locked');
  var atual = props.getProperty('ADMIN_PASSWORD'), nova = String(b.novaSenha || '');
  if (hash_(b.senhaAtual || '') !== hash_(atual || '')) {
    cache.put('lf', String(Number(cache.get('lf') || 0) + 1), 600);
    Utilities.sleep(800);
    throw erroUsuario_('A senha atual está incorreta.');
  }
  if (nova.length < 8) throw erroUsuario_('A nova senha precisa ter pelo menos 8 caracteres.');
  if (nova.length > 100) throw erroUsuario_('A nova senha é muito longa.');
  if (nova === atual) throw erroUsuario_('A nova senha deve ser diferente da atual.');
  cache.remove('lf');
  props.setProperty('ADMIN_PASSWORD', nova);
  props.setProperty('SESSION_VERSION', Utilities.getUuid());
  var token = Utilities.getUuid() + Utilities.getUuid();
  cache.put('tok_' + token, versaoSessao_(), TOKEN_TTL);
  return { ok: true, token: token };
}

function listarPedidos_() {
  var sh = garantirAbas_().getSheetByName(ABA_PEDIDOS), ult = sh.getLastRow();
  if (ult < 2) return [];
  var rows = sh.getRange(2, 1, ult - 1, CAB_PEDIDOS.length).getValues();
  return rows.filter(function (r) { return r[0]; }).map(function (r) {
    return {
      id: String(r[0]), registro: String(r[1]), nome: String(r[2]), telefone: String(r[3]), tipo: String(r[4]),
      endereco: String(r[5]), data: String(r[6]), horario: r[7] instanceof Date ? hora_(r[7]) : String(r[7]),
      produtos: String(r[8]), modalidade: String(r[9]), quantidade: Number(r[10]), total: Number(r[11]),
      obs: String(r[12]), status: String(r[13]), taxa: Number(r[14]) || 0, bairro: String(r[17] || '')
    };
  }).reverse().slice(0, 2000);
}

function detalhePedido_(id) {
  id = txt_(id, 30);
  var ss = planilha_(), shP = ss.getSheetByName(ABA_PEDIDOS), shI = ss.getSheetByName(ABA_ITENS);
  var linha = acharLinha_(shP, id);
  if (!linha) throw erroUsuario_('Pedido não encontrado.');
  var r = shP.getRange(linha, 1, 1, CAB_PEDIDOS.length).getValues()[0];
  var itens = [], ult = shI.getLastRow();
  if (ult > 1) shI.getRange(2, 1, ult - 1, 6).getValues().forEach(function (x) {
    if (String(x[0]) === id) itens.push({ produto: x[1], modalidade: x[2], quantidade: Number(x[3]), precoCento: arred_(Number(x[4]) * 100), subtotal: Number(x[5]) });
  });
  var taxa = Number(r[14]) || 0, total = Number(r[11]);
  return {
    ok: true,
    pedido: {
      id: String(r[0]), registro: String(r[1]), nome: String(r[2]), telefone: String(r[3]), tipo: String(r[4]),
      endereco: String(r[5]), bairro: String(r[17] || ''), data: String(r[6]), horario: r[7] instanceof Date ? hora_(r[7]) : String(r[7]),
      obs: String(r[12]), status: String(r[13]), modalidade: String(r[9]), itens: itens,
      subtotal: arred_(total - taxa), taxa: taxa, total: total
    }
  };
}

function acharLinha_(sh, id) {
  var ult = sh.getLastRow();
  if (ult < 2) return 0;
  var ids = sh.getRange(2, 1, ult - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
  return 0;
}

function atualizarStatus_(id, status) {
  if (STATUS.indexOf(status) === -1) throw erroUsuario_('Status inválido.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = planilha_().getSheetByName(ABA_PEDIDOS), linha = acharLinha_(sh, txt_(id, 30));
    if (!linha) throw erroUsuario_('Pedido não encontrado.');
    sh.getRange(linha, 14).setValue(status);
    sh.getRange(linha, 17).setValue(fmt_(new Date(), 'yyyy-MM-dd HH:mm:ss'));
    return { ok: true, status: status };
  } finally { lock.releaseLock(); }
}

function lerConfigAdmin_() {
  CacheService.getScriptCache().remove('cfg');
  var c = lerConfig_(), produtos = Object.keys(PRODUTOS).map(function (id) {
    return { id: id, nome: PRODUTOS[id], congelado: c['preco.' + id + '.congelado'] || '', airfryer: c['preco.' + id + '.airfryer'] || '' };
  });
  return { ok: true, config: c, produtos: produtos, bairros: lerBairros_(), status: STATUS };
}

function salvarConfig_(novo, bairros) {
  if (!novo || typeof novo !== 'object') throw erroUsuario_('Dados inválidos.');
  var validos = {};
  configPadrao_().forEach(function (l) { validos[l[0]] = true; });
  var limpo = {};
  Object.keys(novo).forEach(function (k) {
    if (!validos[k]) return;
    var v = String(novo[k] == null ? '' : novo[k]).trim();
    if (/^preco/.test(k)) {
      if (v !== '') { var n = num_(v); if (n === null || n < 0 || n > 100000) throw erroUsuario_('Valor inválido em ' + k + '.'); v = String(n); }
    } else if (k === 'whatsapp') {
      v = v.replace(/\D/g, ''); if (v.length < 10 || v.length > 13) throw erroUsuario_('WhatsApp inválido.');
    } else if (k === 'horario_inicio' || k === 'horario_fim') {
      if (!/^\d{1,2}:\d{2}$/.test(v)) throw erroUsuario_('Horário inválido (use HH:MM).'); v = hora_(v);
    } else if (k === 'antecedencia_dias') {
      var d = num_(v); if (d === null || d < 0 || d > 60) throw erroUsuario_('Antecedência inválida.'); v = String(Math.round(d));
    } else if (k === 'aceitando_pedidos') {
      v = aceita_(v) ? 'SIM' : 'NÃO';
    } else { v = v.substring(0, 300); }
    limpo[k] = seguro_(v);
  });
  var linhasBairros = null;
  if (Array.isArray(bairros)) {
    linhasBairros = bairros.map(function (b) {
      var nome = txt_(b && b.nome, 80), v = String(b && b.taxa != null ? b.taxa : '').trim();
      if (v !== '') { var n = num_(v); if (n === null || n < 0 || n > 1000) throw erroUsuario_('Taxa inválida no bairro ' + nome + '.'); v = n; }
      return [seguro_(nome), v];
    }).filter(function (l) { return l[0]; });
  }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (linhasBairros && linhasBairros.length) {
      var sb = garantirAbas_().getSheetByName(ABA_BAIRROS);
      if (sb.getLastRow() > 1) sb.getRange(2, 1, sb.getLastRow() - 1, 2).clearContent();
      sb.getRange(2, 1, linhasBairros.length, 2).setValues(linhasBairros);
    }
    var sh = garantirAbas_().getSheetByName(ABA_CONFIG), ult = sh.getLastRow();
    var chaves = sh.getRange(2, 1, ult - 1, 1).getValues();
    Object.keys(limpo).forEach(function (k) {
      for (var i = 0; i < chaves.length; i++) if (chaves[i][0] === k) { sh.getRange(i + 2, 2).setValue(limpo[k]); return; }
    });
    CacheService.getScriptCache().remove('cfg');
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { ok: true };
}
