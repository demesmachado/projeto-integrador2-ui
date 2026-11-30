/* conteudos.js (professional) — /conteudos (biblioteca: os do sistema são só leitura; edita/exclui só quem criou) */
(function () {
  const sessao = window.App.protegerPagina(['profissional']);
  if (!sessao) return;

  const COLUNAS = 5;
  const POR_PAGINA = 10;

  const corpo = document.getElementById('corpo-tabela-conteudos');
  const filtroBusca = document.getElementById('filtro-busca');
  const filtroTipo = document.getElementById('filtro-tipo');
  const form = document.getElementById('formulario-conteudo');

  let itensDaPagina = [];

  const lista = window.App.criarListaPaginada({
    referencia: document.querySelector('main .wrapper-tabela'),
    buscar: function (pagina) {
      return window.DB.Conteudos.listar({
        busca: filtroBusca.value.trim(),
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

  function renderizar(resposta) {
    itensDaPagina = resposta.itens;
    if (itensDaPagina.length === 0) {
      corpo.innerHTML = '<tr><td colspan="' + COLUNAS + '" class="tabela-vazia">' +
        (filtroBusca.value || filtroTipo.value ? 'Nenhum conteúdo encontrado.' : 'A biblioteca está vazia. Clique em "Novo conteúdo".') + '</td></tr>';
      return;
    }

    corpo.innerHTML = itensDaPagina
      .map(function (c) {
        const tipo = window.App.infoTipoConteudo(c.tipo);
        const id = window.App.escaparHtml(c.id);
        const link = window.App.urlSegura(c.url);
        const acoes =
          (link ? '<a class="botao botao-secundario botao-pequeno" href="' + window.App.escaparHtml(link) + '" target="_blank" rel="noopener noreferrer">Abrir</a>' : '') +
          (c.editavel
            ? '<button type="button" class="botao botao-contorno botao-pequeno" data-editar="' + id + '">Editar</button>' +
              '<button type="button" class="botao botao-perigo botao-pequeno" data-excluir="' + id + '">Excluir</button>'
            : '');
        return (
          '<tr>' +
          '<td>' + window.App.escaparHtml(c.titulo) + '</td>' +
          '<td>' + tipo.icone + ' ' + window.App.escaparHtml(tipo.rotulo) + '</td>' +
          '<td><div class="conteudo-descricao" title="' + window.App.escaparHtml(c.descricao) + '">' + window.App.escaparHtml(c.descricao) + '</div></td>' +
          '<td>' + (c.global ? '<span class="etiqueta etiqueta-azul">Sistema</span>' : '<span class="etiqueta etiqueta-cinza">Organização</span>') + '</td>' +
          '<td class="grupo-botoes">' + (acoes || '<span class="texto-fraco">Somente leitura</span>') + '</td>' +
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
    return itensDaPagina.find(function (c) { return c.id === id; });
  }

  filtroBusca.addEventListener('input', window.App.debounce(function () { lista.voltarAoInicio(); }, 350));
  filtroTipo.addEventListener('change', function () { lista.voltarAoInicio(); });

  // ---------- formulário ----------

  document.getElementById('botao-novo-conteudo').addEventListener('click', function () {
    form.reset();
    document.getElementById('conteudo-id').value = '';
    document.getElementById('titulo-modal-conteudo').textContent = 'Novo conteúdo';
    window.App.abrirModal('modal-conteudo');
  });

  function abrirEdicao(id) {
    const c = achar(id);
    if (!c) return;
    form.reset();
    document.getElementById('conteudo-id').value = c.id;
    document.getElementById('titulo-modal-conteudo').textContent = 'Editar conteúdo';
    document.getElementById('conteudo-titulo').value = c.titulo;
    document.getElementById('conteudo-tipo').value = c.tipo;
    document.getElementById('conteudo-descricao').value = c.descricao;
    document.getElementById('conteudo-url').value = c.url || '';
    window.App.abrirModal('modal-conteudo');
  }

  document.getElementById('modal-conteudo').addEventListener('close', function () { form.reset(); });

  form.addEventListener('submit', async function (evento) {
    evento.preventDefault();
    const id = document.getElementById('conteudo-id').value;
    const dados = {
      titulo: document.getElementById('conteudo-titulo').value.trim(),
      tipo: document.getElementById('conteudo-tipo').value,
      descricao: document.getElementById('conteudo-descricao').value.trim(),
      url: document.getElementById('conteudo-url').value.trim() // vazio = sem link (o servidor trata como nulo)
    };

    if (dados.titulo.length < 2 || !dados.descricao) {
      window.App.toast('Informe o título (mínimo 2 letras) e a descrição.', 'erro');
      return;
    }

    await window.App.executar(document.getElementById('botao-salvar-conteudo'), async function () {
      try {
        if (id) await window.DB.Conteudos.atualizar(id, dados);
        else await window.DB.Conteudos.criar(dados);
        window.App.fecharModal('modal-conteudo');
        window.App.toast(id ? 'Conteúdo atualizado.' : 'Conteúdo cadastrado.', 'sucesso');
        lista.recarregar();
      } catch (erro) {
        window.App.tratarErro(erro, 'Não foi possível salvar o conteúdo.');
        if (erro && erro.status === 404) {
          window.App.fecharModal('modal-conteudo');
          lista.recarregar();
        }
      }
    });
  });

  async function excluir(id, botao) {
    const c = achar(id);
    if (!c) return;
    if (!window.App.confirmarExclusao('Excluir "' + c.titulo + '"? As recomendações já feitas a pacientes com este conteúdo também serão removidas.')) return;

    await window.App.executar(botao, async function () {
      try {
        await window.DB.Conteudos.excluir(id);
        window.App.toast('Conteúdo excluído.', 'sucesso');
        lista.recarregar();
      } catch (erro) {
        window.App.tratarErro(erro, 'Não foi possível excluir o conteúdo.');
        if (erro && erro.status === 404) lista.recarregar();
      }
    });
  }

  lista.carregar(1);
})();
