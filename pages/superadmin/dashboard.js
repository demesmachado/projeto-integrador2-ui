/* dashboard.js (superadmin) — GET /painel */
(async function () {
  const sessao = window.App.protegerPagina(['superadmin']);
  if (!sessao) return;

  const corpo = document.getElementById('corpo-tabela-orgs');

  async function carregar() {
    window.App.carregandoEmTabela(corpo, 5);
    try {
      const painel = await window.DB.Painel.obter();

      document.getElementById('m-orgs').textContent = painel.totais.organizacoes;
      document.getElementById('m-admins').textContent = painel.totais.administradores;
      document.getElementById('m-prof').textContent = painel.totais.profissionais;
      document.getElementById('m-pac').textContent = painel.totais.pacientes;

      if (painel.organizacoes.length === 0) {
        corpo.innerHTML = '<tr><td colspan="5" class="tabela-vazia">Nenhuma organização cadastrada ainda. <a href="organizacoes.html">Cadastrar a primeira</a>.</td></tr>';
        return;
      }

      corpo.innerHTML = painel.organizacoes
        .map(function (org) {
          return (
            '<tr>' +
            '<td>' + window.App.escaparHtml(org.nome) + '</td>' +
            '<td><span class="etiqueta etiqueta-azul">' + window.App.escaparHtml(org.tipo) + '</span></td>' +
            '<td>' + org.totais.administradores + '</td>' +
            '<td>' + org.totais.profissionais + '</td>' +
            '<td>' + org.totais.pacientes + '</td>' +
            '</tr>'
          );
        })
        .join('');
    } catch (erro) {
      window.App.erroEmTabela(corpo, 5, erro, carregar);
    }
  }

  carregar();
})();
