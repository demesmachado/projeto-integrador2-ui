/**
 * storage.js — camada de dados do front-end (inserir, consultar, alterar e excluir).
 *
 * Antes os dados ficavam no LocalStorage do navegador. Agora toda leitura e gravação passa pela API do
 * backend (Node + PostgreSQL): a criptografia, o hash das senhas e as regras de acesso acontecem no servidor.
 * O navegador guarda apenas a sessão (token JWT) em sessionStorage, que some ao fechar a aba, e a preferência
 * "já li os termos de uso".
 *
 * Todas as funções devolvem Promises (usam fetch): chame sempre com `await`.
 */
(function (window) {
  'use strict';

  // ======================================== CONFIGURAÇÃO ========================================
  // Endereço do backend (porta padrão 3500; veja PORT no .env do backend). Em produção, troque pelo domínio da API.
  const URL_API = 'http://localhost:3400/api/v1';

  // Mostra no console do NAVEGADOR cada chamada à API (método, rota, status, tempo e o id da requisição, que
  // aparece também no console do backend). Nunca mostra o conteúdo enviado ou recebido.
  const DEPURAR = true;

  const TEMPO_LIMITE_MS = 30000;
  // ===============================================================================================

  const CHAVES = {
    sessao: 'sd_sessao', // sessionStorage: token e resumo do usuário logado
    avisoLogin: 'sd_aviso_login', // sessionStorage: recado para a tela de login (ex.: sessão expirada)
    termosVistos: 'sd_termos_vistos' // localStorage: só a preferência, nenhum dado de saúde
  };

  /** Erro devolvido pela API (ou falha de conexão: status 0). */
  class ErroApi extends Error {
    constructor(status, codigo, mensagem, detalhes, idRequisicao) {
      super(mensagem);
      this.name = 'ErroApi';
      this.status = status;
      this.codigo = codigo;
      this.detalhes = detalhes || [];
      this.idRequisicao = idRequisicao || null;
    }
  }

  // ---------- sessão ----------

  const Sessao = {
    obter() {
      try {
        const bruto = window.sessionStorage.getItem(CHAVES.sessao);
        if (!bruto) return null;
        const sessao = JSON.parse(bruto);
        if (!sessao || !sessao.token || !sessao.papel) return null;
        if (sessao.expiraEm && new Date(sessao.expiraEm).getTime() <= Date.now()) {
          this.encerrar();
          return null;
        }
        return sessao;
      } catch (e) {
        return null;
      }
    },

    /** Recebe a resposta do login (ou da troca de senha): { token, expiraEm, usuario }. */
    definir(resposta) {
      const usuario = resposta.usuario;
      const sessao = {
        token: resposta.token,
        expiraEm: resposta.expiraEm,
        papel: usuario.papel,
        userId: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        organizacao: usuario.organizacao || null,
        profissional: usuario.profissional || null,
        senhaTemporaria: usuario.senhaTemporaria === true
      };
      window.sessionStorage.setItem(CHAVES.sessao, JSON.stringify(sessao));
      return sessao;
    },

    encerrar() {
      try {
        window.sessionStorage.removeItem(CHAVES.sessao);
      } catch (e) {
        /* sem acesso ao armazenamento: nada a limpar */
      }
    }
  };

  // ---------- chamadas HTTP ----------

  function mensagemSemConexao() {
    const dica =
      window.location.protocol === 'file:'
        ? ' A página foi aberta direto do arquivo (file://): abra-a por um servidor local, como http://localhost:4400.'
        : '';
    return 'Não foi possível falar com o servidor (' + URL_API + '). Confirme se o backend está rodando (npm run dev).' + dica;
  }

  function montarUrl(caminho, consulta) {
    const url = new URL(URL_API + caminho);
    if (consulta) {
      Object.keys(consulta).forEach(function (chave) {
        const valor = consulta[chave];
        if (valor === undefined || valor === null || valor === '') return;
        url.searchParams.set(chave, String(valor));
      });
    }
    return url.toString();
  }

  function depurar(metodo, caminho, status, duracaoMs, idRequisicao) {
    if (!DEPURAR || !window.console) return;
    const linha =
      '[API] ' + metodo + ' ' + caminho + ' → ' + (status || 'sem resposta') + ' · ' + duracaoMs + ' ms' +
      (idRequisicao ? ' · requisição #' + idRequisicao.slice(0, 8) : '');
    (status >= 400 || !status ? console.warn : console.info).call(console, linha);
  }

  /**
   * Faz a chamada à API e devolve o JSON (ou null, no 204). Em erro lança ErroApi.
   * opcoes: { corpo, consulta, semToken, ignorar401 }
   */
  async function chamar(metodo, caminho, opcoes) {
    const { corpo, consulta, semToken, ignorar401 } = opcoes || {};
    const sessao = semToken ? null : Sessao.obter();

    const cabecalhos = { Accept: 'application/json' };
    if (sessao) cabecalhos.Authorization = 'Bearer ' + sessao.token;
    if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';

    const controlador = new AbortController();
    const relogio = setTimeout(function () {
      controlador.abort();
    }, TEMPO_LIMITE_MS);
    const inicio = performance.now();

    let resposta;
    try {
      resposta = await fetch(montarUrl(caminho, consulta), {
        method: metodo,
        headers: cabecalhos,
        body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
        signal: controlador.signal
      });
    } catch (erro) {
      depurar(metodo, caminho, 0, Math.round(performance.now() - inicio));
      if (erro && erro.name === 'AbortError') {
        throw new ErroApi(0, 'TEMPO_ESGOTADO', 'O servidor demorou demais para responder. Tente novamente.');
      }
      throw new ErroApi(0, 'SEM_CONEXAO', mensagemSemConexao());
    } finally {
      clearTimeout(relogio);
    }

    const duracaoMs = Math.round(performance.now() - inicio);
    const idRequisicao = resposta.headers.get('X-Request-Id');
    depurar(metodo, caminho, resposta.status, duracaoMs, idRequisicao);

    let dados = null;
    if (resposta.status !== 204) {
      try {
        dados = await resposta.json();
      } catch (e) {
        dados = null;
      }
    }

    if (!resposta.ok) {
      const info = (dados && dados.erro) || {};
      if (resposta.status === 401 && sessao && !ignorar401) {
        Sessao.encerrar();
        if (typeof DB.aoSessaoExpirar === 'function') DB.aoSessaoExpirar();
      }
      throw new ErroApi(
        resposta.status,
        info.codigo || 'ERRO',
        info.mensagem || 'O servidor respondeu com um erro inesperado (' + resposta.status + ').',
        info.detalhes,
        info.idRequisicao || idRequisicao
      );
    }
    return dados;
  }

  /** Percorre todas as páginas de uma listagem (para preencher seletores). */
  async function listarTodas(caminho, consulta) {
    const itens = [];
    let pagina = 1;
    for (;;) {
      const resposta = await chamar('GET', caminho, { consulta: Object.assign({}, consulta, { pagina: pagina, limite: 100 }) });
      itens.push.apply(itens, resposta.itens);
      if (pagina >= resposta.totalPaginas || pagina >= 50) break;
      pagina += 1;
    }
    return itens;
  }

  // ---------- entidades ----------

  const Sistema = {
    saude: function () {
      return chamar('GET', '/saude', { semToken: true });
    }
  };

  const Auth = {
    entrar: function (papel, email, senha) {
      return chamar('POST', '/autenticacao/entrar', { corpo: { papel: papel, email: email, senha: senha }, semToken: true });
    },
    sair: function () {
      return chamar('POST', '/autenticacao/sair', { ignorar401: true });
    },
    eu: function () {
      return chamar('GET', '/autenticacao/eu');
    },
    alterarSenha: function (dados) {
      return chamar('PUT', '/autenticacao/senha', { corpo: dados });
    }
  };

  const Painel = {
    obter: function () {
      return chamar('GET', '/painel');
    }
  };

  const Organizacoes = {
    listar: function (consulta) {
      return chamar('GET', '/organizacoes', { consulta: consulta });
    },
    criar: function (dados) {
      return chamar('POST', '/organizacoes', { corpo: dados });
    },
    atualizar: function (id, dados) {
      return chamar('PUT', '/organizacoes/' + id, { corpo: dados });
    },
    excluir: function (id) {
      return chamar('DELETE', '/organizacoes/' + id, { consulta: { confirmar: 'true' } });
    },
    listarAdministradores: function (id) {
      return chamar('GET', '/organizacoes/' + id + '/administradores');
    },
    criarAdministrador: function (id, dados) {
      return chamar('POST', '/organizacoes/' + id + '/administradores', { corpo: dados });
    }
  };

  const Administradores = {
    atualizar: function (id, dados) {
      return chamar('PUT', '/administradores/' + id, { corpo: dados });
    },
    excluir: function (id) {
      return chamar('DELETE', '/administradores/' + id);
    }
  };

  const Profissionais = {
    listar: function (consulta) {
      return chamar('GET', '/profissionais', { consulta: consulta });
    },
    listarTodos: function () {
      return listarTodas('/profissionais');
    },
    criar: function (dados) {
      return chamar('POST', '/profissionais', { corpo: dados });
    },
    atualizar: function (id, dados) {
      return chamar('PUT', '/profissionais/' + id, { corpo: dados });
    },
    excluir: function (id) {
      return chamar('DELETE', '/profissionais/' + id);
    },
    redefinirSenha: function (id) {
      return chamar('POST', '/profissionais/' + id + '/redefinir-senha');
    }
  };

  const Pacientes = {
    listar: function (consulta) {
      return chamar('GET', '/pacientes', { consulta: consulta });
    },
    listarTodos: function () {
      return listarTodas('/pacientes');
    },
    obter: function (id) {
      return chamar('GET', '/pacientes/' + id);
    },
    criar: function (dados) {
      return chamar('POST', '/pacientes', { corpo: dados });
    },
    atualizar: function (id, dados) {
      return chamar('PUT', '/pacientes/' + id, { corpo: dados });
    },
    excluir: function (id) {
      return chamar('DELETE', '/pacientes/' + id);
    },
    redefinirSenha: function (id) {
      return chamar('POST', '/pacientes/' + id + '/redefinir-senha');
    },
    // ficha clínica (somente o profissional responsável)
    historico: function (id, consulta) {
      return chamar('GET', '/pacientes/' + id + '/historico', { consulta: consulta });
    },
    evolucoes: function (id, consulta) {
      return chamar('GET', '/pacientes/' + id + '/evolucoes', { consulta: consulta });
    },
    criarEvolucao: function (id, dados) {
      return chamar('POST', '/pacientes/' + id + '/evolucoes', { corpo: dados });
    },
    recomendacoes: function (id, consulta) {
      return chamar('GET', '/pacientes/' + id + '/recomendacoes', { consulta: consulta });
    },
    todasAsRecomendacoes: function (id) {
      return listarTodas('/pacientes/' + id + '/recomendacoes');
    },
    recomendar: function (id, conteudoId) {
      return chamar('POST', '/pacientes/' + id + '/recomendacoes', { corpo: { conteudoId: conteudoId } });
    },
    removerRecomendacao: function (id, recomendacaoId) {
      return chamar('DELETE', '/pacientes/' + id + '/recomendacoes/' + recomendacaoId);
    }
  };

  const Agenda = {
    listar: function (consulta) {
      return chamar('GET', '/agenda', { consulta: consulta });
    },
    obter: function (id) {
      return chamar('GET', '/agenda/' + id);
    },
    criarHorario: function (dados) {
      return chamar('POST', '/agenda', { corpo: dados });
    },
    confirmar: function (id) {
      return chamar('POST', '/agenda/' + id + '/confirmar');
    },
    recusar: function (id) {
      return chamar('POST', '/agenda/' + id + '/recusar');
    },
    cancelar: function (id) {
      return chamar('POST', '/agenda/' + id + '/cancelar');
    },
    registrar: function (id, dadosClinicos) {
      return chamar('POST', '/agenda/' + id + '/registrar', { corpo: dadosClinicos });
    },
    excluir: function (id) {
      return chamar('DELETE', '/agenda/' + id);
    }
  };

  const Consultas = {
    disponiveis: function (consulta) {
      return chamar('GET', '/consultas/disponiveis', { consulta: consulta });
    },
    minhas: function (consulta) {
      return chamar('GET', '/consultas/minhas', { consulta: consulta });
    },
    historico: function (consulta) {
      return chamar('GET', '/consultas/historico', { consulta: consulta });
    },
    solicitar: function (id) {
      return chamar('POST', '/consultas/' + id + '/solicitar');
    },
    cancelarSolicitacao: function (id) {
      return chamar('POST', '/consultas/' + id + '/cancelar-solicitacao');
    }
  };

  const Notificacoes = {
    // profissional
    enviadas: function (consulta) {
      return chamar('GET', '/notificacoes', { consulta: consulta });
    },
    enviar: function (dados) {
      return chamar('POST', '/notificacoes', { corpo: dados });
    },
    /** Corrige tipo, título e mensagem; o destinatário não muda depois de enviada. */
    atualizar: function (id, dados) {
      return chamar('PUT', '/notificacoes/' + id, { corpo: dados });
    },
    excluir: function (id) {
      return chamar('DELETE', '/notificacoes/' + id);
    },
    // paciente
    minhas: function (consulta) {
      return chamar('GET', '/notificacoes/minhas', { consulta: consulta });
    },
    contarNaoLidas: function () {
      return chamar('GET', '/notificacoes/minhas/nao-lidas');
    },
    marcarComoLida: function (id) {
      return chamar('POST', '/notificacoes/' + id + '/lida');
    },
    marcarTodasComoLidas: function () {
      return chamar('POST', '/notificacoes/lidas');
    }
  };

  const Conteudos = {
    listar: function (consulta) {
      return chamar('GET', '/conteudos', { consulta: consulta });
    },
    listarTodos: function () {
      return listarTodas('/conteudos');
    },
    criar: function (dados) {
      return chamar('POST', '/conteudos', { corpo: dados });
    },
    atualizar: function (id, dados) {
      return chamar('PUT', '/conteudos/' + id, { corpo: dados });
    },
    excluir: function (id) {
      return chamar('DELETE', '/conteudos/' + id);
    },
    // paciente
    recomendados: function (consulta) {
      return chamar('GET', '/conteudos/recomendados', { consulta: consulta });
    }
  };

  const DB = {
    URL_API: URL_API,
    CHAVES: CHAVES,
    ErroApi: ErroApi,
    /** Preenchida pela camada de aplicação: o que fazer quando o servidor recusar o token (sessão expirada). */
    aoSessaoExpirar: null,
    Sessao: Sessao,
    Sistema: Sistema,
    Auth: Auth,
    Painel: Painel,
    Organizacoes: Organizacoes,
    Administradores: Administradores,
    Profissionais: Profissionais,
    Pacientes: Pacientes,
    Agenda: Agenda,
    Consultas: Consultas,
    Notificacoes: Notificacoes,
    Conteudos: Conteudos
  };

  window.DB = DB;
})(window);
