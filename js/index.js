/* index.js — lógica da página de entrada (termos de uso + status do servidor + login pela API) */
(function () {
  'use strict';

  let papelSelecionado = 'paciente';

  const ROTULOS = {
    paciente: { titulo: 'Entrar como paciente', descricao: 'Use o e-mail e a senha cadastrados pelo seu profissional ou administrador.' },
    profissional: { titulo: 'Entrar como profissional', descricao: 'Use o e-mail e a senha fornecidos pela administração da sua organização.' },
    admin: { titulo: 'Entrar como administrador', descricao: 'Use o e-mail e a senha definidos pelo Super Administrador.' },
    superadmin: { titulo: 'Entrar como Super Admin', descricao: 'Acesso ao controle geral do sistema Saúde Digital.' }
  };

  function configurarTermos() {
    const modal = document.getElementById('modal-termos');
    const jaViu = window.localStorage.getItem(window.DB.CHAVES.termosVistos);
    if (!jaViu) App.abrirModal('modal-termos');

    function marcarComoVisto() {
      window.localStorage.setItem(window.DB.CHAVES.termosVistos, 'true');
      App.fecharModal('modal-termos');
    }

    document.getElementById('aceitar-termos').addEventListener('click', marcarComoVisto);
    document.getElementById('fechar-termos').addEventListener('click', marcarComoVisto);
    document.getElementById('link-termos').addEventListener('click', function () {
      App.abrirModal('modal-termos');
    });
    modal.addEventListener('cancel', function () {
      window.localStorage.setItem(window.DB.CHAVES.termosVistos, 'true');
    });
  }

  function configurarAbas() {
    const abas = document.querySelectorAll('.aba-papel');
    abas.forEach(function (aba) {
      aba.addEventListener('click', function () {
        abas.forEach(function (a) { a.classList.remove('ativo'); });
        aba.classList.add('ativo');
        papelSelecionado = aba.dataset.papel;
        document.getElementById('titulo-login').textContent = ROTULOS[papelSelecionado].titulo;
        document.getElementById('descricao-login').textContent = ROTULOS[papelSelecionado].descricao;
        document.getElementById('aviso-conta-teste').hidden = papelSelecionado !== 'superadmin';
        esconderMensagem();
      });
    });
  }

  function mostrarMensagem(texto, tipo) {
    const el = document.getElementById('mensagem-erro');
    el.textContent = texto;
    el.className = tipo === 'info' ? 'mensagem-info' : 'mensagem-erro';
    el.hidden = false;
  }

  function esconderMensagem() {
    document.getElementById('mensagem-erro').hidden = true;
  }

  /** Pergunta ao backend se ele está de pé (GET /saude) e mostra o resultado embaixo do formulário. */
  async function verificarServidor() {
    const quadro = document.getElementById('status-servidor');
    const texto = document.getElementById('status-servidor-texto');
    const botao = document.getElementById('botao-verificar-servidor');

    quadro.className = 'status-servidor';
    texto.textContent = 'Verificando o servidor...';
    botao.hidden = true;
    try {
      await window.DB.Sistema.saude();
      quadro.classList.add('online');
      texto.textContent = 'Servidor conectado (' + window.DB.URL_API + ')';
    } catch (erro) {
      quadro.classList.add('offline');
      texto.textContent =
        erro.codigo === 'SEM_CONEXAO' || erro.codigo === 'TEMPO_ESGOTADO'
          ? 'Servidor indisponível. Inicie o backend (npm run dev) e tente de novo.'
          : 'O servidor respondeu com erro: ' + erro.message;
      botao.hidden = false;
    }
  }

  function configurarFormulario() {
    const form = document.getElementById('formulario-login');
    const botao = document.getElementById('botao-entrar');

    form.addEventListener('submit', async function (evento) {
      evento.preventDefault();
      esconderMensagem();
      const email = document.getElementById('campo-email').value.trim();
      const senha = document.getElementById('campo-senha').value;
      if (!email || !senha) {
        mostrarMensagem('Informe e-mail e senha.');
        return;
      }

      await App.executar(botao, async function () {
        try {
          const resposta = await window.DB.Auth.entrar(papelSelecionado, email, senha);
          window.DB.Sessao.definir(resposta);
          window.location.href = App.caminhoDashboard(resposta.usuario.papel);
        } catch (erro) {
          mostrarMensagem(App.mensagemErro(erro, 'Não foi possível entrar.'));
          if (erro.codigo === 'SEM_CONEXAO' || erro.codigo === 'TEMPO_ESGOTADO') verificarServidor();
        }
      });
    });
  }

  (function iniciar() {
    // Quem já está logado vai direto para o painel do seu perfil.
    const sessao = window.DB.Sessao.obter();
    if (sessao) {
      window.location.href = App.caminhoDashboard(sessao.papel);
      return;
    }

    configurarTermos();
    configurarAbas();
    configurarFormulario();

    // Recado deixado por outra página (ex.: a sessão expirou).
    try {
      const aviso = window.sessionStorage.getItem(window.DB.CHAVES.avisoLogin);
      if (aviso) {
        window.sessionStorage.removeItem(window.DB.CHAVES.avisoLogin);
        mostrarMensagem(aviso, 'info');
      }
    } catch (e) {
      /* sem recado */
    }

    document.getElementById('botao-verificar-servidor').addEventListener('click', verificarServidor);
    verificarServidor();
  })();
})();
