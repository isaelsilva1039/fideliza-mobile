import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Linking, Modal, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Apoio, Cartao, Texto, Titulo } from "./ui/base";
import { PagamentoFatura } from "./PagamentoFatura";
import { Botao } from "./ui/Botao";
import { Seletor } from "./ui/formulario";
import { consultarFaturas } from "../services";
import type { Invoice } from "../services/contrato";
import { colors, spacing } from "../theme";

const labels: Record<string, string> = {
  paid: "Paga",
  open: "Em aberto",
  draft: "Rascunho",
  uncollectible: "Não paga",
  void: "Cancelada",
};
const money = (value: number, currency: string) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(value / 100);
const date = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("pt-BR") : "—";

export function Faturas({ empresaId }: { empresaId: string }) {
  const [nav, setNav] = useState<{
    status: string;
    cursors: (string | null)[];
    index: number;
  }>({ status: "all", cursors: [null], index: 0 });
  const [detail, setDetail] = useState<Invoice | null>(null);
  const query = useQuery({
    queryKey: [empresaId, "faturas", nav.status, nav.cursors[nav.index]],
    queryFn: () =>
      consultarFaturas(
        nav.cursors[nav.index],
        nav.status === "all" ? undefined : nav.status,
      ),
    staleTime: 30_000,
    enabled: Boolean(empresaId),
  });
  const data = query.data;
  return (
    <View style={{ gap: spacing.md }}>
      <Titulo nivel={3}>Histórico de faturas</Titulo>
      <Apoio>
        Seus pagamentos e cobranças, consultados diretamente na conta da sua
        empresa.
      </Apoio>
      <Seletor
        valor={nav.status}
        opcoes={[
          { valor: "all", rotulo: "Todas" },
          { valor: "paid", rotulo: "Pagas" },
          { valor: "open", rotulo: "Em aberto" },
        ]}
        onChange={(status) => setNav({ status, cursors: [null], index: 0 })}
      />
      <Botao
        titulo="Atualizar faturas"
        variante="sutil"
        carregando={query.isFetching}
        onPress={() => void query.refetch()}
      />
      {query.isError ? (
        <Cartao>
          <Apoio>Não foi possível consultar suas faturas.</Apoio>
          <Botao
            titulo="Tentar novamente"
            onPress={() => void query.refetch()}
          />
        </Cartao>
      ) : query.isPending ? (
        <Apoio>Carregando faturas…</Apoio>
      ) : !data?.pagamentoConfigurado ? (
        <Cartao>
          <Titulo nivel={3}>Histórico ainda indisponível</Titulo>
          <Apoio>
            A plataforma precisa concluir a configuração do pagamento para
            consultar suas faturas.
          </Apoio>
        </Cartao>
      ) : !data.itens.length ? (
        <Cartao>
          <Titulo nivel={3}>Nenhuma fatura encontrada</Titulo>
          <Apoio>
            As faturas aparecerão aqui assim que forem emitidas para sua
            empresa.
          </Apoio>
        </Cartao>
      ) : (
        data.itens.map((invoice) => (
          <Cartao key={invoice.id}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: spacing.sm,
              }}
            >
              <Titulo nivel={3} style={{ flex: 1 }}>
                {invoice.numero || "Fatura"}
              </Titulo>
              <Texto
                style={{
                  color:
                    invoice.situacao === "paid" ? colors.success : colors.muted,
                }}
              >
                {labels[invoice.situacao] ?? invoice.situacao}
              </Texto>
            </View>
            <Texto style={{ fontSize: 22, fontWeight: "700" }}>
              {money(invoice.totalCentavos, invoice.moeda)}
            </Texto>
            <Apoio>Emissão: {date(invoice.emitidaEm)}</Apoio>
            <Apoio>
              Pago: {money(invoice.pagoCentavos, invoice.moeda)} ·{" "}
              {date(invoice.pagaEm)}
            </Apoio>
            <Botao
              titulo={
                invoice.situacao === "open" && invoice.saldoCentavos > 0
                  ? "Pagar fatura"
                  : "Ver detalhes"
              }
              variante="secundario"
              onPress={() => setDetail(invoice)}
            />
          </Cartao>
        ))
      )}
      {data?.pagamentoConfigurado ? (
        <View style={{ gap: spacing.sm }}>
          <Apoio>
            Página {nav.index + 1} · {data.itens.length} faturas
          </Apoio>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              gap: spacing.sm,
            }}
          >
            <Botao
              titulo="Anterior"
              variante="secundario"
              desabilitado={nav.index === 0 || query.isFetching}
              onPress={() => setNav((s) => ({ ...s, index: s.index - 1 }))}
            />
            <Botao
              titulo="Próxima"
              variante="secundario"
              desabilitado={
                !data.possuiMais || !data.proximoCursor || query.isFetching
              }
              onPress={() =>
                setNav((s) => ({
                  ...s,
                  cursors: [
                    ...s.cursors.slice(0, s.index + 1),
                    data.proximoCursor!,
                  ],
                  index: s.index + 1,
                }))
              }
            />
          </View>
        </View>
      ) : null}
      <Modal
        visible={detail !== null}
        animationType="slide"
        onRequestClose={() => setDetail(null)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <ScrollView
            contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
          >
            <Titulo>{detail?.numero || "Detalhes da fatura"}</Titulo>
            <Botao
              titulo="Voltar"
              variante="sutil"
              onPress={() => setDetail(null)}
            />
            {detail ? (
              <Cartao>
                <Texto>{labels[detail.situacao] ?? detail.situacao}</Texto>
                <Apoio>Emissão: {date(detail.emitidaEm)}</Apoio>
                <Apoio>
                  Vencimento:{" "}
                  {detail.vencimentoEm
                    ? date(detail.vencimentoEm)
                    : "Cobrança automática"}
                </Apoio>
                <Apoio>Pagamento confirmado: {date(detail.pagaEm)}</Apoio>
                <Texto>
                  Total: {money(detail.totalCentavos, detail.moeda)}
                </Texto>
                <Texto>
                  Valor pago: {money(detail.pagoCentavos, detail.moeda)}
                </Texto>
                <Texto>
                  Saldo em aberto: {money(detail.saldoCentavos, detail.moeda)}
                </Texto>
                {detail.situacao === "open" && detail.saldoCentavos > 0 ? (
                  <PagamentoFatura
                    key={detail.id}
                    id={detail.id}
                    empresaId={empresaId}
                  />
                ) : null}
                {detail.pdfUrl?.startsWith("https://") ? (
                  <Botao
                    titulo="Baixar PDF"
                    variante="secundario"
                    onPress={() => void Linking.openURL(detail.pdfUrl!)}
                  />
                ) : null}
              </Cartao>
            ) : null}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
