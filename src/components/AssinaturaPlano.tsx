import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppState, Linking, Modal, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Apoio, Cartao, Texto, Titulo } from "./ui/base";
import { Botao } from "./ui/Botao";
import { pode } from "../constants/permissoes";
import { useAssinatura } from "../hooks/use-queries";
import * as servico from "../services";
import { useUsuario } from "../stores/session";
import { avisar } from "../stores/avisos";
import { mensagemDoErro } from "../lib/api/errors";
import { moeda } from "../lib/format";
import { colors, spacing } from "../theme";

const labels = {
  EM_TESTE: "Teste grátis de 7 dias",
  TESTE_EXPIRADO: "Teste grátis encerrado",
  SEM_PLANO: "Sem plano",
  PENDENTE: "Aguardando pagamento",
  ATIVA: "Assinatura ativa",
  CARENCIA: "Plano expirado · em carência",
  BLOQUEADA: "Plano expirado · bloqueado",
};
const data = (value?: string | null) =>
  value ? new Date(value).toLocaleString("pt-BR") : "Aguardando pagamento";

export function AvisoAssinatura() {
  const query = useAssinatura();
  const usuario = useUsuario();
  if (usuario?.perfil === "DONO" || !query.data || query.data.situacao === "ATIVA") return null;
  const s = query.data;
  return (
    <View
      accessibilityRole="alert"
      style={{
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        backgroundColor: s.liberado
          ? colors.warningSubtle
          : colors.dangerSubtle,
      }}
    >
      <Texto
        style={{ color: s.liberado ? colors.warningForeground : colors.danger }}
      >
        {labels[s.situacao]}
      </Texto>
      <Apoio>
        {s.situacao === "EM_TESTE"
          ? `Seu teste grátis termina em ${data(s.testeFimEm)}. Sem cobrança automática.`
          : s.situacao === "TESTE_EXPIRADO"
            ? "Os 7 dias grátis terminaram. Contrate um plano em Meu plano para liberar suas atividades e seus dados."
            : s.situacao === "CARENCIA"
          ? `Regularize até ${data(s.fimCarencia)} para evitar bloqueio.`
          : "Novos lançamentos e cadastros indisponíveis. Peça ao administrador para regularizar em Meu plano."}
      </Apoio>
    </View>
  );
}

