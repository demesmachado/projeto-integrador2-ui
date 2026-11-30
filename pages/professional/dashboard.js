/* dashboard.js (professional) — GET /painel */
(function () {
  const sessao = window.App.protegerPagina(['profissional']);
  if (!sessao) return;

  const corpo = document.getElementById('corpo-proximas');
  document.getElementById('nome-profissional').textContent = sessao.nome;

  async function carregar() {
    window.App.carregandoEmTabela(corpo, 4);
    try {
      const painel = await window.DB.Painel.obter();

      document.getElementById('m-pacientes').textContent = painel.totais.pacientes;
      document.getElementById('m-hoje').textContent = painel.totais.consultasConfirmadasHoje;
      document.getElementById('m-pendentes').textContent = painel.totais.solicitacoesPendentes;

      if (painel.proximasConsultas.length === 0) {
        corpo.innerHTML = '<tr><td colspan="4" class="tabela-vazia">Nenhuma consulta agendada. <a href="agenda.html">Criar horário</a>.</td></tr>';
        return;
      }

      corpo.innerHTML = painel.proximasConsultas
        .map(function (a) {
          return (
            '<tr>' +
            '<td>' + window.App.formatarData(a.data) + '</td>' +
            '<td>' + window.App.escaparHtml(a.hora) + '</td>' +
            '<td>' + (a.paciente ? window.App.escaparHtml(a.paciente.nome) : '<span class="texto-fraco">—</span>') + '</td>' +
            '<td>' + window.App.etiquetaStatusAgenda(a.status) + '</td>' +
            '</tr>'
          );
        })
        .join('');
    } catch (erro) {
      window.App.erroEmTabela(corpo, 4, erro, carregar);
    }
  }

  carregar();
})();
