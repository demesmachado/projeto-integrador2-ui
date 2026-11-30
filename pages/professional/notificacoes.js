/* notificacoes.js (professional) — /notificacoes (enviar, corrigir, excluir) */
(function () {
  const sessao = window.App.protegerPagina(['profissional']);
  if (!sessao) return;

  const COLUNAS = 6;
  const POR_PAGINA = 10;

  const corpo = document.getElementById('corpo-tabela-notificacoes');
  const filtroPaciente = document.getElementById('filtro-paciente');
  const filtroTipo = document.getElementById('filtro-tipo');
  const form = document.getElementById('formulario-notificacao');
  const seletorPaciente = document.getElementById('notificacao-paciente');
  const dicaDestinatario = document.getElementById('dica-destinatario');
  const botaoSalvar = document.getElementById('botao-salvar-notificacao');

  let pacientes = [];
  let itensDaPagina = [];

  const lista = window.App.criarListaPaginada({
    referencia: document.querySelector('main .wrapper-tabela'),
    buscar: function (pagina) {
      return window.DB.Notificacoes.enviadas({
        pacienteId: filtroPaciente.value,
        tipo: filtroTipo.value,
        pagina: pagina,
        limite: POR_PAGINA
      });
    },
    aoIniciar: function () {
      window.App.carregandoEmTabela(corpo, COLUNAS);
    },
    aoCarregar: renderizar,
    aoFalhar: function (erro) {
      window.App.erroEmTabela(corpo, COLUNAS, erro, function () {
        lista.recarregar();
      });
    }
  });

  // ---------- tabela ----------

  function renderizar(resposta) {
    itensDaPagina = resposta.itens;
    if (itensDaPagina.length === 0) {
      const filtrando = filtroPaciente.value || filtroTipo.value;
      corpo.innerHTML = '<tr><td colspan="' + COLUNAS + '" class="tabela-vazia">' +
        (filtrando ? 'Nenhuma notificação encontrada com esses filtros.' : 'Nenhuma notificação enviada ainda. Clique em "Nova notificação".') + '</td></tr>';
      return;
    }

    corpo.innerHTML = itensDaPagina
      .map(function (n) {
        const tipo = window.App.infoTipoNotificacao(n.tipo);
        const id = window.App.escaparHtml(n.id);
        return (
          '<tr>' +
          '<td>' + window.App.formatarDataHora(n.criadoEm) + '</td>' +
          '<td>' + (n.paciente ? window.App.escaparHtml(n.paciente.nome) : '<span class="texto-fraco">—</span>') + '</td>' +
          '<td><span class="etiqueta ' + tipo.classe + '">' + tipo.icone + ' ' + window.App.escaparHtml(tipo.rotulo) + '</span></td>' +
          '<td title="' + window.App.escaparHtml(n.mensagem) + '">' +
          '<div class="notificacao-titulo">' + window.App.escaparHtml(n.titulo) + '</div>' +
          '<div class="notificacao-texto">' + window.App.escaparHtml(n.mensagem) + '</div></td>' +
          '<td>' + (n.lida ? '<span class="etiqueta etiqueta-verde">Lida</span>' : '<span class="etiqueta etiqueta-cinza">Não lida</span>') + '</td>' +
          '<td class="grupo-botoes">' +
          '<button type="button" class="botao botao-contorno botao-pequeno" data-editar="' + id + '">Editar</button>' +
          '<button type="button" class="botao botao-perigo botao-pequeno" data-excluir="' + id + '">Excluir</button>' +
          '</td>' +
          '</tr>'
        );
      })
      .join('');

    corpo.querySelectorAll('[data-editar]').forEach(function (b) {
      b.addEventListener('click', function () { abrirEdicao(b.dataset.editar); });
    });
    corpo.querySelectorAll('[data-excluir]').forEach(function (b) {
      b.addEventListener('click', function () { excluir(b.dataset.excluir, b); });
    });
  }

  function achar(id) {
    return itensDaPagina.find(function (n) { return n.id === id; });
  }

  // ---------- filtros e seletores de paciente ----------

  filtroPaciente.addEventListener('change', function () { lista.voltarAoInicio(); });
  filtroTipo.addEventListener('change', function () { lista.voltarAoInicio(); });

  function opcoesDePacientes() {
    return pacientes
      .map(function (p) {
        return '<option value="' + window.App.escaparHtml(p.id) + '">' + window.App.escaparHtml(p.nome) + '</option>';
      })
      .join('');
  }

  function preencherFiltro() {
    filtroPaciente.innerHTML = '<option value="">Todos os pacientes</option>' + opcoesDePacientes();
  }

  /** Volta o seletor do formulário ao normal (na correção ele mostra só o destinatário original, travado). */
  function preencherSeletorDoFormulario() {
    seletorPaciente.innerHTML = '<option value="">Selecione o paciente</option>' + opcoesDePacientes();
    seletorPaciente.disabled = false;
  }

  // ---------- formulário (enviar / corrigir) ----------

  function abrirNova(pacienteId) {
    if (pacientes.length === 0) {
      window.App.toast('Você ainda não tem pacientes. Cadastre um paciente antes de enviar notificações.', 'info');
      return;
    }
    preencherSeletorDoFormulario();
    form.reset();
    document.getElementById('notificacao-id').value = '';
    document.getElementById('titulo-modal-notificacao').textContent = 'Nova notificação';
    botaoSalvar.textContent = 'Enviar';
    dicaDestinatario.hidden = true;
    if (pacienteId) seletorPaciente.value = pacienteId;
    window.App.abrirModal('modal-notificacao');
  }

  function abrirEdicao(id) {
    const n = achar(id);
    if (!n) return;
    form.reset();
    document.getElementById('notificacao-id').value = n.id;
    document.getElementById('titulo-modal-notificacao').textContent = 'Corrigir notificação';
    botaoSalvar.textContent = 'Salvar correção';
    // o destinatário não muda depois de enviada: o seletor só mostra para quem foi
    seletorPaciente.innerHTML = '<option value="' + window.App.escaparHtml(n.paciente ? n.paciente.id : '') + '">' +
      window.App.escaparHtml(n.paciente ? n.paciente.nome : '—') + '</option>';
    seletorPaciente.disabled = true;
    dicaDestinatario.hidden = false;
    document.getElementById('notificacao-tipo').value = n.tipo;
    document.getElementById('notificacao-titulo').value = n.titulo;
    document.getElementById('notificacao-mensagem').value = n.mensagem;
    window.App.abrirModal('modal-notificacao');
  }

  document.getElementById('botao-nova-notificacao').addEventListener('click', function () {
    abrirNova(filtroPaciente.value);
  });

  document.getElementById('modal-notificacao').addEventListener('close', function () {
    form.reset();
    preencherSeletorDoFormulario();
  });

  form.addEventListener('submit', async function (evento) {
    evento.preventDefault();

    const id = document.getElementById('notificacao-id').value;
    const conteudo = {
      tipo: document.getElementById('notificacao-tipo').value,
      titulo: document.getElementById('notificacao-titulo').value.trim(),
      mensagem: document.getElementById('notificacao-mensagem').value.trim()
    };

    if (!conteudo.titulo || !conteudo.mensagem) {
      window.App.toast('Preencha o título e a mensagem.', 'erro');
      return;
    }
    if (!id && !seletorPaciente.value) {
      window.App.toast('Selecione o paciente que vai receber a notificação.', 'erro');
      return;
    }

    await window.App.executar(botaoSalvar, async function () {
      try {
        if (id) {
          await window.DB.Notificacoes.atualizar(id, conteudo);
          window.App.toast('Notificação corrigida.', 'sucesso');
        } else {
          await window.DB.Notificacoes.enviar(Object.assign({ pacienteId: seletorPaciente.value }, conteudo));
          window.App.toast('Notificação enviada.', 'sucesso');
        }
        window.App.fecharModal('modal-notificacao');
        lista.recarregar();
      } catch (erro) {
        window.App.tratarErro(erro, id ? 'Não foi possível corrigir a notificação.' : 'Não foi possível enviar a notificação.');
        if (erro && erro.status === 404 && id) {
          window.App.fecharModal('modal-notificacao');
          lista.recarregar();
        }
      }
    });
  });

  async function excluir(id, botao) {
    const n = achar(id);
    if (!n) return;
    if (!window.App.confirmarExclusao('Excluir a notificação "' + n.titulo + '"? Ela também some da lista do paciente.')) return;

    await window.App.executar(botao, async function () {
      try {
        await window.DB.Notificacoes.excluir(id);
        window.App.toast('Notificação excluída.', 'sucesso');
        lista.recarregar();
      } catch (erro) {
        window.App.tratarErro(erro, 'Não foi possível excluir a notificação.');
        if (erro && erro.status === 404) lista.recarregar();
      }
    });
  }

  // ---------- início ----------

  async function iniciar() {
    // ?paciente=ID filtra por um paciente; ?paciente=ID&novo=1 já abre o formulário (atalho da ficha do paciente)
    const parametros = new URLSearchParams(window.location.search);
    const pacienteDaUrl = parametros.get('paciente');
    const abrirFormulario = parametros.get('novo') === '1';

    try {
      pacientes = await window.DB.Pacientes.listarTodos();
      preencherFiltro();
      preencherSeletorDoFormulario();
    } catch (erro) {
      window.App.tratarErro(erro, 'Não foi possível carregar a lista de pacientes.');
    }

    // só aceita o paciente da URL se ele realmente é um dos seus (a lista vem do servidor, já filtrada)
    const pacienteValido = pacientes.some(function (p) { return p.id === pacienteDaUrl; }) ? pacienteDaUrl : '';
    if (pacienteValido) filtroPaciente.value = pacienteValido;

    lista.carregar(1);
    if (abrirFormulario) abrirNova(pacienteValido);
  }

  iniciar();
})();
