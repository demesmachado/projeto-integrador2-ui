/* organizacoes.js (superadmin) — /organizacoes e /administradores */
(function () {
  const sessao = window.App.protegerPagina(['superadmin']);
  if (!sessao) return;

  const corpoTabela = document.getElementById('corpo-tabela-organizacoes');
  const COLUNAS = 4;
  const POR_PAGINA = 10;

  let termoBusca = '';
  let filtroTipo = '';
  let organizacoesDaPagina = [];
  let orgSelecionadaId = null;
  let administradoresDaOrg = [];

  const lista = window.App.criarListaPaginada({
    referencia: document.querySelector('main .wrapper-tabela'),
    buscar: function (pagina) {
      return window.DB.Organizacoes.listar({ busca: termoBusca, tipo: filtroTipo, pagina: pagina, limite: POR_PAGINA });
    },
    aoIniciar: function () {
      window.App.carregandoEmTabela(corpoTabela, COLUNAS);
    },
    aoCarregar: renderizarOrganizacoes,
    aoFalhar: function (erro) {
      window.App.erroEmTabela(corpoTabela, COLUNAS, erro, function () {
        lista.recarregar();
      });
    }
  });

  function renderizarOrganizacoes(resposta) {
    organizacoesDaPagina = resposta.itens;
    if (organizacoesDaPagina.length === 0) {
      corpoTabela.innerHTML = '<tr><td colspan="' + COLUNAS + '" class="tabela-vazia">' +
        (termoBusca || filtroTipo ? 'Nenhuma organização encontrada com esses filtros.' : 'Nenhuma organização cadastrada. Clique em "Nova organização" para começar.') +
        '</td></tr>';
      return;
    }

    corpoTabela.innerHTML = organizacoesDaPagina
      .map(function (org) {
        return (
          '<tr>' +
          '<td>' + window.App.escaparHtml(org.nome) + '</td>' +
          '<td><span class="etiqueta etiqueta-azul">' + window.App.escaparHtml(org.tipo) + '</span></td>' +
          '<td>' + org.totais.administradores + '</td>' +
          '<td class="grupo-botoes">' +
          '<button type="button" class="botao botao-secundario botao-pequeno" data-admins="' + window.App.escaparHtml(org.id) + '">Admins</button>' +
          '<button type="button" class="botao botao-contorno botao-pequeno" data-editar="' + window.App.escaparHtml(org.id) + '">Editar</button>' +
          '<button type="button" class="botao botao-perigo botao-pequeno" data-excluir="' + window.App.escaparHtml(org.id) + '">Excluir</button>' +
          '</td>' +
          '</tr>'
        );
      })
      .join('');

    corpoTabela.querySelectorAll('[data-admins]').forEach(function (b) {
      b.addEventListener('click', function () { abrirAdmins(b.dataset.admins); });
    });
    corpoTabela.querySelectorAll('[data-editar]').forEach(function (b) {
      b.addEventListener('click', function () { abrirEdicaoOrganizacao(b.dataset.editar); });
    });
    corpoTabela.querySelectorAll('[data-excluir]').forEach(function (b) {
      b.addEventListener('click', function () { excluirOrganizacao(b.dataset.excluir, b); });
    });
  }

  function acharOrganizacao(id) {
    return organizacoesDaPagina.find(function (o) { return o.id === id; });
  }

  // ---------- busca e filtro ----------

  document.getElementById('campo-busca').addEventListener('input', window.App.debounce(function (e) {
    termoBusca = e.target.value.trim();
    lista.voltarAoInicio();
  }, 350));

  document.getElementById('filtro-tipo').addEventListener('change', function (e) {
    filtroTipo = e.target.value;
    lista.voltarAoInicio();
  });

  // ---------- organização: criar, editar, excluir ----------

  function abrirNovaOrganizacao() {
    document.getElementById('titulo-modal-organizacao').textContent = 'Nova organização';
    document.getElementById('organizacao-id').value = '';
    document.getElementById('organizacao-nome').value = '';
    document.getElementById('organizacao-tipo').value = 'Hospital';
    window.App.abrirModal('modal-organizacao');
  }

  function abrirEdicaoOrganizacao(id) {
    const org = acharOrganizacao(id);
    if (!org) return;
    document.getElementById('titulo-modal-organizacao').textContent = 'Editar organização';
    document.getElementById('organizacao-id').value = org.id;
    document.getElementById('organizacao-nome').value = org.nome;
    document.getElementById('organizacao-tipo').value = org.tipo;
    window.App.abrirModal('modal-organizacao');
  }

  async function excluirOrganizacao(id, botao) {
    const org = acharOrganizacao(id);
    if (!org) return;
    const confirmado = window.App.confirmarExclusao(
      'Excluir "' + org.nome + '"? Todos os administradores, profissionais, pacientes e históricos vinculados também serão apagados. Essa ação não pode ser desfeita.'
    );
    if (!confirmado) return;

    await window.App.executar(botao, async function () {
      try {
        await window.DB.Organizacoes.excluir(id);
        window.App.toast('Organização excluída.', 'sucesso');
        lista.recarregar();
      } catch (erro) {
        window.App.tratarErro(erro, 'Não foi possível excluir a organização.');
      }
    });
  }

  document.getElementById('botao-nova-organizacao').addEventListener('click', abrirNovaOrganizacao);

  document.getElementById('formulario-organizacao').addEventListener('submit', async function (evento) {
    evento.preventDefault();
    const id = document.getElementById('organizacao-id').value;
    const nome = document.getElementById('organizacao-nome').value.trim();
    const tipo = document.getElementById('organizacao-tipo').value;
    if (!nome) {
      window.App.toast('Informe o nome da organização.', 'erro');
      return;
    }

    await window.App.executar(document.getElementById('botao-salvar-organizacao'), async function () {
      try {
        if (id) {
          await window.DB.Organizacoes.atualizar(id, { nome: nome, tipo: tipo });
          window.App.toast('Organização atualizada.', 'sucesso');
        } else {
          await window.DB.Organizacoes.criar({ nome: nome, tipo: tipo });
          window.App.toast('Organização cadastrada.', 'sucesso');
        }
        window.App.fecharModal('modal-organizacao');
        lista.recarregar();
      } catch (erro) {
        window.App.tratarErro(erro, 'Não foi possível salvar a organização.');
      }
    });
  });

  // ---------- administradores da organização ----------

  const corpoAdmins = document.getElementById('corpo-tabela-admins');

  async function abrirAdmins(orgId) {
    const org = acharOrganizacao(orgId);
    if (!org) return;
    orgSelecionadaId = orgId;
    document.getElementById('nome-organizacao-admins').textContent = org.nome;
    window.App.abrirModal('modal-admins');
    await carregarAdmins();
  }

  async function carregarAdmins() {
    window.App.carregandoEmTabela(corpoAdmins, 3);
    try {
      const resposta = await window.DB.Organizacoes.listarAdministradores(orgSelecionadaId);
      administradoresDaOrg = resposta.itens;
      renderizarAdmins();
    } catch (erro) {
      window.App.erroEmTabela(corpoAdmins, 3, erro, carregarAdmins);
    }
  }

  function renderizarAdmins() {
    if (administradoresDaOrg.length === 0) {
      corpoAdmins.innerHTML = '<tr><td colspan="3" class="tabela-vazia">Nenhum administrador cadastrado para esta organização.</td></tr>';
      return;
    }
    corpoAdmins.innerHTML = administradoresDaOrg
      .map(function (a) {
        return (
          '<tr>' +
          '<td>' + window.App.escaparHtml(a.nome) + '</td>' +
          '<td>' + window.App.escaparHtml(a.email) + '</td>' +
          '<td class="grupo-botoes">' +
          '<button type="button" class="botao botao-contorno botao-pequeno" data-editar-admin="' + window.App.escaparHtml(a.id) + '">Editar</button>' +
          '<button type="button" class="botao botao-perigo botao-pequeno" data-excluir-admin="' + window.App.escaparHtml(a.id) + '">Excluir</button>' +
          '</td>' +
          '</tr>'
        );
      })
      .join('');

    corpoAdmins.querySelectorAll('[data-editar-admin]').forEach(function (b) {
      b.addEventListener('click', function () { abrirEdicaoAdmin(b.dataset.editarAdmin); });
    });
    corpoAdmins.querySelectorAll('[data-excluir-admin]').forEach(function (b) {
      b.addEventListener('click', function () { excluirAdmin(b.dataset.excluirAdmin, b); });
    });
  }

  function abrirNovoAdmin() {
    document.getElementById('titulo-modal-admin').textContent = 'Novo administrador';
    document.getElementById('admin-id').value = '';
    document.getElementById('admin-nome').value = '';
    document.getElementById('admin-email').value = '';
    document.getElementById('admin-senha').value = '';
    document.getElementById('rotulo-senha-opcional').hidden = true;
    window.App.abrirModal('modal-admin-form');
  }

  function abrirEdicaoAdmin(id) {
    const admin = administradoresDaOrg.find(function (a) { return a.id === id; });
    if (!admin) return;
    document.getElementById('titulo-modal-admin').textContent = 'Editar administrador';
    document.getElementById('admin-id').value = admin.id;
    document.getElementById('admin-nome').value = admin.nome;
    document.getElementById('admin-email').value = admin.email;
    document.getElementById('admin-senha').value = '';
    document.getElementById('rotulo-senha-opcional').hidden = false;
    window.App.abrirModal('modal-admin-form');
  }

  async function excluirAdmin(id, botao) {
    const admin = administradoresDaOrg.find(function (a) { return a.id === id; });
    if (!admin) return;
    if (!window.App.confirmarExclusao('Excluir o administrador "' + admin.nome + '"?')) return;

    await window.App.executar(botao, async function () {
      try {
        await window.DB.Administradores.excluir(id);
        window.App.toast('Administrador excluído.', 'sucesso');
        await carregarAdmins();
        lista.recarregar();
      } catch (erro) {
        window.App.tratarErro(erro, 'Não foi possível excluir o administrador.');
      }
    });
  }

  document.getElementById('botao-novo-admin').addEventListener('click', abrirNovoAdmin);

  document.getElementById('botao-gerar-senha').addEventListener('click', function () {
    document.getElementById('admin-senha').value = window.App.gerarSenhaAleatoria(10);
  });

  document.getElementById('formulario-admin').addEventListener('submit', async function (evento) {
    evento.preventDefault();
    const id = document.getElementById('admin-id').value;
    const nome = document.getElementById('admin-nome').value.trim();
    const email = document.getElementById('admin-email').value.trim();
    const senha = document.getElementById('admin-senha').value.trim();

    if (!nome || !email) {
      window.App.toast('Preencha nome e e-mail.', 'erro');
      return;
    }
    if (!id && senha.length < 8) {
      window.App.toast('Defina uma senha de ao menos 8 caracteres para o novo administrador.', 'erro');
      return;
    }
    if (id && senha && senha.length < 8) {
      window.App.toast('A nova senha deve ter ao menos 8 caracteres.', 'erro');
      return;
    }

    await window.App.executar(document.getElementById('botao-salvar-admin'), async function () {
      try {
        if (id) {
          await window.DB.Administradores.atualizar(id, { nome: nome, email: email, novaSenha: senha || undefined });
          window.App.toast('Administrador atualizado.', 'sucesso');
        } else {
          await window.DB.Organizacoes.criarAdministrador(orgSelecionadaId, { nome: nome, email: email, senha: senha });
          window.App.toast('Administrador cadastrado.', 'sucesso');
        }
        window.App.fecharModal('modal-admin-form');
        await carregarAdmins();
        lista.recarregar();
      } catch (erro) {
        window.App.tratarErro(erro, 'Não foi possível salvar o administrador.');
      }
    });
  });

  lista.carregar(1);
})();
