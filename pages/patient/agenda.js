/* agenda.js (patient) — GET /consultas/disponiveis, /consultas/minhas */
(function () {
  const sessao = window.App.protegerPagina(['paciente']);
  if (!sessao) return;

  const corpoDisponiveis = document.getElementById('corpo-horarios-disponiveis');
  const corpoMinhas = document.getElementById('corpo-minhas-consultas');

  async function render() {
    window.App.carregandoEmTabela(corpoDisponiveis, 3);
    window.App.carregandoEmTabela(corpoMinhas, 4);
    try {
      const [disp, minhas] = await Promise.all([
        window.DB.Consultas.disponiveis({ limite: 100 }),
        window.DB.Consultas.minhas({ limite: 100 })
      ]);

      if (disp.profissional === null) {
        document.getElementById('aviso-sem-profissional').hidden = false;
        document.getElementById('conteudo-agenda-paciente').hidden = true;
        return;
      }
      document.getElementById('aviso-sem-profissional').hidden = true;
      document.getElementById('conteudo-agenda-paciente').hidden = false;
      document.getElementById('nome-profissional-vinculado').textContent = disp.profissional.nome;

      if (disp.itens.length === 0) {
        corpoDisponiveis.innerHTML = '<tr><td colspan="3" class="tabela-vazia">Nenhum horário disponível no momento.</td></tr>';
      } else {
        corpoDisponiveis.innerHTML = disp.itens
          .map(
            (a) =>
              '<tr><td>' + window.App.formatarData(a.data) + '</td><td>' + window.App.escaparHtml(a.hora) + '</td>' +
              '<td><button type="button" class="botao botao-primario botao-pequeno" data-solicitar="' + a.id + '">Solicitar</button></td></tr>'
          )
          .join('');
        corpoDisponiveis.querySelectorAll('[data-solicitar]').forEach((b) =>
          b.addEventListener('click', () => solicitar(b))
        );
      }

      if (minhas.itens.length === 0) {
        corpoMinhas.innerHTML = '<tr><td colspan="4" class="tabela-vazia">Você ainda não solicitou nenhuma consulta.</td></tr>';
      } else {
        corpoMinhas.innerHTML = minhas.itens
          .map(function (a) {
            const acao =
              a.status === 'solicitada'
                ? '<button type="button" class="botao botao-fantasma botao-pequeno" data-cancelar="' + a.id + '">Cancelar</button>'
                : '';
            return (
              '<tr><td>' + window.App.formatarData(a.data) + '</td><td>' + window.App.escaparHtml(a.hora) + '</td>' +
              '<td>' + window.App.etiquetaStatusAgenda(a.status) + '</td><td>' + acao + '</td></tr>'
            );
          })
          .join('');
        corpoMinhas.querySelectorAll('[data-cancelar]').forEach((b) => b.addEventListener('click', () => cancelar(b)));
      }
    } catch (erro) {
      document.getElementById('conteudo-agenda-paciente').hidden = false;
      window.App.erroEmTabela(corpoDisponiveis, 3, erro, render);
      corpoMinhas.innerHTML = '';
    }
  }

  async function solicitar(botao) {
    try {
      await window.App.executar(botao, () => window.DB.Consultas.solicitar(botao.dataset.solicitar));
      window.App.toast('Solicitação enviada! Aguarde a confirmação do profissional.', 'sucesso');
    } catch (erro) {
      window.App.tratarErro(erro, 'Não foi possível solicitar o horário.');
    }
    render();
  }

  async function cancelar(botao) {
    if (!window.App.confirmarAcao('Cancelar esta solicitação de horário?')) return;
    try {
      await window.App.executar(botao, () => window.DB.Consultas.cancelarSolicitacao(botao.dataset.cancelar));
      window.App.toast('Solicitação cancelada.', 'info');
    } catch (erro) {
      window.App.tratarErro(erro, 'Não foi possível cancelar a solicitação.');
    }
    render();
  }

  render();
})();
