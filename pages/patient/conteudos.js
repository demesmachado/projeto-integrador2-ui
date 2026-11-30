/* conteudos.js (patient) — GET /conteudos/recomendados */
(function () {
  const sessao = window.App.protegerPagina(['paciente']);
  if (!sessao) return;

  const grade = document.getElementById('grade-conteudos');

  async function render() {
    grade.innerHTML = '<div class="vazio">Carregando...</div>';
    try {
      const resposta = await window.DB.Conteudos.recomendados({ limite: 100 });
      if (resposta.itens.length === 0) {
        grade.innerHTML = '<div class="vazio"><span class="icone-vazio">🎬</span>Nenhum conteúdo foi recomendado para você ainda.</div>';
        return;
      }
      grade.innerHTML = resposta.itens
        .map(function (r) {
          const conteudo = r.conteudo;
          const info = window.App.infoTipoConteudo(conteudo.tipo);
          return (
            '<div class="cartao-conteudo">' +
            '<span class="icone-conteudo">' + info.icone + '</span>' +
            '<h3>' + window.App.escaparHtml(conteudo.titulo) + '</h3>' +
            '<span class="etiqueta etiqueta-verde">' + info.rotulo + '</span>' +
            '<p>' + window.App.escaparHtml(conteudo.descricao) + '</p>' +
            (conteudo.url ? '<a href="' + window.App.escaparHtml(conteudo.url) + '" target="_blank" rel="noopener noreferrer" class="texto-pequeno">Acessar conteúdo ↗</a>' : '') +
            '</div>'
          );
        })
        .join('');
    } catch (erro) {
      window.App.erroEmBloco(grade, erro, render);
    }
  }

  render();
})();