export function AssinaturaPlano() {
  const usuario = useUsuario();
  const allowed = pode(usuario, "configuracoes.gerenciar");
  const query = useAssinatura(allowed);
  const [showPlans, setShowPlans] = useState(false);
  const [busy, setBusy] = useState(false);
  const plans = useQuery({
    queryKey: ["planos-contratacao"],
    queryFn: servico.planosContratacao,
    enabled: allowed && showPlans,
  });
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active" && allowed) void query.refetch();
    });
    return () => listener.remove();
  }, [allowed, query.refetch]);
  if (!allowed) return null;
  async function pagar(planoId?: string) {
    setBusy(true);
    try {
      const { url } = planoId
        ? await servico.contratarPlano(planoId)
        : await servico.portalPagamento();
      if (!/^https:\/\/(checkout|billing)\.stripe\.com\//.test(url))
        throw new Error("Endereço de pagamento inválido.");
      await Linking.openURL(url);
    } catch (e) {
      avisar.erro(mensagemDoErro(e));
    } finally {
      setBusy(false);
    }
  }
  const s = query.data;
  return (
    <>
      <Cartao>
        <Titulo nivel={3}>
          Meu plano{s?.planoNome ? ` · ${s.planoNome}` : ""}
        </Titulo>
        {query.isError ? (
          <>
            <Apoio>Não foi possível consultar a assinatura.</Apoio>
            <Botao
              titulo="Tentar novamente"
              onPress={() => void query.refetch()}
            />
          </>
        ) : !s ? (
          <Apoio>Carregando assinatura…</Apoio>
        ) : (
          <>
            <Texto
              style={{
                color:
                  s.situacao === "ATIVA"
                    ? colors.success
                    : s.liberado
                      ? colors.warningForeground
                      : colors.danger,
              }}
            >
              {labels[s.situacao]}
            </Texto>
            {s.situacao === "EM_TESTE" || s.situacao === "TESTE_EXPIRADO" ? <>
              <Apoio>Início do teste: {data(s.testeInicioEm)}</Apoio>
              <Apoio>Fim dos 7 dias grátis: {data(s.testeFimEm)}</Apoio>
              <Apoio>Sem cartão e sem cobrança automática durante o teste.</Apoio>
            </> : <>
              <Apoio>Início: {data(s.inicioEm)}</Apoio>
              <Apoio>Vencimento do período pago: {data(s.vencimentoEm)}</Apoio>
              <Apoio>Fim da carência de 10 dias: {data(s.fimCarencia)}</Apoio>
            </>}
            <Apoio>
              {s.situacao === "EM_TESTE" || s.situacao === "TESTE_EXPIRADO" ? "O teste respeita os limites do plano escolhido. Ao terminar, contrate um plano para continuar. Se contratar agora, o período pago começa após confirmar o pagamento." : "Cobrança recorrente. O acesso é renovado após a confirmação do pagamento pela Stripe."}
              {s.cancelada
                ? " Assinatura cancelada; não haverá nova cobrança."
                : ""}
            </Apoio>
            {!s.pagamentoConfigurado ? (
              <Apoio>
                O pagamento ainda não foi configurado pela plataforma. Fale com
                o responsável.
              </Apoio>
            ) : (
              <>
                {s.planoId && s.situacao !== "ATIVA" ? (
                  <Botao
                    titulo={
                      s.situacao === "EM_TESTE" || s.situacao === "TESTE_EXPIRADO"
                        ? "Contratar plano"
                        : s.situacao === "PENDENTE"
                        ? "Pagar e ativar plano"
                        : "Regularizar assinatura"
                    }
                    carregando={busy}
                    onPress={() => void pagar(s.planoId!)}
                  />
                ) : null}
                {s.possuiClienteStripe ? (
                  <Botao
                    titulo="Gerenciar pagamento"
                    variante="secundario"
                    carregando={busy}
                    onPress={() => void pagar()}
                  />
                ) : null}
              </>
            )}
            <Botao
              titulo="Ver planos"
              variante="secundario"
              onPress={() => setShowPlans(true)}
            />
            <Botao
              titulo="Atualizar situação"
              variante="sutil"
              carregando={query.isFetching}
              onPress={() => void query.refetch()}
            />
          </>
        )}
      </Cartao>
      <Modal
        visible={showPlans}
        animationType="slide"
        onRequestClose={() => setShowPlans(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <ScrollView
            contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
          >
            <Titulo>Planos disponíveis</Titulo>
            <Botao
              titulo="Voltar"
              variante="sutil"
              onPress={() => setShowPlans(false)}
            />
            {plans.isError ? (
              <Botao
                titulo="Tentar novamente"
                onPress={() => void plans.refetch()}
              />
            ) : plans.isPending ? (
              <Apoio>Carregando planos…</Apoio>
            ) : (
              plans.data.map((plan) => (
                <Cartao key={plan.id}>
                  <Titulo nivel={3}>{plan.nome}</Titulo>
                  <Texto>
                    {moeda(plan.precoCentavos)} /{" "}
                    {plan.periodicidade === "ANUAL" ? "ano" : "mês"}
                  </Texto>
                  <Apoio>{plan.descricao}</Apoio>
                  <Botao
                    titulo={
                      s?.situacao === "ATIVA" && s.planoId === plan.id
                        ? "Plano atual"
                        : "Contratar"
                    }
                    desabilitado={
                      !s?.pagamentoConfigurado ||
                      (s?.situacao === "ATIVA" && s.planoId === plan.id)
                    }
                    carregando={busy}
                    onPress={() => void pagar(plan.id)}
                  />
                </Cartao>
              ))
            )}
            <Apoio>
              Valores para novas contratações. Consulte suas faturas para ver o
              preço já contratado. Para mudar o plano, cancele a assinatura
              atual no portal e aguarde o fim do período pago.
            </Apoio>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
