import { ApiError } from "./errors";

/**
 * Cliente HTTP único do aplicativo.
 *
 * A camada de serviços (`src/services`) chama estas funções; nenhuma tela chama
 * `fetch` direto. Aqui moram três coisas e nada mais: descobrir o endereço da
 * API, anexar a identidade de quem chama, e traduzir falha de rede ou status de
 * erro em `ApiError`.
 */

/* -------------------------------------------------------------------------- */
/* Endereço da API                                                            */
/* -------------------------------------------------------------------------- */

const API_URL_PADRAO = "https://api-fideliza.nexta.click";

/**
 * O restante do app já inclui `/api` nos caminhos. Aceita tanto a raiz quanto
 * `https://api-fideliza.nexta.click/api/` sem duplicar esse segmento.
 */
const normalizarUrlBase = (url: string) => url.trim().replace(/\/+$/, "").replace(/\/api$/, "");

export const API_URL = normalizarUrlBase(process.env.EXPO_PUBLIC_API_URL || API_URL_PADRAO);

/* -------------------------------------------------------------------------- */
/* Identidade de quem chama                                                   */
/* -------------------------------------------------------------------------- */

/** Token persistido no SecureStore e validado no servidor a cada requisição. */
function cabecalhosDaSessao(): Record<string, string> {
  // `require` tardio, e não `import`: o store importa os tipos dos serviços, que
  // importam este arquivo. Em ciclo de import estático um dos lados chega vazio.
  const { useSession } = require("../../stores/session") as typeof import("../../stores/session");
  const { session } = useSession.getState();

  if (!session) return {};

  const cabecalhos: Record<string, string> = {};
  if (session.token) cabecalhos.Authorization = `Bearer ${session.token}`;
  if (session.empresaAtivaId) cabecalhos["X-Empresa-Id"] = session.empresaAtivaId;
  return cabecalhos;
}

/* -------------------------------------------------------------------------- */
/* Query string                                                               */
/* -------------------------------------------------------------------------- */

export type ValorDeQuery =
  | string
  | number
  | boolean
  | null
  | undefined
  | Array<string | number>;

/**
 * Monta a query string ignorando filtro não preenchido, para a URL refletir só
 * o que o usuário realmente selecionou — e para a chave de cache do TanStack
 * Query não variar por causa de um campo vazio.
 */
export function montarQuery(params: Record<string, ValorDeQuery> = {}): string {
  const busca = new URLSearchParams();

  for (const [chave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === null || valor === "") continue;

    if (Array.isArray(valor)) {
      // Array vazio não deve virar `chave=`, que o servidor leria como filtro.
      for (const item of valor) {
        if (item === "" || item === null || item === undefined) continue;
        busca.append(chave, String(item));
      }
      continue;
    }

    busca.set(chave, String(valor));
  }

  const query = busca.toString();
  return query ? `?${query}` : "";
}

/* -------------------------------------------------------------------------- */
/* Requisição                                                                 */
/* -------------------------------------------------------------------------- */

/** Corpo de erro devolvido pela API em Java. */
interface ErroDaApi {
  codigo?: string;
  mensagem?: string;
  errosPorCampo?: Record<string, string>;
}

async function comoApiError(resposta: Response): Promise<ApiError> {
  let corpo: ErroDaApi = {};
  try {
    corpo = (await resposta.json()) as ErroDaApi;
  } catch {
    // Resposta sem JSON (ex. 502 de proxy): cai no genérico por status.
  }

  if (corpo.mensagem) {
    return new ApiError(
      corpo.codigo ?? "SERVIDOR",
      corpo.mensagem,
      resposta.status,
      corpo.errosPorCampo,
    );
  }

  switch (resposta.status) {
    case 401:
      return ApiError.naoAutorizado();
    case 403:
      return ApiError.semPermissao();
    case 404:
      return ApiError.naoEncontrado();
    case 409:
      return ApiError.conflito();
    default:
      return ApiError.servidor();
  }
}

async function requisitar<T>(caminho: string, init?: RequestInit): Promise<T> {
  let resposta: Response;

  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...cabecalhosDaSessao(),
        ...init?.headers,
      },
    });
  } catch {
    // `fetch` só rejeita quando a requisição não chegou ao servidor.
    throw ApiError.rede(API_URL);
  }

  if (!resposta.ok) {
    if (resposta.status === 401 && !caminho.startsWith("/api/auth/")) {
      const { useSession } = require("../../stores/session") as typeof import("../../stores/session");
      await useSession.getState().clear();
    }
    throw await comoApiError(resposta);
  }

  // 204 é a resposta das baixas (`entregar`, `cancelar`): sucesso sem corpo.
  if (resposta.status === 204) return undefined as T;

  /*
   * Corpo vazio com 2xx também é sucesso sem conteúdo.
   *
   * Nem toda rota que não devolve nada responde 204 — método `void` no Spring sai
   * como 200 com corpo vazio. Chamar `json()` nisso estoura "JSON Parse error",
   * que aparece na tela como se o cliente não tivesse sido salvo, quando foi.
   * Ler como texto primeiro custa nada e tira essa classe de erro do caminho.
   */
  const texto = await resposta.text();
  if (!texto) return undefined as T;

  return JSON.parse(texto) as T;
}

const comCorpo = (metodo: string) =>
  function <T>(caminho: string, corpo?: unknown, init?: RequestInit): Promise<T> {
    return requisitar<T>(caminho, {
      ...init,
      method: metodo,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  };

export const api = {
  get: <T>(caminho: string, init?: RequestInit) =>
    requisitar<T>(caminho, { ...init, method: "GET" }),
  post: comCorpo("POST"),
  put: comCorpo("PUT"),
  patch: comCorpo("PATCH"),
  delete: <T>(caminho: string, init?: RequestInit) =>
    requisitar<T>(caminho, { ...init, method: "DELETE" }),
};
