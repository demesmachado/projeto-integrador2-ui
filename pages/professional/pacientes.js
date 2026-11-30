/* pacientes.js (professional) — /pacientes (o servidor devolve só os pacientes deste profissional) */
(function () {
  const sessao = window.App.protegerPagina(['profissional']);
  if (!sessao) return;

  const form = document.getElementById('formulario-paciente');
  const modal = document.getElementById('modal-paciente');
  const corpoTabela = document.getElementById('corpo-tabela-pacientes');
  const dicaSenha = document.getElementById('dica-senha-paciente');
  const COLUNAS = 5;
  const POR_PAGINA = 10;

  let termoBusca = '';
  let pacientesDaPagina = [];

  const lista = window.App.criarListaPaginada({
    referencia: document.querySelector('main .wrapper-tabela'),
    buscar: function (pagina) {
      return window.DB.Pacientes.listar({ busca: termoBusca, pagina: pagina, limite: POR_PAGINA });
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
    pacientesDaPagina = resposta.itens;
    if (pacientesDaPagina.length === 0) {
      corpoTabela.innerHTML = '<tr><td colspan="' + COLUNAS + '" class="tabela-vazia">' +
        (termoBusca ? 'Nenhum paciente encontrado.' : 'Você ainda não tem pacientes. Clique em "Novo paciente" para cadastrar o primeiro.') + '</td></tr>';
      return;
    }

    corpoTabela.innerHTML = pacientesDaPagina
      .map(function (p) {
        const id = window.App.escaparHtml(p.id);
        return (
          '<tr>' +
          '<td>' + window.App.escaparHtml(p.nome) + '</td>' +
          '<td>' + window.App.escaparHtml(p.sexo) + '</td>' +
          '<td>' + (p.idade === null || p.idade === undefined ? '—' : p.idade + ' anos') + '</td>' +
          '<td>' + window.App.escaparHtml(p.email) + '</td>' +
          '<td class="grupo-botoes">' +
          '<a class="botao botao-primario botao-pequeno" href="paciente-detalhe.html?id=' + encodeURIComponent(p.id) + '">Ver ficha</a>' +
          '<button type="button" class="botao botao-contorno botao-pequeno" data-editar="' + id + '">Editar</button>' +
          '<button type="button" class="botao botao-secundario botao-pequeno" data-senha="' + id + '">Nova senha</button>' +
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
  }

  function achar(id) {
    return pacientesDaPagina.find(function (p) { return p.id === id; });
  }

  // ---------- formulário ----------

  function abrirNovo() {
    form.reset();
    document.getElementById('paciente-id').value = '';
    document.getElementById('titulo-modal-paciente').textContent = 'Novo paciente';
    dicaSenha.hidden = false;
    window.App.abrirModal('modal-paciente');
  }

  function abrirEdicao(id) {
    const p = achar(id);
    if (!p) return;
    document.getElementById('titulo-modal-paciente').textContent = 'Editar paciente';
    document.getElementById('paciente-id').value = p.id;
    document.getElementById('paciente-nome').value = p.nome;
    document.getElementById('paciente-sexo').value = p.sexo;
    document.getElementById('paciente-nascimento').value = p.dataNascimento;
    document.getElementById('paciente-email').value = p.email;
    dicaSenha.hidden = true;
    window.App.abrirModal('modal-paciente');
  }

  document.getElementById('botao-novo-paciente').addEventListener('click', abrirNovo);

  document.getElementById('campo-busca').addEventListener('input', window.App.debounce(function (e) {
    termoBusca = e.target.value.trim();
    lista.voltarAoInicio();
  }, 350));

  modal.addEventListener('close', function () {
    form.reset();
  });

  form.addEventListener('submit', async function (evento) {
    evento.preventDefault();

    const id = document.getElementById('paciente-id').value;
    // sem profissionalId: quem cadastra fica como responsável, e só o administrador troca esse vínculo
    const dados = {
      nome: document.getElementById('paciente-nome').value.trim(),
      sexo: document.getElementById('paciente-sexo').value,
      dataNascimento: document.getElementById('paciente-nascimento').value,
      email: document.getElementById('paciente-email').value.trim()
    };

    if (!dados.nome || !dados.dataNascimento || !dados.email) {
      window.App.toast('Preencha nome, data de nascimento e e-mail.', 'erro');
      return;
    }

    await window.App.executar(document.getElementById('botao-salvar-paciente'), async function () {
      try {
        if (id) {
          await window.DB.Pacientes.atualizar(id, dados);
          window.App.fecharModal('modal-paciente');
          window.App.toast('Paciente atualizado.', 'sucesso');
          lista.recarregar();
          return;
        }

        const resultado = await window.DB.Pacientes.criar(dados);
        window.App.fecharModal('modal-paciente');
        window.App.toast('Paciente cadastrado.', 'sucesso');
        lista.recarregar();
        window.App.mostrarSenhaGerada({
          titulo: 'Paciente cadastrado',
          descricao: resultado.paciente.nome + ' já pode entrar com o e-mail cadastrado e a senha abaixo. Ela deve ser trocada no primeiro acesso.',
          senha: resultado.senhaGerada
        });
      } catch (erro) {
        window.App.tratarErro(erro, 'Não foi possível salvar o paciente.');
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
        const resultado = await window.DB.Pacientes.redefinirSenha(id);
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

  lista.carregar(1);
})();
