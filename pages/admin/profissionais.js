/* profissionais.js (admin) — /profissionais */
(function () {
  const sessao = window.App.protegerPagina(['admin']);
  if (!sessao) return;

  const form = document.getElementById('formulario-profissional');
  const modal = document.getElementById('modal-profissional');
  const corpoTabela = document.getElementById('corpo-tabela-profissionais');
  const COLUNAS = 7;
  const POR_PAGINA = 10;

  let termoBusca = '';
  let profissionaisDaPagina = [];

  const lista = window.App.criarListaPaginada({
    referencia: document.querySelector('main .wrapper-tabela'),
    buscar: function (pagina) {
      return window.DB.Profissionais.listar({ busca: termoBusca, pagina: pagina, limite: POR_PAGINA });
    },
    aoIniciar: function () {
      window.App.carregandoEmTabela(corpoTabela, COLUNAS);
    },
    aoCarregar: renderizar,
    aoFalhar: function (erro) {
      window.App.erroEmTabela(corpoTabela, COLUNAS, erro, function () {
        lista.recarregar();
      });
    }
  });

  function renderizar(resposta) {
    profissionaisDaPagina = resposta.itens;
    if (profissionaisDaPagina.length === 0) {
      corpoTabela.innerHTML = '<tr><td colspan="' + COLUNAS + '" class="tabela-vazia">' +
        (termoBusca ? 'Nenhum profissional encontrado.' : 'Nenhum profissional cadastrado ainda. Clique em "Novo profissional".') + '</td></tr>';
      return;
    }

    corpoTabela.innerHTML = profissionaisDaPagina
      .map(function (p) {
        const id = window.App.escaparHtml(p.id);
        return (
          '<tr>' +
          '<td>' + window.App.escaparHtml(p.nome) + (p.ativo ? '' : ' <span class="etiqueta etiqueta-cinza">Inativo</span>') + '</td>' +
          '<td>' + window.App.escaparHtml(p.especialidade || '—') + '</td>' +
          '<td>' + window.App.escaparHtml(p.crm || '—') + '</td>' +
          '<td>' + window.App.escaparHtml(p.telefone || '—') + '</td>' +
          '<td>' + window.App.escaparHtml(p.email) + '</td>' +
          '<td>' + p.totalPacientes + '</td>' +
          '<td class="grupo-botoes">' +
          '<button type="button" class="botao botao-contorno botao-pequeno" data-editar="' + id + '">Editar</button>' +
          '<button type="button" class="botao botao-secundario botao-pequeno" data-senha="' + id + '">Nova senha</button>' +
          '<button type="button" class="botao botao-perigo botao-pequeno" data-excluir="' + id + '">Excluir</button>' +
          '</td>' +
          '</tr>'
        );
      })
      .join('');

    corpoTabela.querySelectorAll('[data-editar]').forEach(function (b) {
      b.addEventListener('click', function () { abrirEdicao(b.dataset.editar); });
    });
    corpoTabela.querySelectorAll('[data-senha]').forEach(function (b) {
      b.addEventListener('click', function () { redefinirSenha(b.dataset.senha, b); });
    });
    corpoTabela.querySelectorAll('[data-excluir]').forEach(function (b) {
      b.addEventListener('click', function () { excluir(b.dataset.excluir, b); });
    });
  }

  function achar(id) {
    return profissionaisDaPagina.find(function (p) { return p.id === id; });
  }

  // ---------- formulário ----------

  function abrirNovo() {
    form.reset();
    document.getElementById('profissional-id').value = '';
    document.getElementById('titulo-modal-profissional').textContent = 'Novo profissional';
    document.getElementById('campo-situacao').hidden = true;
    window.App.abrirModal('modal-profissional');
  }

  function abrirEdicao(id) {
    const p = achar(id);
    if (!p) return;
    document.getElementById('titulo-modal-profissional').textContent = 'Editar profissional';
    document.getElementById('profissional-id').value = p.id;
    document.getElementById('profissional-nome').value = p.nome;
    document.getElementById('profissional-especialidade').value = p.especialidade;
    document.getElementById('profissional-crm').value = p.crm || '';
    document.getElementById('profissional-telefone').value = p.telefone || '';
    document.getElementById('profissional-email').value = p.email;
    document.getElementById('profissional-ativo').value = String(p.ativo);
    document.getElementById('campo-situacao').hidden = false;
    window.App.abrirModal('modal-profissional');
  }

  document.getElementById('botao-novo-profissional').addEventListener('click', abrirNovo);

  document.getElementById('campo-busca').addEventListener('input', window.App.debounce(function (e) {
    termoBusca = e.target.value.trim();
    lista.voltarAoInicio();
  }, 350));

  modal.addEventListener('close', function () {
    form.reset();
  });

  form.addEventListener('submit', async function (evento) {
    evento.preventDefault();

    const id = document.getElementById('profissional-id').value;
    const dados = {
      nome: document.getElementById('profissional-nome').value.trim(),
      especialidade: document.getElementById('profissional-especialidade').value,
      crm: document.getElementById('profissional-crm').value.trim(),
      telefone: document.getElementById('profissional-telefone').value.trim(),
      email: document.getElementById('profissional-email').value.trim()
    };

    if (!dados.nome || !dados.email) {
      window.App.toast('Preencha nome e e-mail.', 'erro');
      return;
    }

    await window.App.executar(document.getElementById('botao-salvar-profissional'), async function () {
      try {
        if (id) {
          dados.ativo = document.getElementById('profissional-ativo').value === 'true';
          await window.DB.Profissionais.atualizar(id, dados);
          window.App.fecharModal('modal-profissional');
          window.App.toast('Profissional atualizado.', 'sucesso');
          lista.recarregar();
          return;
        }

        const resultado = await window.DB.Profissionais.criar(dados);
        window.App.fecharModal('modal-profissional');
        window.App.toast('Profissional cadastrado.', 'sucesso');
        lista.recarregar();
        window.App.mostrarSenhaGerada({
          titulo: 'Profissional cadastrado',
          descricao: resultado.profissional.nome + ' já pode entrar com o e-mail cadastrado e a senha abaixo. Ela deve ser trocada no primeiro acesso.',
          senha: resultado.senhaGerada
        });
      } catch (erro) {
        window.App.tratarErro(erro, 'Não foi possível salvar o profissional.');
      }
    });
  });

  // ---------- nova senha ----------

  async function redefinirSenha(id, botao) {
    const p = achar(id);
    if (!p) return;
    if (!window.App.confirmarAcao('Gerar uma nova senha para ' + p.nome + '? A senha atual deixa de valer e as sessões abertas serão encerradas.')) return;

    await window.App.executar(botao, async function () {
      try {
        const resultado = await window.DB.Profissionais.redefinirSenha(id);
        window.App.mostrarSenhaGerada({
          titulo: 'Nova senha gerada',
          descricao: 'Nova senha de acesso de ' + p.nome + '.',
          senha: resultado.senhaGerada
        });
      } catch (erro) {
        window.App.tratarErro(erro, 'Não foi possível gerar a nova senha.');
      }
    });
  }

  // ---------- exclusão (com alternativa de desativar) ----------

  async function excluir(id, botao) {
    const p = achar(id);
    if (!p) return;
    if (!window.App.confirmarExclusao('Excluir o profissional "' + p.nome + '"? Os pacientes vinculados ficarão sem profissional responsável.')) return;

    await window.App.executar(botao, async function () {
      try {
        await window.DB.Profissionais.excluir(id);
        window.App.toast('Profissional excluído.', 'sucesso');
        lista.recarregar();
      } catch (erro) {
        // 409: tem atendimentos/evoluções registrados e não pode ser apagado; a saída é desativar a conta.
        if (erro.status === 409 && p.ativo) {
          const desativar = window.App.confirmarAcao(
            erro.message + '\n\nDeseja desativar a conta de ' + p.nome + ' agora? Ela deixa de entrar no sistema, mas o histórico é preservado.'
          );
          if (desativar) await desativarConta(p);
          return;
        }
        window.App.tratarErro(erro, 'Não foi possível excluir o profissional.');
      }
    });
  }

  async function desativarConta(p) {
    try {
      await window.DB.Profissionais.atualizar(p.id, {
        nome: p.nome,
        especialidade: p.especialidade,
        crm: p.crm,
        telefone: p.telefone,
        email: p.email,
        ativo: false
      });
      window.App.toast('Conta desativada. O histórico foi preservado.', 'sucesso');
      lista.recarregar();
    } catch (erro) {
      window.App.tratarErro(erro, 'Não foi possível desativar a conta.');
    }
  }

  lista.carregar(1);
})();
