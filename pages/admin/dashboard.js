/* dashboard.js (admin) — GET /painel */
(function () {
  const sessao = window.App.protegerPagina(['admin']);
  if (!sessao) return;

  const corpo = document.getElementById('corpo-tabela-profissionais');
  document.getElementById('nome-organizacao').textContent = sessao.organizacao ? sessao.organizacao.nome : 'Organização';

  async function carregar() {
    window.App.carregandoEmTabela(corpo, 3);
    try {
      const painel = await window.DB.Painel.obter();

      if (painel.organizacao) document.getElementById('nome-organizacao').textContent = painel.organizacao.nome;
      document.getElementById('m-prof').textContent = painel.totais.profissionais;
      document.getElementById('m-pac').textContent = painel.totais.pacientes;
      document.getElementById('m-consultas').textContent = painel.totais.consultasRealizadas;

      if (painel.profissionaisRecentes.length === 0) {
        corpo.innerHTML = '<tr><td colspan="3" class="tabela-vazia">Nenhum profissional cadastrado. <a href="profissionais.html">Cadastrar o primeiro</a>.</td></tr>';
        return;
      }

      corpo.innerHTML = painel.profissionaisRecentes
        .map(function (prof) {
          return (
            '<tr>' +
            '<td>' + window.App.escaparHtml(prof.nome) + '</td>' +
            '<td>' + window.App.escaparHtml(prof.especialidade || '—') + '</td>' +
            '<td>' + prof.totalPacientes + '</td>' +
            '</tr>'
          );
        })
        .join('');
    } catch (erro) {
      window.App.erroEmTabela(corpo, 3, erro, carregar);
    }
  }

  carregar();
})();
