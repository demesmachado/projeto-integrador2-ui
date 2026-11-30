/* notificacoes.js (patient) — GET /notificacoes/minhas, POST /notificacoes/lidas */
(function () {
  const sessao = window.App.protegerPagina(['paciente']);
  if (!sessao) return;

  const container = document.getElementById('lista-notificacoes');

  async function render() {
    container.innerHTML = '<div class="vazio">Carregando...</div>';
    try {
      const resposta = await window.DB.Notificacoes.minhas({ limite: 100 });
      if (resposta.itens.length === 0) {
        container.innerHTML = '<div class="cartao vazio"><span class="icone-vazio">🔔</span>Você ainda não recebeu nenhuma notificação.</div>';
        return;
      }
      container.innerHTML = resposta.itens
        .map(function (n) {
          const info = window.App.infoTipoNotificacao(n.tipo);
          return (
            '<div class="item-notificacao' + (n.lida ? '' : ' nao-lida') + '" data-id="' + n.id + '">' +
            '<div class="cabecalho-item"><strong>' + info.icone + ' ' + window.App.escaparHtml(n.titulo) + '</strong>' +
            '<span class="etiqueta ' + info.classe + '">' + info.rotulo + '</span></div>' +
            '<p>' + window.App.escaparHtml(n.mensagem) + '</p>' +
            '<span class="texto-fraco">' + window.App.formatarDataHora(n.criadoEm) + (n.lida ? '' : ' • não lida') + '</span>' +
            '</div>'
          );
        })
        .join('');

      if (resposta.itens.some((n) => !n.lida)) {
        window.DB.Notificacoes.marcarTodasComoLidas().catch(function (erro) {
          if (window.console) console.warn(erro);
        });
      }
    } catch (erro) {
      window.App.erroEmBloco(container, erro, render);
    }
  }

  render();
})();
