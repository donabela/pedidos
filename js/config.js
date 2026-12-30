/* =====================================================================
   DONA BELA – CONFIGURAÇÃO DO FRONTEND
   ---------------------------------------------------------------------
   1) Cole abaixo a URL do Web App do Google Apps Script (termina em /exec)
   2) Os valores "padrão" só são usados enquanto a planilha não responde.
      Os preços e dados reais vêm sempre da aba CONFIGURAÇÕES da planilha.
   ===================================================================== */
window.DONA_BELA_CONFIG = {
  // >>> COLE AQUI A URL DO WEB APP (Implantar > Nova implantação > App da Web)
  API_URL: "https://script.google.com/macros/s/AKfycbw1wAlK_RD9OWMrhTH8KuCPQb24aUjxkV7ftDVnddj69nHY45RhrZdBA0oL_dY3lq_Z/exec",

  // Valores padrão (fallback visual – o servidor sempre recalcula os valores)
  PADRAO: {
    whatsapp: "5524999844114",
    aceitando: true,
    precos: { congelado: 45, airfryer: 55, produtos: {} },
    // Bairros atendidos e taxa de entrega (R$). Sede: Santa Cruz
    bairros: [
      { nome: "Santa Cruz", taxa: 5 },
      { nome: "Santa Cruz II", taxa: 5 },
      { nome: "Açude", taxa: 8 },
      { nome: "Belo Horizonte", taxa: 8 },
      { nome: "Retiro", taxa: 8 },
      { nome: "Vale Verde", taxa: 8 },
      { nome: "Vila Brasília", taxa: 8 },
      { nome: "Aero Clube", taxa: 12 },
      { nome: "Aterrado", taxa: 12 },
      { nome: "Barreira Cravo", taxa: 12 },
      { nome: "Dom Bosco", taxa: 12 },
      { nome: "Niterói", taxa: 12 },
      { nome: "São Luiz", taxa: 12 },
      { nome: "Vila Mury", taxa: 12 },
      { nome: "Voldac", taxa: 12 },
      { nome: "Brasilândia", taxa: 16 },
      { nome: "Centro", taxa: 16 },
      { nome: "Colina", taxa: 16 },
      { nome: "Conforto", taxa: 16 },
      { nome: "Eucaliptal (São Carlos)", taxa: 16 },
      { nome: "Jardim Amália", taxa: 16 },
      { nome: "Laranjal", taxa: 16 },
      { nome: "Monte Castelo", taxa: 16 },
      { nome: "Morada da Colina", taxa: 16 },
      { nome: "Santo Agostinho", taxa: 16 },
      { nome: "Sessenta", taxa: 16 },
      { nome: "Vila Americana", taxa: 16 },
      { nome: "Vila Rica", taxa: 16 },
      { nome: "Vila Santa Cecília", taxa: 16 },
      { nome: "Caieira", taxa: 20 },
      { nome: "Cajueiro", taxa: 20 },
      { nome: "Jardim Belvedere", taxa: 20 },
      { nome: "Jardim Esperança", taxa: 20 },
      { nome: "Jardim Europa", taxa: 20 },
      { nome: "Jardim Ponte Alta", taxa: 20 },
      { nome: "Jardim Suíça", taxa: 20 },
      { nome: "Jardim Tiradentes", taxa: 20 },
      { nome: "Mangueira", taxa: 20 },
      { nome: "Roma", taxa: 20 },
      { nome: "Siderlândia", taxa: 20 },
      { nome: "Siderópolis", taxa: 20 },
      { nome: "São Cristóvão", taxa: 20 },
      { nome: "Vila Elmira", taxa: 20 },
      { nome: "Água Limpa", taxa: 20 }
    ],
    horarioTexto: "Segunda a sábado, das 8h às 18h",
    horarioInicio: "08:00",
    horarioFim: "18:00",
    antecedenciaDias: 1,
    mensagens: {
      boasVindas: "Qualidade que faz bons momentos.",
      sucesso: "Pedido registrado! Agora é só enviar a mensagem no WhatsApp para a Dona Bela confirmar.",
      lojaFechada: "No momento não estamos aceitando encomendas. Volte em breve!"
    }
  },

  // Catálogo (as fotos ficam em /img). Os IDs devem ser iguais aos do Code.gs
  PRODUTOS: [
    { id: "coxinha", nome: "Coxinha de frango",
      descricao: "Massa macia e crocante por fora, recheio cremoso de frango desfiado.",
      imagem: "img/coxinha.jpg" },
    { id: "queijo-alho", nome: "Bolinha de queijo com alho",
      descricao: "Queijo derretendo no recheio, com um toque irresistível de alho.",
      imagem: "img/queijo-alho.jpg" },
    { id: "queijo-presunto", nome: "Bolinha de queijo e presunto",
      descricao: "A combinação clássica: queijo cremoso com cubinhos de presunto.",
      imagem: "img/queijo-presunto.jpg" },
    { id: "pizza", nome: "Bolinha de pizza",
      descricao: "Queijo, tomate e tempero de pizza em cada mordida.",
      imagem: "img/pizza.jpg" },
    { id: "salsicha", nome: "Enroladinho de salsicha",
      descricao: "Massa macia e dourada envolvendo uma salsicha suculenta.",
      imagem: "img/salsicha.jpg" },
    { id: "kibe", nome: "Kibe",
      descricao: "Massa de trigo com carne temperada, crocante por fora e macia por dentro.",
      imagem: "img/kibe.jpg?v=2" },
    { id: "travesseirinho", nome: "Travesseirinho de carne",
      descricao: "Massa leve e dourada recheada com carne moída temperada.",
      imagem: "img/travesseirinho.jpg?v=2" }
  ]
};
