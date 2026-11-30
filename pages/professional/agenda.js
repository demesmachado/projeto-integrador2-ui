/* agenda.js (professional) — /agenda: horários, solicitações, confirmação e registro clínico da consulta */
(function () {
  const sessao = window.App.protegerPagina(['profissional']);
  if (!sessao) return;

  const COLUNAS = 5;
  const POR_PAGINA = 10;

  const corpo = document.getElementById('corpo-tabela-agenda');
  const campoBusca = document.getElementById('filtro-busca');
  const campoStatus = document.getElementById('filtro-status');
  const campoDe = document.getElementById('filtro-de');
  const campoAte = document.getElementById('filtro-ate');

  let itensDaPagina = [];

  function filtrosAtuais() {
    return {
      busca: campoBusca.value.trim(),
      status: campoStatus.value,
      de: campoDe.value,
      ate: campoAte.value
    };
  }

  const lista = window.App.criarListaPaginada({
    referencia: document.querySelector('main .wrapper-tabela'),
    buscar: function (pagina) {
      return window.DB.Agenda.listar(Object.assign({ pagina: pagina, limite: POR_PAGINA }, filtrosAtuais()));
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

  function botao(acao, id, rotulo, classe) {
    return '<button type="button" class="botao ' + classe + ' botao-pequeno" data-acao="' + acao + '" data-id="' + window.App.escaparHtml(id) + '">' + rotulo + '</button>';
  }

  function acoesDoHorario(item) {
    switch (item.status) {
      case 'solicitada':
        return botao('confirmar', item.id, 'Confirmar', 'botao-primario') + botao('recusar', item.id, 'Recusar', 'botao-contorno');
      case 'confirmada':
        return botao('registrar', item.id, 'Registrar consulta', 'botao-primario') + botao('cancelar', item.id, 'Cancelar', 'botao-contorno');
      case 'realizada':
        return botao('ver', item.id, 'Ver dados', 'botao-contorno');
      default:
        // disponível, recusada e cancelada: nada clínico nem em andamento — pode sair da agenda
        return botao('excluir', item.id, 'Excluir', 'botao-perigo');
    }
  }

  function renderizar(resposta) {
    itensDaPagina = resposta.itens;
    if (itensDaPagina.length === 0) {
      const filtros = filtrosAtuais();
      const filtrando = Object.keys(filtros).some(function (chave) { return filtros[chave]; });
      corpo.innerHTML = '<tr><td colspan="' + COLUNAS + '" class="tabela-vazia">' +
        (filtrando ? 'Nenhum horário encontrado com esses filtros.' : 'Sua agenda está vazia. Clique em "Novo horário" para começar.') + '</td></tr>';
      return;
    }

    corpo.innerHTML = itensDaPagina
      .map(function (item) {
        const paciente = item.paciente
          ? '<a href="paciente-detalhe.html?id=' + encodeURIComponent(item.paciente.id) + '">' + window.App.escaparHtml(item.paciente.nome) + '</a>'
          : '<span class="texto-fraco">—</span>';
        return (
          '<tr>' +
          '<td>' + window.App.formatarData(item.data) + '</td>' +
          '<td>' + window.App.escaparHtml(item.hora) + '</td>' +
          '<td>' + paciente + '</td>' +
          '<td>' + window.App.etiquetaStatusAgenda(item.status) + '</td>' +
          '<td class="grupo-botoes">' + acoesDoHorario(item) + '</td>' +
          '</tr>'
        );
      })
      .join('');
  }

  function achar(id) {
    return itensDaPagina.find(function (item) { return item.id === id; });
  }

  function descricaoDoHorario(item) {
    return window.App.formatarData(item.data) + ' às ' + item.hora + (item.paciente ? ' (' + item.paciente.nome + ')' : '');
  }

  /** Conflito/inexistente = a linha na tela ficou velha (outra ação chegou antes): recarrega para refletir a situação real. */
  function aoFalharNaAcao(erro, mensagemPadrao) {
    window.App.tratarErro(erro, mensagemPadrao);
    if (erro && (erro.status === 409 || erro.status === 404)) lista.recarregar();
  }

  // ---------- ações da linha (confirmar, recusar, cancelar, excluir, registrar, ver) ----------

  corpo.addEventListener('click', function (evento) {
    const alvo = evento.target.closest('[data-acao]');
    if (!alvo || alvo.disabled) return;
    const item = achar(alvo.dataset.id);
    if (!item) return;

    switch (alvo.dataset.acao) {
      case 'confirmar':
        executarTransicao(alvo, item, 'confirmar', 'Confirmar a consulta de ' + descricaoDoHorario(item) + '?', 'Consulta confirmada.');
        break;
      case 'recusar':
        executarTransicao(alvo, item, 'recusar', 'Recusar a solicitação de ' + descricaoDoHorario(item) + '? O horário ficará como recusado.', 'Solicitação recusada.');
        break;
      case 'cancelar':
        executarTransicao(alvo, item, 'cancelar', 'Cancelar a consulta confirmada de ' + descricaoDoHorario(item) + '?', 'Consulta cancelada.');
        break;
      case 'excluir':
        excluirHorario(alvo, item);
        break;
      case 'registrar':
        abrirRegistro(item);
        break;
      case 'ver':
        verDados(alvo, item);
        break;
    }
  });

  async function executarTransicao(botaoClicado, item, acao, pergunta, sucesso) {
    if (!window.App.confirmarAcao(pergunta)) return;
    await window.App.executar(botaoClicado, async function () {
      try {
        await window.DB.Agenda[acao](item.id);
        window.App.toast(sucesso, 'sucesso');
        lista.recarregar();
      } catch (erro) {
        aoFalharNaAcao(erro, 'Não foi possível atualizar o horário.');
      }
    });
  }

  async function excluirHorario(botaoClicado, item) {
    if (!window.App.confirmarExclusao('Excluir o horário de ' + window.App.formatarData(item.data) + ' às ' + item.hora + '?')) return;
    await window.App.executar(botaoClicado, async function () {
      try {
        await window.DB.Agenda.excluir(item.id);
        window.App.toast('Horário excluído.', 'sucesso');
        lista.recarregar();
      } catch (erro) {
        aoFalharNaAcao(erro, 'Não foi possível excluir o horário.');
      }
    });
  }

  // ---------- filtros ----------

  campoBusca.addEventListener('input', window.App.debounce(function () {
    lista.voltarAoInicio();
  }, 350));

  function aoMudarFiltroDeData() {
    if (campoDe.value && campoAte.value && campoDe.value > campoAte.value) {
      window.App.toast('A data inicial não pode ser depois da data final.', 'erro');
      return;
    }
    lista.voltarAoInicio();
  }

  campoStatus.addEventListener('change', function () { lista.voltarAoInicio(); });
  campoDe.addEventListener('change', aoMudarFiltroDeData);
  campoAte.addEventListener('change', aoMudarFiltroDeData);

  document.getElementById('botao-limpar-filtros').addEventListener('click', function () {
    campoBusca.value = '';
    campoStatus.value = '';
    campoDe.value = '';
    campoAte.value = '';
    lista.voltarAoInicio();
  });

  // ---------- novo horário ----------

  const formHorario = document.getElementById('formulario-horario');

  document.getElementById('botao-novo-horario').addEventListener('click', function () {
    formHorario.reset();
    document.getElementById('horario-data').min = window.App.hojeISO();
    window.App.abrirModal('modal-horario');
  });

  formHorario.addEventListener('submit', async function (evento) {
    evento.preventDefault();
    const dados = {
      data: document.getElementById('horario-data').value,
      hora: document.getElementById('horario-hora').value
    };
    if (!dados.data || !dados.hora) {
      window.App.toast('Informe a data e a hora do horário.', 'erro');
      return;
    }

    await window.App.executar(document.getElementById('botao-salvar-horario'), async function () {
      try {
        await window.DB.Agenda.criarHorario(dados);
        window.App.fecharModal('modal-horario');
        window.App.toast('Horário criado.', 'sucesso');
        lista.recarregar();
      } catch (erro) {
        window.App.tratarErro(erro, 'Não foi possível criar o horário.');
      }
    });
  });

  // ---------- registrar a consulta (dados clínicos) ----------

  const formRegistro = document.getElementById('formulario-registro');
  const campoPeso = document.getElementById('registro-peso');
  const campoAltura = document.getElementById('registro-altura');
  const saidaImc = document.getElementById('registro-imc');

  const formatarNumero = window.App.formatarNumero;

  /** Só uma prévia: o IMC oficial é calculado e gravado pelo servidor. */
  function atualizarPreviaImc() {
    const imc = window.App.calcularImc(campoPeso.value, campoAltura.value);
    saidaImc.textContent = imc === null ? '—' : formatarNumero(imc) + ' kg/m² · ' + window.App.classificarImc(imc);
  }

  campoPeso.addEventListener('input', atualizarPreviaImc);
  campoAltura.addEventListener('input', atualizarPreviaImc);

  function abrirRegistro(item) {
    formRegistro.reset();
    document.getElementById('registro-id').value = item.id;
    document.getElementById('registro-resumo').textContent = 'Consulta de ' + descricaoDoHorario(item);
    atualizarPreviaImc();
    window.App.abrirModal('modal-registro');
  }

  /** Lê um número opcional; vazio = não informado (undefined). Fora da faixa lança um erro com texto amigável. */
  function lerNumero(idCampo, rotulo, minimo, maximo, inteiro) {
    const bruto = document.getElementById(idCampo).value.trim();
    if (bruto === '') return undefined;
    const numero = Number(bruto.replace(',', '.'));
    if (!isFinite(numero) || numero < minimo || numero > maximo || (inteiro && !Number.isInteger(numero))) {
      throw new Error(rotulo + ' deve ser um número' + (inteiro ? ' inteiro' : '') + ' entre ' + formatarNumero(minimo) + ' e ' + formatarNumero(maximo) + '.');
    }
    return numero;
  }

  function lerTexto(idCampo) {
    const valor = document.getElementById(idCampo).value.trim();
    return valor === '' ? undefined : valor;
  }

  function lerDadosClinicos() {
    const dados = {
      peso: lerNumero('registro-peso', 'O peso', 1, 500),
      altura: lerNumero('registro-altura', 'A altura (em metros)', 0.3, 2.8),
      pressaoArterial: lerTexto('registro-pressao'),
      frequenciaCardiaca: lerNumero('registro-fc', 'A frequência cardíaca', 20, 300, true),
      glicemia: lerNumero('registro-glicemia', 'A glicemia', 10, 1500),
      habitosSono: lerTexto('registro-sono'),
      atividadeFisica: lerTexto('registro-atividade'),
      alimentacao: lerTexto('registro-alimentacao'),
      observacoes: lerTexto('registro-observacoes')
    };

    if (dados.pressaoArterial !== undefined) {
      const pressao = dados.pressaoArterial.replace(/\s+/g, '');
      const partes = /^(\d{2,3})\/(\d{2,3})$/.exec(pressao);
      if (!partes || Number(partes[1]) <= Number(partes[2])) {
        throw new Error('Informe a pressão arterial no formato 120/80 (sistólica maior que a diastólica).');
      }
      dados.pressaoArterial = pressao;
    }

    // o IMC não vai no corpo: o servidor calcula a partir de peso e altura
    Object.keys(dados).forEach(function (chave) {
      if (dados[chave] === undefined) delete dados[chave];
    });
    return dados;
  }

  formRegistro.addEventListener('submit', async function (evento) {
    evento.preventDefault();

    let dados;
    try {
      dados = lerDadosClinicos();
    } catch (erro) {
      window.App.toast(erro.message, 'erro');
      return;
    }

    if (Object.keys(dados).length === 0 &&
        !window.App.confirmarAcao('Nenhum dado clínico foi preenchido. Registrar a consulta como realizada mesmo assim?')) {
      return;
    }

    const id = document.getElementById('registro-id').value;
    await window.App.executar(document.getElementById('botao-salvar-registro'), async function () {
      try {
        await window.DB.Agenda.registrar(id, dados);
        window.App.fecharModal('modal-registro');
        window.App.toast('Consulta registrada.', 'sucesso');
        lista.recarregar();
      } catch (erro) {
        if (erro && (erro.status === 409 || erro.status === 404)) window.App.fecharModal('modal-registro');
        aoFalharNaAcao(erro, 'Não foi possível registrar a consulta.');
      }
    });
  });

  // ---------- ver os dados de uma consulta realizada ----------

  function desenharDetalhe(consulta) {
    document.getElementById('detalhe-conteudo').innerHTML =
      '<p class="resumo-consulta">' + window.App.escaparHtml(descricaoDoHorario(consulta)) + '</p>' +
      window.App.htmlDadosClinicos(consulta.dadosClinicos);
  }

  async function verDados(botaoClicado, item) {
    await window.App.executar(botaoClicado, async function () {
      try {
        // a listagem não traz dados clínicos: o detalhe (decifrado pelo servidor) vem de GET /agenda/:id
        const consulta = await window.DB.Agenda.obter(item.id);
        desenharDetalhe(consulta);
        window.App.abrirModal('modal-detalhe');
      } catch (erro) {
        aoFalharNaAcao(erro, 'Não foi possível carregar os dados da consulta.');
      }
    });
  }

  lista.carregar(1);
})();
