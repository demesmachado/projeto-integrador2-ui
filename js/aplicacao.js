/**
 * aplicacao.js — camada de aplicação: sessão/guarda de rotas, layout (topbar + sidebar), toasts, modais,
 * tratamento de erros da API, paginação e formatação, usados em todas as páginas.
 */
(function (window) {
  'use strict';

  const NAV = {
    superadmin: {
      titulo: 'Super Administração',
      itens: [
        { href: 'dashboard.html', label: 'Painel', icone: '📊' },
        { href: 'organizacoes.html', label: 'Organizações', icone: '🏥' }
      ]
    },
    admin: {
      titulo: 'Administração',
      itens: [
        { href: 'dashboard.html', label: 'Painel', icone: '📊' },
        { href: 'profissionais.html', label: 'Profissionais', icone: '🩺' },
        { href: 'pacientes.html', label: 'Pacientes', icone: '🧑‍🤝‍🧑' }
      ]
    },
    profissional: {
      titulo: 'Área do Profissional',
      itens: [
        { href: 'dashboard.html', label: 'Painel', icone: '📊' },
        { href: 'agenda.html', label: 'Agenda', icone: '🗓️' },
        { href: 'pacientes.html', label: 'Pacientes', icone: '🧑‍🤝‍🧑' },
        { href: 'notificacoes.html', label: 'Notificações', icone: '🔔' },
        { href: 'conteudos.html', label: 'Conteúdos', icone: '🎬' }
      ]
    },
    paciente: {
      titulo: 'Minha Saúde',
      itens: [
        { href: 'dashboard.html', label: 'Painel', icone: '📊' },
        { href: 'agenda.html', label: 'Agenda', icone: '🗓️' },
        { href: 'historico.html', label: 'Histórico', icone: '📖' },
        { href: 'conteudos.html', label: 'Conteúdos', icone: '🎬' },
        { href: 'notificacoes.html', label: 'Notificações', icone: '🔔' }
      ]
    }
  };

  const RAIZ = '../../';
  const CHAVE_AVISO_SENHA = 'sd_aviso_senha_dispensado';

  // ---------- sessão e navegação ----------

  function protegerPagina(papeisPermitidos) {
    const sessao = window.DB.Sessao.obter();
    if (!sessao || papeisPermitidos.indexOf(sessao.papel) === -1) {
      window.location.href = RAIZ + 'index.html';
      return null;
    }
    window.DB.aoSessaoExpirar = tratarSessaoExpirada;
    montarLayout(sessao);
    if (sessao.papel !== 'superadmin') montarDialogoAlterarSenha();
    iniciarModais();
    montarAvisoSenhaTemporaria(sessao);
    return sessao;
  }

  let sessaoExpirando = false;

  /** O servidor recusou o token (expirou, foi revogado ou a conta foi removida): volta para o login com um recado. */
  function tratarSessaoExpirada() {
    if (sessaoExpirando) return;
    sessaoExpirando = true;
    try {
      window.sessionStorage.setItem(window.DB.CHAVES.avisoLogin, 'Sua sessão expirou ou foi encerrada. Entre novamente.');
    } catch (e) {
      /* sem recado: só volta para o login */
    }
    window.location.href = RAIZ + 'index.html';
  }

  function iniciarModais() {
    document.querySelectorAll('[data-abrir]').forEach(function (botao) {
      botao.addEventListener('click', function () {
        abrirModal(botao.dataset.abrir);
      });
    });
    document.querySelectorAll('[data-fechar]').forEach(function (botao) {
      botao.addEventListener('click', function () {
        fecharModal(botao.dataset.fechar);
      });
    });
  }

  async function logout() {
    try {
      await window.DB.Auth.sair(); // o servidor invalida o token (logout em todos os dispositivos)
    } catch (erro) {
      /* mesmo sem resposta do servidor, a sessão local é encerrada */
    }
    window.DB.Sessao.encerrar();
    window.location.href = RAIZ + 'index.html';
  }

  function caminhoDashboard(papel) {
    const mapa = {
      superadmin: 'pages/superadmin/dashboard.html',
      admin: 'pages/admin/dashboard.html',
      profissional: 'pages/professional/dashboard.html',
      paciente: 'pages/patient/dashboard.html'
    };
    return mapa[papel] || 'index.html';
  }

  function montarLayout(sessao) {
    const config = NAV[sessao.papel];
    const paginaAtual = window.location.pathname.split('/').pop();

    const topbar = document.getElementById('topbar');
    if (topbar) {
      topbar.innerHTML =
        '<button type="button" class="botao-menu" id="botao-alternar-menu" aria-label="Abrir menu">☰</button>' +
        '<div class="marca"><span class="marca-ponto"></span>Saúde Digital</div>' +
        '<div class="topbar-usuario">' +
        '<span class="topbar-usuario-nome">' + escaparHtml(sessao.nome) + '</span>' +
        '<span class="etiqueta etiqueta-papel">' + rotuloPapel(sessao.papel) + '</span>' +
        '<button type="button" class="botao botao-fantasma" id="botao-sair">Sair</button>' +
        '</div>';
      document.getElementById('botao-sair').addEventListener('click', logout);
      document.getElementById('botao-alternar-menu').addEventListener('click', function () {
        alternarMenuLateral();
      });
    }

    let backdrop = document.getElementById('sidebar-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'sidebar-backdrop';
      backdrop.className = 'sidebar-backdrop';
      document.body.appendChild(backdrop);
      backdrop.addEventListener('click', fecharMenuLateral);
    }

    const sidebar = document.getElementById('sidebar');
    if (sidebar && config) {
      let html = '<div class="sidebar-titulo">' + config.titulo + '</div><ul class="sidebar-lista">';
      config.itens.forEach(function (item) {
        const ativo = item.href === paginaAtual ? ' ativo' : '';
        html += '<li><a class="sidebar-link' + ativo + '" href="' + item.href + '">' +
          '<span class="sidebar-icone">' + item.icone + '</span>' + item.label + '</a></li>';
      });
      if (sessao.papel !== 'superadmin') {
        html += '<li class="sidebar-separador"><button type="button" class="sidebar-link" id="link-alterar-senha">' +
          '<span class="sidebar-icone">🔑</span>Alterar senha</button></li>';
      }
      html += '</ul>';
      sidebar.innerHTML = html;

      const linkSenha = document.getElementById('link-alterar-senha');
      if (linkSenha) {
        linkSenha.addEventListener('click', function () {
          fecharMenuLateral();
          abrirModal('modal-alterar-senha');
        });
      }
    }
  }

  function alternarMenuLateral() {
    document.getElementById('sidebar').classList.toggle('sidebar-aberta');
    document.getElementById('sidebar-backdrop').classList.toggle('sidebar-backdrop-visivel');
    document.body.classList.toggle('sem-scroll');
  }

  function fecharMenuLateral() {
    document.getElementById('sidebar').classList.remove('sidebar-aberta');
    document.getElementById('sidebar-backdrop').classList.remove('sidebar-backdrop-visivel');
    document.body.classList.remove('sem-scroll');
  }

  function rotuloPapel(papel) {
    return {
      superadmin: 'Super Admin',
      admin: 'Administrador',
      profissional: 'Profissional',
      paciente: 'Paciente'
    }[papel] || papel;
  }

  // ---------- senha: troca pelo próprio usuário e aviso de senha temporária ----------

  function montarAvisoSenhaTemporaria(sessao) {
    if (!sessao.senhaTemporaria) return;
    try {
      if (window.sessionStorage.getItem(CHAVE_AVISO_SENHA)) return;
    } catch (e) {
      /* sem armazenamento: mostra o aviso mesmo assim */
    }
    const principal = document.querySelector('main.conteudo');
    if (!principal) return;

    const aviso = document.createElement('div');
    aviso.className = 'aviso-topo';
    aviso.id = 'aviso-senha-temporaria';
    aviso.innerHTML =
      '<span>🔑 Você está usando a <strong>senha temporária</strong> gerada no cadastro. Defina uma senha só sua para proteger seus dados.</span>' +
      '<span class="grupo-botoes">' +
      '<button type="button" class="botao botao-primario botao-pequeno" data-acao="alterar">Alterar senha</button>' +
      '<button type="button" class="botao botao-fantasma botao-pequeno" data-acao="depois">Depois</button>' +
      '</span>';
    principal.insertBefore(aviso, principal.firstChild);

    aviso.addEventListener('click', function (evento) {
      const acao = evento.target.closest('[data-acao]');
      if (!acao) return;
      if (acao.dataset.acao === 'alterar') {
        abrirModal('modal-alterar-senha');
      } else {
        try {
          window.sessionStorage.setItem(CHAVE_AVISO_SENHA, '1');
        } catch (e) {
          /* só não lembra da escolha */
        }
        aviso.remove();
      }
    });
  }

  function montarDialogoAlterarSenha() {
    if (document.getElementById('modal-alterar-senha')) return;
    const dialogo = document.createElement('dialog');
    dialogo.className = 'modal';
    dialogo.id = 'modal-alterar-senha';
    dialogo.innerHTML =
      '<form method="dialog" id="formulario-alterar-senha" novalidate>' +
      '<div class="modal-cabecalho"><h2>Alterar senha</h2>' +
      '<button type="button" class="modal-fechar" data-fechar="modal-alterar-senha" aria-label="Fechar">✕</button></div>' +
      '<div class="modal-corpo">' +
      '<div class="campo"><label for="senha-atual">Senha atual</label>' +
      '<input type="password" id="senha-atual" autocomplete="current-password" required /></div>' +
      '<div class="campo"><label for="senha-nova">Nova senha</label>' +
      '<input type="password" id="senha-nova" autocomplete="new-password" required />' +
      '<p class="dica">Mínimo de 8 caracteres.</p></div>' +
      '<div class="campo"><label for="senha-confirmar">Confirmar a nova senha</label>' +
      '<input type="password" id="senha-confirmar" autocomplete="new-password" required /></div>' +
      '<p class="mensagem-erro" id="erro-alterar-senha" hidden></p>' +
      '</div>' +
      '<div class="modal-rodape">' +
      '<button type="button" class="botao botao-fantasma" data-fechar="modal-alterar-senha">Cancelar</button>' +
      '<button type="submit" class="botao botao-primario" id="botao-salvar-senha">Salvar nova senha</button>' +
      '</div></form>';
    document.body.appendChild(dialogo);

    const form = dialogo.querySelector('form');
    const campoErro = dialogo.querySelector('#erro-alterar-senha');

    dialogo.addEventListener('close', function () {
      form.reset();
      campoErro.hidden = true;
    });

    form.addEventListener('submit', async function (evento) {
      evento.preventDefault();
      campoErro.hidden = true;
      const senhaAtual = dialogo.querySelector('#senha-atual').value;
      const novaSenha = dialogo.querySelector('#senha-nova').value;
      const confirmacao = dialogo.querySelector('#senha-confirmar').value;

      let problema = '';
      if (!senhaAtual) problema = 'Informe a senha atual.';
      else if (novaSenha.length < 8) problema = 'A nova senha deve ter ao menos 8 caracteres.';
      else if (new TextEncoder().encode(novaSenha).length > 72) problema = 'A nova senha deve ter no máximo 72 bytes.';
      else if (novaSenha !== confirmacao) problema = 'A confirmação não confere com a nova senha.';
      else if (novaSenha === senhaAtual) problema = 'A nova senha deve ser diferente da atual.';
      if (problema) {
        campoErro.textContent = problema;
        campoErro.hidden = false;
        return;
      }

      await executar(dialogo.querySelector('#botao-salvar-senha'), async function () {
        try {
          const resposta = await window.DB.Auth.alterarSenha({ senhaAtual: senhaAtual, novaSenha: novaSenha });
          window.DB.Sessao.definir(resposta); // o servidor devolve uma sessão nova: as antigas foram encerradas
          const aviso = document.getElementById('aviso-senha-temporaria');
          if (aviso) aviso.remove();
          fecharModal('modal-alterar-senha');
          toast('Senha alterada com sucesso.', 'sucesso');
        } catch (erro) {
          campoErro.textContent = mensagemErro(erro, 'Não foi possível alterar a senha.');
          campoErro.hidden = false;
        }
      });
    });
  }

  /** Mostra uma senha gerada pelo servidor (exibida uma única vez). */
  function mostrarSenhaGerada(opcoes) {
    let dialogo = document.getElementById('modal-senha-gerada');
    if (!dialogo) {
      dialogo = document.createElement('dialog');
      dialogo.className = 'modal';
      dialogo.id = 'modal-senha-gerada';
      dialogo.innerHTML =
        '<div class="modal-cabecalho"><h2 data-titulo></h2>' +
        '<button type="button" class="modal-fechar" data-fechar-senha aria-label="Fechar">✕</button></div>' +
        '<div class="modal-corpo">' +
        '<p data-descricao></p>' +
        '<div class="senha-gerada-caixa">Senha de acesso: <strong data-senha></strong>' +
        '<br><span class="texto-fraco">Anote e repasse à pessoa — ela não será exibida novamente.</span></div>' +
        '</div>' +
        '<div class="modal-rodape">' +
        '<button type="button" class="botao botao-contorno" data-copiar>Copiar senha</button>' +
        '<button type="button" class="botao botao-primario" data-fechar-senha>Concluir</button>' +
        '</div>';
      document.body.appendChild(dialogo);
      dialogo.querySelectorAll('[data-fechar-senha]').forEach(function (botao) {
        botao.addEventListener('click', function () {
          dialogo.close();
        });
      });
      dialogo.querySelector('[data-copiar]').addEventListener('click', async function () {
        try {
          await window.navigator.clipboard.writeText(dialogo.querySelector('[data-senha]').textContent);
          toast('Senha copiada.', 'sucesso');
        } catch (e) {
          toast('Não foi possível copiar automaticamente. Selecione e copie a senha manualmente.', 'info');
        }
      });
    }
    dialogo.querySelector('[data-titulo]').textContent = opcoes.titulo;
    dialogo.querySelector('[data-descricao]').textContent = opcoes.descricao;
    dialogo.querySelector('[data-senha]').textContent = opcoes.senha;
    dialogo.showModal();
  }

  const ALFABETO_SENHA = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  /** Senha aleatória (sem caracteres ambíguos como 0/O e 1/l), gerada no navegador com crypto.getRandomValues. */
  function gerarSenhaAleatoria(tamanho) {
    const n = tamanho || 10;
    const bytes = new Uint8Array(n);
    window.crypto.getRandomValues(bytes);
    let senha = '';
    for (let i = 0; i < n; i += 1) senha += ALFABETO_SENHA[bytes[i] % ALFABETO_SENHA.length];
    return senha;
  }

  // ---------- toasts ----------

  function garantirToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    return container;
  }

  function toast(mensagem, tipo) {
    const container = garantirToastContainer();
    const el = document.createElement('div');
    el.className = 'toast toast-' + (tipo || 'info');
    el.textContent = mensagem;
    container.appendChild(el);
    requestAnimationFrame(function () {
      el.classList.add('toast-visivel');
    });
    setTimeout(function () {
      el.classList.remove('toast-visivel');
      setTimeout(function () {
        el.remove();
      }, 300);
    }, tipo === 'erro' ? 6000 : 3800);
  }

  // ---------- erros da API ----------

  /** Texto amigável para um erro da API: junta a mensagem com o que cada campo inválido diz. */
  function mensagemErro(erro, padrao) {
    if (!erro) return padrao || 'Algo deu errado.';
    if (erro.detalhes && erro.detalhes.length > 0) {
      return erro.detalhes
        .slice(0, 3)
        .map(function (d) {
          const campo = String(d.campo || '').split('.').pop();
          return campo ? campo + ': ' + d.mensagem : d.mensagem;
        })
        .join(' · ');
    }
    return erro.message || padrao || 'Algo deu errado.';
  }

  /** Mostra o erro num toast (e no console, para depuração). */
  function tratarErro(erro, padrao) {
    if (window.console) console.error(erro);
    toast(mensagemErro(erro, padrao), 'erro');
  }

  /** Desabilita o botão enquanto a ação roda (evita clique duplo) e o reabilita no fim, dê certo ou não. */
  async function executar(botao, funcao) {
    if (botao) {
      botao.disabled = true;
      botao.classList.add('botao-carregando');
    }
    try {
      return await funcao();
    } finally {
      if (botao) {
        botao.disabled = false;
        botao.classList.remove('botao-carregando');
      }
    }
  }

  function debounce(funcao, esperaMs) {
    let temporizador = null;
    return function () {
      const argumentos = arguments;
      clearTimeout(temporizador);
      temporizador = setTimeout(function () {
        funcao.apply(null, argumentos);
      }, esperaMs);
    };
  }

  function htmlErroCarregamento(erro) {
    return '<span>Não foi possível carregar os dados. ' + escaparHtml(mensagemErro(erro)) + '</span> ' +
      '<button type="button" class="botao botao-contorno botao-pequeno" data-tentar-novamente>Tentar novamente</button>';
  }

  function ligarTentarNovamente(elemento, aoTentar) {
    const botao = elemento.querySelector('[data-tentar-novamente]');
    if (botao && aoTentar) botao.addEventListener('click', aoTentar);
  }

  function carregandoEmTabela(corpo, colunas) {
    corpo.innerHTML = '<tr><td colspan="' + colunas + '" class="tabela-vazia">Carregando...</td></tr>';
  }

  function erroEmTabela(corpo, colunas, erro, aoTentar) {
    corpo.innerHTML = '<tr><td colspan="' + colunas + '" class="tabela-vazia">' + htmlErroCarregamento(erro) + '</td></tr>';
    ligarTentarNovamente(corpo, aoTentar);
  }

  function erroEmBloco(elemento, erro, aoTentar) {
    elemento.innerHTML = '<div class="vazio">' + htmlErroCarregamento(erro) + '</div>';
    ligarTentarNovamente(elemento, aoTentar);
  }

  // ---------- paginação ----------

  /** Cria a barra "‹ Anterior · página X de Y · Próxima ›" logo depois do elemento de referência. */
  function criarPaginacao(referencia, aoMudarDePagina) {
    const nav = document.createElement('nav');
    nav.className = 'paginacao';
    nav.hidden = true;
    nav.setAttribute('aria-label', 'Paginação');
    referencia.insertAdjacentElement('afterend', nav);

    let atual = { pagina: 1, totalPaginas: 1 };

    nav.addEventListener('click', function (evento) {
      const botao = evento.target.closest('[data-ir]');
      if (!botao || botao.disabled) return;
      aoMudarDePagina(botao.dataset.ir === 'anterior' ? atual.pagina - 1 : atual.pagina + 1);
    });

    return {
      atualizar: function (resposta) {
        atual = resposta;
        nav.hidden = resposta.totalPaginas <= 1;
        const inicio = (resposta.pagina - 1) * resposta.limite + 1;
        const fim = Math.min(resposta.total, resposta.pagina * resposta.limite);
        nav.innerHTML =
          '<span class="paginacao-info">' + inicio + '–' + fim + ' de ' + resposta.total + '</span>' +
          '<div class="paginacao-botoes">' +
          '<button type="button" class="botao botao-contorno botao-pequeno" data-ir="anterior"' + (resposta.pagina <= 1 ? ' disabled' : '') + '>‹ Anterior</button>' +
          '<span class="paginacao-pagina">Página ' + resposta.pagina + ' de ' + resposta.totalPaginas + '</span>' +
          '<button type="button" class="botao botao-contorno botao-pequeno" data-ir="proxima"' + (resposta.pagina >= resposta.totalPaginas ? ' disabled' : '') + '>Próxima ›</button>' +
          '</div>';
      }
    };
  }

  /**
   * Controlador de uma lista paginada vinda da API.
   *  - buscar(pagina): devolve a resposta paginada ({ itens, total, pagina, limite, totalPaginas })
   *  - aoCarregar(resposta): desenha a página
   *  - aoIniciar(): opcional, mostra "Carregando..."
   *  - aoFalhar(erro): opcional (padrão: toast)
   *  - referencia: elemento depois do qual a barra de páginas é criada
   * Ignora respostas antigas (digitação rápida na busca) e volta uma página se a atual ficou vazia (ex.: excluiu o último item).
   */
  function criarListaPaginada(opcoes) {
    let pagina = 1;
    let ultimaRequisicao = 0;
    const barra = opcoes.referencia ? criarPaginacao(opcoes.referencia, carregar) : null;

    async function carregar(destino) {
      const minha = ++ultimaRequisicao;
      const alvo = destino || pagina;
      if (opcoes.aoIniciar) opcoes.aoIniciar();
      try {
        const resposta = await opcoes.buscar(alvo);
        if (minha !== ultimaRequisicao) return;
        if (resposta.itens.length === 0 && resposta.total > 0 && alvo > 1) {
          await carregar(resposta.totalPaginas);
          return;
        }
        pagina = resposta.pagina;
        opcoes.aoCarregar(resposta);
        if (barra) barra.atualizar(resposta);
      } catch (erro) {
        if (minha !== ultimaRequisicao) return;
        if (barra) barra.atualizar({ pagina: 1, totalPaginas: 1, total: 0, limite: 1 });
        if (opcoes.aoFalhar) opcoes.aoFalhar(erro);
        else tratarErro(erro);
      }
    }

    return {
      carregar: carregar,
      recarregar: function () {
        return carregar(pagina);
      },
      voltarAoInicio: function () {
        return carregar(1);
      }
    };
  }

  // ---------- modais (usa <dialog> nativo) ----------

  function abrirModal(id) {
    const dialogo = document.getElementById(id);
    if (dialogo && typeof dialogo.showModal === 'function' && !dialogo.open) dialogo.showModal();
  }

  function fecharModal(id) {
    const dialogo = document.getElementById(id);
    if (dialogo && typeof dialogo.close === 'function') dialogo.close();
  }

  function confirmarExclusao(mensagem) {
    return window.confirm(mensagem || 'Tem certeza que deseja excluir este registro? Essa ação não pode ser desfeita.');
  }

  function confirmarAcao(mensagem) {
    return window.confirm(mensagem);
  }

  // ---------- formatação ----------

  /** Escapa para HTML, inclusive aspas: seguro tanto em texto quanto dentro de atributos (href, value...). */
  function escaparHtml(texto) {
    return String(texto === undefined || texto === null ? '' : texto)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Só devolve links http(s): um `javascript:` vindo do servidor nunca vira link clicável. */
  function urlSegura(url) {
    if (!url) return '';
    try {
      const analisada = new URL(url);
      return analisada.protocol === 'http:' || analisada.protocol === 'https:' ? analisada.href : '';
    } catch (e) {
      return '';
    }
  }

  function formatarData(isoData) {
    if (!isoData) return '—';
    const partes = isoData.split('-');
    if (partes.length !== 3) return isoData;
    return partes[2] + '/' + partes[1] + '/' + partes[0];
  }

  function formatarDataHora(isoDataHora) {
    if (!isoDataHora) return '—';
    const data = new Date(isoDataHora);
    if (isNaN(data.getTime())) return isoDataHora;
    const dia = String(data.getDate()).padStart(2, '0');
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const ano = data.getFullYear();
    const hora = String(data.getHours()).padStart(2, '0');
    const min = String(data.getMinutes()).padStart(2, '0');
    return dia + '/' + mes + '/' + ano + ' ' + hora + ':' + min;
  }

  /** Data de hoje (no relógio do navegador) como AAAA-MM-DD. */
  function hojeISO() {
    const hoje = new Date();
    return hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0');
  }

  /** Só para a pré-visualização no formulário de consulta: o valor oficial do IMC é calculado pelo servidor. */
  function calcularImc(pesoKg, alturaM) {
    const peso = parseFloat(String(pesoKg).replace(',', '.'));
    const altura = parseFloat(String(alturaM).replace(',', '.'));
    if (!peso || !altura) return null;
    const imc = peso / (altura * altura);
    return Math.round(imc * 10) / 10;
  }

  function classificarImc(imc) {
    if (imc === null || imc === undefined || isNaN(imc)) return null;
    if (imc < 18.5) return 'Abaixo do peso';
    if (imc < 25) return 'Peso normal';
    if (imc < 30) return 'Sobrepeso';
    return 'Obesidade';
  }

  const STATUS_AGENDA = {
    disponivel: { rotulo: 'Disponível', classe: 'etiqueta-cinza' },
    solicitada: { rotulo: 'Aguardando confirmação', classe: 'etiqueta-amarela' },
    confirmada: { rotulo: 'Confirmada', classe: 'etiqueta-azul' },
    recusada: { rotulo: 'Recusada', classe: 'etiqueta-vermelha' },
    realizada: { rotulo: 'Realizada', classe: 'etiqueta-verde' },
    cancelada: { rotulo: 'Cancelada', classe: 'etiqueta-cinza' }
  };

  const TIPOS_NOTIFICACAO = {
    medicamento: { rotulo: 'Medicamento', icone: '💊', classe: 'etiqueta-verde' },
    consulta: { rotulo: 'Aviso de consulta', icone: '🗓️', classe: 'etiqueta-azul' },
    bemEstar: { rotulo: 'Bem-estar', icone: '💚', classe: 'etiqueta-amarela' }
  };

  function infoTipoNotificacao(tipo) {
    return TIPOS_NOTIFICACAO[tipo] || { rotulo: tipo, icone: '🔔', classe: 'etiqueta-cinza' };
  }

  const TIPOS_CONTEUDO = {
    documentario: { rotulo: 'Documentário', icone: '🎬' },
    curso: { rotulo: 'Curso', icone: '🎓' },
    livro: { rotulo: 'Livro', icone: '📖' },
    artigo: { rotulo: 'Artigo', icone: '📰' }
  };

  function infoTipoConteudo(tipo) {
    return TIPOS_CONTEUDO[tipo] || { rotulo: tipo, icone: '🔗' };
  }

  function etiquetaStatusAgenda(status) {
    const info = STATUS_AGENDA[status] || { rotulo: status, classe: 'etiqueta-cinza' };
    return '<span class="etiqueta ' + info.classe + '">' + escaparHtml(info.rotulo) + '</span>';
  }

  function classePorIndicador(rotulo) {
    return {
      Ótimo: 'indicador-otimo',
      Bom: 'indicador-bom',
      Regular: 'indicador-regular',
      Ruim: 'indicador-ruim'
    }[rotulo] || '';
  }

  // ---------- dados clínicos de uma consulta (agenda, ficha do paciente e histórico do paciente) ----------

  const NAO_INFORMADO = '<span class="texto-fraco">Não informado</span>';

  /** Número com vírgula decimal (padrão brasileiro). */
  function formatarNumero(valor) {
    return String(valor).replace('.', ',');
  }

  function celulaClinica(rotulo, valorHtml, largo) {
    return '<div class="detalhe-item' + (largo ? ' largo' : '') + '"><span class="detalhe-rotulo">' + rotulo + '</span>' +
      '<span class="detalhe-valor">' + valorHtml + '</span></div>';
  }

  function valorComUnidade(valor, unidade) {
    return valor === null || valor === undefined ? NAO_INFORMADO : escaparHtml(formatarNumero(valor)) + ' ' + unidade;
  }

  /** Valor medido + etiqueta de classificação vinda do servidor (Ótimo/Bom/Regular/Ruim). */
  function valorComIndicador(valor, unidade, classificacao) {
    if (valor === null || valor === undefined) return NAO_INFORMADO;
    const etiqueta = classificacao
      ? ' <span class="etiqueta ' + classePorIndicador(classificacao) + '">' + escaparHtml(classificacao) + '</span>'
      : '';
    return escaparHtml(formatarNumero(valor)) + ' ' + unidade + etiqueta;
  }

  function textoOuNaoInformado(valor) {
    return valor ? escaparHtml(valor) : NAO_INFORMADO;
  }

  /** Grade com todos os dados clínicos de uma consulta realizada (o objeto `dadosClinicos` devolvido pela API). */
  function htmlDadosClinicos(d) {
    if (!d) return '<div class="vazio">Esta consulta não tem dados clínicos registrados.</div>';
    const imc = d.imc === null || d.imc === undefined
      ? NAO_INFORMADO
      : escaparHtml(formatarNumero(d.imc)) + ' kg/m²' +
        (d.imcClassificacao ? ' <span class="etiqueta etiqueta-azul">' + escaparHtml(d.imcClassificacao) + '</span>' : '');

    return (
      '<div class="detalhe-grade">' +
      celulaClinica('Peso', valorComUnidade(d.peso, 'kg')) +
      celulaClinica('Altura', valorComUnidade(d.altura, 'm')) +
      celulaClinica('IMC', imc) +
      celulaClinica('Pressão arterial', d.pressaoArterial ? escaparHtml(d.pressaoArterial) + ' mmHg' : NAO_INFORMADO) +
      celulaClinica('Frequência cardíaca', valorComIndicador(d.frequenciaCardiaca, 'bpm', d.frequenciaCardiacaClassificacao)) +
      celulaClinica('Glicemia', valorComIndicador(d.glicemia, 'mg/dL', d.glicemiaClassificacao)) +
      celulaClinica('Hábitos de sono', textoOuNaoInformado(d.habitosSono)) +
      celulaClinica('Atividade física', textoOuNaoInformado(d.atividadeFisica)) +
      celulaClinica('Alimentação', textoOuNaoInformado(d.alimentacao), true) +
      celulaClinica('Observações', textoOuNaoInformado(d.observacoes), true) +
      '</div>'
    );
  }

  window.App = {
    protegerPagina,
    iniciarModais,
    logout,
    caminhoDashboard,
    toast,
    mensagemErro,
    tratarErro,
    executar,
    debounce,
    carregandoEmTabela,
    erroEmTabela,
    erroEmBloco,
    criarPaginacao,
    criarListaPaginada,
    abrirModal,
    fecharModal,
    confirmarExclusao,
    confirmarAcao,
    mostrarSenhaGerada,
    gerarSenhaAleatoria,
    escaparHtml,
    urlSegura,
    formatarData,
    formatarDataHora,
    hojeISO,
    calcularImc,
    classificarImc,
    classePorIndicador,
    formatarNumero,
    valorComIndicador,
    htmlDadosClinicos,
    etiquetaStatusAgenda,
    infoTipoNotificacao,
    infoTipoConteudo,
    rotuloPapel
  };
})(window);
