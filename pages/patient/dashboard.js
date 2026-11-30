/* dashboard.js (patient) — GET /painel */
(function () {
  const sessao = window.App.protegerPagina(['paciente']);
  if (!sessao) return;

  document.getElementById('nome-paciente').textContent = sessao.nome;

  function cartaoIndicador(titulo, indicador, tipo) {
    if (!indicador || indicador.media === null || indicador.media === undefined) {
      return (
        '<div class="cartao-indicador"><span class="rotulo-indicador">' + titulo + '</span>' +
        '<div class="valor-indicador">—</div>' +
        '<span class="etiqueta etiqueta-cinza">Sem dados registrados ainda</span></div>'
      );
    }
    const classificacao = indicador.classificacao || 'Sem classificação';
    return (
      '<div class="cartao-indicador"><span class="rotulo-indicador">' + titulo + '</span>' +
      '<div class="valor-indicador">' + window.App.escaparHtml(indicador.media) +
      ' <span class="texto-fraco" style="font-size:14px">' + window.App.escaparHtml(indicador.unidade) + '</span></div>' +
      '<span class="etiqueta ' + window.App.classePorIndicador(classificacao) + '">' + window.App.escaparHtml(classificacao) + '</span></div>'
    );
  }

  function renderProximas(consultas) {
    const container = document.getElementById('lista-proximas-consultas');
    if (consultas.length === 0) {
      container.innerHTML = '<p class="vazio">Nenhuma consulta agendada. <a href="agenda.html">Solicitar horário</a>.</p>';
      return;
    }
    container.innerHTML = consultas
      .map(
        (a) =>
          '<div class="item-consulta-mini"><span>' + window.App.formatarData(a.data) + ' às ' + window.App.escaparHtml(a.hora) + '</span>' +
          window.App.etiquetaStatusAgenda(a.status) + '</div>'
      )
      .join('');
  }

  function renderNotificacoes(notifs) {
    const container = document.getElementById('lista-notificacoes-recentes');
    if (notifs.length === 0) {
      container.innerHTML = '<p class="vazio">Nenhuma notificação recebida ainda.</p>';
      return;
    }
    container.innerHTML = notifs
      .map(function (n) {
        const info = window.App.infoTipoNotificacao(n.tipo);
        return (
          '<div class="item-notificacao-mini"><strong>' + info.icone + ' ' + window.App.escaparHtml(n.titulo) + '</strong><br>' +
          '<span class="texto-fraco">' + window.App.formatarDataHora(n.criadoEm) + '</span></div>'
        );
      })
      .join('');
  }

  async function carregar() {
    try {
      const painel = await window.DB.Painel.obter();
      document.getElementById('grade-indicadores').innerHTML =
        cartaoIndicador('Frequência cardíaca média', painel.indicadores.frequenciaCardiaca, 'bpm') +
        cartaoIndicador('Glicemia média', painel.indicadores.glicemia, 'glicemia');
      renderProximas(painel.proximasConsultas);
      renderNotificacoes(painel.notificacoesRecentes);
    } catch (erro) {
      ['grade-indicadores', 'lista-proximas-consultas', 'lista-notificacoes-recentes'].forEach(function (id) {
        window.App.erroEmBloco(document.getElementById(id), erro, carregar);
      });
    }
  }

  carregar();
})();
