/* paciente-detalhe.js (professional) — ficha: perfil, evolução, consultas, notificações e recomendações (cada parte carrega e falha sozinha) */
(function () {
  const sessao = window.App.protegerPagina(['profissional']);
  if (!sessao) return;

  const App = window.App;
  const DB = window.DB;
  const esc = App.escaparHtml;
  const POR_PAGINA = 5;

  const pacienteId = new URLSearchParams(window.location.search).get('id');
  if (!pacienteId) {
    window.location.replace('pacientes.html');
    return;
  }

  function definirContagem(aba, total) {
    const el = document.getElementById('contagem-' + aba);
    if (el) el.textContent = '(' + total + ')';
  }

  // ---------- abas ----------

  document.querySelectorAll('[data-aba]').forEach(function (botao) {
    botao.addEventListener('click', function () {
      document.querySelectorAll('[data-aba]').forEach(function (b) {
        const ativa = b === botao;
        b.classList.toggle('aba-ativa', ativa);
        b.setAttribute('aria-selected', ativa ? 'true' : 'false');
      });
      document.querySelectorAll('[data-painel]').forEach(function (painel) {
        painel.hidden = painel.dataset.painel !== botao.dataset.aba;
      });
    });
  });

  // ---------- perfil ----------

  async function carregarPerfil() {
    try {
      const p = await DB.Pacientes.obter(pacienteId);
      document.getElementById('paciente-nome').textContent = p.nome;
      document.getElementById('paciente-resumo').textContent = [
        p.sexo,
        p.idade === null || p.idade === undefined ? null : p.idade + ' anos',
        p.email
      ].filter(Boolean).join(' · ');
      document.title = 'Saúde Digital — ' + p.nome;
      document.getElementById('botao-notificar').href = 'notificacoes.html?paciente=' + encodeURIComponent(p.id) + '&novo=1';
      document.getElementById('link-gerenciar-notificacoes').href = 'notificacoes.html?paciente=' + encodeURIComponent(p.id);
      return true;
    } catch (erro) {
      App.tratarErro(erro, 'Não foi possível carregar o paciente.');
      document.getElementById('paciente-nome').textContent = 'Paciente indisponível';
      if (erro && (erro.status === 404 || erro.status === 403)) {
        setTimeout(function () { window.location.replace('pacientes.html'); }, 1500);
      }
      return false;
    }
  }

  // ---------- evolução ----------

  const caixaEvolucao = document.getElementById('lista-evolucao');
  const listaEvolucao = App.criarListaPaginada({
    referencia: caixaEvolucao,
    buscar: function (pagina) { return DB.Pacientes.evolucoes(pacienteId, { pagina: pagina, limite: POR_PAGINA }); },
    aoIniciar: function () { caixaEvolucao.innerHTML = '<div class="vazio">Carregando...</div>'; },
    aoCarregar: function (r) {
      definirContagem('evolucao', r.total);
      caixaEvolucao.innerHTML = r.itens.length === 0
        ? '<div class="vazio">Nenhuma evolução registrada ainda.</div>'
        : r.itens.map(function (e) {
            return '<div class="item-linha"><div class="item-topo">' +
              '<span class="etiqueta ' + App.classePorIndicador(e.indicadorBemEstar) + '">' + esc(e.indicadorBemEstar) + '</span>' +
              '<span class="texto-fraco">' + App.formatarDataHora(e.criadoEm) + (e.profissional ? ' · ' + esc(e.profissional.nome) : '') + '</span></div>' +
              '<p>' + esc(e.texto) + '</p></div>';
          }).join('');
    },
    aoFalhar: function (erro) { App.erroEmBloco(caixaEvolucao, erro, function () { listaEvolucao.recarregar(); }); }
  });

  document.getElementById('formulario-evolucao').addEventListener('submit', async function (evento) {
    evento.preventDefault();
    const dados = {
      indicadorBemEstar: document.getElementById('evolucao-indicador').value,
      texto: document.getElementById('evolucao-texto').value.trim()
    };
    if (!dados.texto) {
      App.toast('Escreva a nota de evolução.', 'erro');
      return;
    }
    await App.executar(document.getElementById('botao-salvar-evolucao'), async function () {
      try {
        await DB.Pacientes.criarEvolucao(pacienteId, dados);
        document.getElementById('evolucao-texto').value = '';
        App.toast('Evolução registrada.', 'sucesso');
        listaEvolucao.voltarAoInicio();
      } catch (erro) {
        App.tratarErro(erro, 'Não foi possível registrar a evolução.');
      }
    });
  });

  // ---------- consultas realizadas (com dados clínicos) ----------

  const corpoConsultas = document.getElementById('corpo-consultas');
  let consultas = [];
  const listaConsultas = App.criarListaPaginada({
    referencia: document.getElementById('caixa-consultas'),
    buscar: function (pagina) { return DB.Pacientes.historico(pacienteId, { pagina: pagina, limite: POR_PAGINA }); },
    aoIniciar: function () { App.carregandoEmTabela(corpoConsultas, 8); },
    aoCarregar: function (r) {
      consultas = r.itens;
      definirContagem('consultas', r.total);
      if (consultas.length === 0) {
        corpoConsultas.innerHTML = '<tr><td colspan="8" class="tabela-vazia">Nenhuma consulta realizada ainda.</td></tr>';
        return;
      }
      corpoConsultas.innerHTML = consultas.map(function (c, i) {
        const d = c.dadosClinicos || {};
        const vazio = '<span class="texto-fraco">—</span>';
        return '<tr><td>' + App.formatarData(c.data) + '</td><td>' + esc(c.hora) + '</td>' +
          '<td>' + (d.peso === null || d.peso === undefined ? vazio : esc(App.formatarNumero(d.peso)) + ' kg') + '</td>' +
          '<td>' + (d.imc === null || d.imc === undefined ? vazio : esc(App.formatarNumero(d.imc))) + '</td>' +
          '<td>' + (d.pressaoArterial ? esc(d.pressaoArterial) : vazio) + '</td>' +
          '<td>' + App.valorComIndicador(d.frequenciaCardiaca, 'bpm', d.frequenciaCardiacaClassificacao) + '</td>' +
          '<td>' + App.valorComIndicador(d.glicemia, 'mg/dL', d.glicemiaClassificacao) + '</td>' +
          '<td><button type="button" class="botao botao-contorno botao-pequeno" data-detalhe="' + i + '">Detalhes</button></td></tr>';
      }).join('');
    },
    aoFalhar: function (erro) { App.erroEmTabela(corpoConsultas, 8, erro, function () { listaConsultas.recarregar(); }); }
  });

  corpoConsultas.addEventListener('click', function (evento) {
    const alvo = evento.target.closest('[data-detalhe]');
    const c = alvo && consultas[Number(alvo.dataset.detalhe)];
    if (!c) return;
    document.getElementById('detalhe-consulta').innerHTML =
      '<p class="resumo-consulta">' + App.formatarData(c.data) + ' às ' + esc(c.hora) + '</p>' + App.htmlDadosClinicos(c.dadosClinicos);
    App.abrirModal('modal-consulta');
  });

  // ---------- notificações enviadas a este paciente ----------

  const caixaNotificacoes = document.getElementById('lista-notificacoes');
  const listaNotificacoes = App.criarListaPaginada({
    referencia: caixaNotificacoes,
    buscar: function (pagina) { return DB.Notificacoes.enviadas({ pacienteId: pacienteId, pagina: pagina, limite: POR_PAGINA }); },
    aoIniciar: function () { caixaNotificacoes.innerHTML = '<div class="vazio">Carregando...</div>'; },
    aoCarregar: function (r) {
      definirContagem('notificacoes', r.total);
      caixaNotificacoes.innerHTML = r.itens.length === 0
        ? '<div class="vazio">Nenhuma notificação enviada a este paciente.</div>'
        : r.itens.map(function (n) {
            const tipo = App.infoTipoNotificacao(n.tipo);
            return '<div class="item-linha"><div class="item-topo">' +
              '<span class="etiqueta ' + tipo.classe + '">' + tipo.icone + ' ' + esc(tipo.rotulo) + '</span>' +
              '<span class="texto-fraco">' + App.formatarDataHora(n.criadoEm) + ' · ' + (n.lida ? 'Lida' : 'Não lida') + '</span></div>' +
              '<strong>' + esc(n.titulo) + '</strong><p>' + esc(n.mensagem) + '</p></div>';
          }).join('');
    },
    aoFalhar: function (erro) { App.erroEmBloco(caixaNotificacoes, erro, function () { listaNotificacoes.recarregar(); }); }
  });

  // ---------- conteúdos recomendados ----------

  const caixaRecomendacoes = document.getElementById('lista-recomendacoes');
  let recomendacoes = [];
  const listaRecomendacoes = App.criarListaPaginada({
    referencia: caixaRecomendacoes,
    buscar: function (pagina) { return DB.Pacientes.recomendacoes(pacienteId, { pagina: pagina, limite: POR_PAGINA }); },
    aoIniciar: function () { caixaRecomendacoes.innerHTML = '<div class="vazio">Carregando...</div>'; },
    aoCarregar: function (r) {
      recomendacoes = r.itens;
      definirContagem('conteudos', r.total);
      caixaRecomendacoes.innerHTML = recomendacoes.length === 0
        ? '<div class="vazio">Nenhum conteúdo recomendado a este paciente ainda.</div>'
        : recomendacoes.map(function (rec) {
            const c = rec.conteudo;
            const tipo = App.infoTipoConteudo(c.tipo);
            const link = App.urlSegura(c.url);
            const titulo = link
              ? '<a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + esc(c.titulo) + '</a>'
              : '<strong>' + esc(c.titulo) + '</strong>';
            return '<div class="item-linha"><div class="item-topo">' +
              '<span class="etiqueta etiqueta-azul">' + tipo.icone + ' ' + esc(tipo.rotulo) + '</span>' + titulo +
              '<button type="button" class="botao botao-perigo botao-pequeno empurrar" data-remover="' + esc(rec.id) + '">Remover</button></div>' +
              '<p>' + esc(c.descricao) + '</p>' +
              '<span class="texto-fraco texto-pequeno">Recomendado em ' + App.formatarDataHora(rec.criadoEm) + (rec.recomendadoPor ? ' por ' + esc(rec.recomendadoPor.nome) : '') + '</span></div>';
          }).join('');
    },
    aoFalhar: function (erro) { App.erroEmBloco(caixaRecomendacoes, erro, function () { listaRecomendacoes.recarregar(); }); }
  });

  caixaRecomendacoes.addEventListener('click', async function (evento) {
    const alvo = evento.target.closest('[data-remover]');
    if (!alvo) return;
    const rec = recomendacoes.find(function (r) { return r.id === alvo.dataset.remover; });
    if (!rec || !App.confirmarExclusao('Remover a recomendação "' + rec.conteudo.titulo + '" deste paciente?')) return;
    await App.executar(alvo, async function () {
      try {
        await DB.Pacientes.removerRecomendacao(pacienteId, rec.id);
        App.toast('Recomendação removida.', 'sucesso');
        listaRecomendacoes.recarregar();
      } catch (erro) {
        App.tratarErro(erro, 'Não foi possível remover a recomendação.');
        if (erro && erro.status === 404) listaRecomendacoes.recarregar();
      }
    });
  });

  const seletorConteudo = document.getElementById('recomendar-conteudo');

  document.getElementById('botao-recomendar').addEventListener('click', async function (evento) {
    await App.executar(evento.currentTarget, async function () {
      try {
        const resultados = await Promise.all([DB.Conteudos.listarTodos(), DB.Pacientes.todasAsRecomendacoes(pacienteId)]);
        const jaUsados = new Set(resultados[1].map(function (r) { return r.conteudo.id; }));
        const livres = resultados[0].filter(function (c) { return !jaUsados.has(c.id); });
        if (livres.length === 0) {
          App.toast('Não há conteúdos novos para recomendar: todos da biblioteca já foram recomendados a este paciente.', 'info');
          return;
        }
        seletorConteudo.innerHTML = '<option value="">Selecione um conteúdo</option>' + livres.map(function (c) {
          return '<option value="' + esc(c.id) + '">' + esc(App.infoTipoConteudo(c.tipo).rotulo) + ' — ' + esc(c.titulo) + '</option>';
        }).join('');
        App.abrirModal('modal-recomendar');
      } catch (erro) {
        App.tratarErro(erro, 'Não foi possível carregar a biblioteca de conteúdos.');
      }
    });
  });

  document.getElementById('formulario-recomendar').addEventListener('submit', async function (evento) {
    evento.preventDefault();
    if (!seletorConteudo.value) {
      App.toast('Selecione o conteúdo a recomendar.', 'erro');
      return;
    }
    await App.executar(document.getElementById('botao-salvar-recomendacao'), async function () {
      try {
        await DB.Pacientes.recomendar(pacienteId, seletorConteudo.value);
        App.fecharModal('modal-recomendar');
        App.toast('Conteúdo recomendado.', 'sucesso');
        listaRecomendacoes.voltarAoInicio();
      } catch (erro) {
        App.tratarErro(erro, 'Não foi possível recomendar o conteúdo.');
        if (erro && erro.status === 409) {
          App.fecharModal('modal-recomendar');
          listaRecomendacoes.recarregar();
        }
      }
    });
  });

  // ---------- início: perfil primeiro; se o paciente existe, as quatro partes carregam em paralelo ----------

  carregarPerfil().then(function (ok) {
    if (!ok) return;
    listaEvolucao.carregar(1);
    listaConsultas.carregar(1);
    listaNotificacoes.carregar(1);
    listaRecomendacoes.carregar(1);
  });
})();
