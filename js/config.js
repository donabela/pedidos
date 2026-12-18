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
    taxaEntrega: 0,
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
      imagem: "img/kibe.jpg" },
    { id: "travesseirinho", nome: "Travesseirinho de carne",
      descricao: "Massa leve e dourada recheada com carne moída temperada.",
      imagem: "img/travesseirinho.jpg" }
  ]
};
