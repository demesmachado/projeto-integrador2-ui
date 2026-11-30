/* historico.js (patient) — GET /consultas/historico */
(function () {
  const sessao = window.App.protegerPagina(['paciente']);
  if (!sessao) return;

  const container = document.getElementById('lista-historico-paciente');

  async function render() {
    container.innerHTML = '<div class="vazio">Carregando...</div>';
    try {
      const resposta = await window.DB.Consultas.historico({ limite: 100 });
      if (resposta.itens.length === 0) {
        container.innerHTML = '<div class="cartao vazio"><span class="icone-vazio">📖</span>Você ainda não tem consultas registradas.</div>';
        return;
      }
      container.innerHTML = resposta.itens
        .map(
          (a) =>
            '<div class="item-historico-paciente">' +
            '<div class="cabecalho-item"><strong>' + window.App.formatarData(a.data) + ' às ' + window.App.escaparHtml(a.hora) + '</strong>' +
            '<span class="texto-fraco">' + (a.profissional ? window.App.escaparHtml(a.profissional.nome) : '') + '</span></div>' +
            window.App.htmlDadosClinicos(a.dadosClinicos) +
            '</div>'
        )
        .join('');
    } catch (erro) {
      window.App.erroEmBloco(container, erro, render);
    }
  }

  render();
})();
