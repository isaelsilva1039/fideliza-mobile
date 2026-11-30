import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { consultarFaturas } from "../services";
import { useAssinatura } from "../hooks/use-queries";
import { Apoio, Texto, Titulo } from "./ui/base";
import { Botao } from "./ui/Botao";
import { PagamentoFatura } from "./PagamentoFatura";
import { spacing } from "../theme";
export function PagamentoPendentePlano({ empresaId }: { empresaId: string }) {
  const subscription = useAssinatura();
  const enabled = Boolean(
    empresaId &&
    subscription.data?.pagamentoConfigurado &&
    subscription.data.possuiClienteStripe,
  );
  const query = useQuery({
    queryKey: [empresaId, "faturas", "open", null],
    queryFn: () => consultarFaturas(null, "open"),
    enabled,
    staleTime: 15_000,
  });
  if (!enabled) return null;
  if (query.isError)
    return (
      <View>
        <Apoio>Não foi possível consultar a cobrança pendente.</Apoio>
        <Botao
          titulo="Tentar novamente"
          variante="sutil"
          onPress={() => void query.refetch()}
        />
      </View>
    );
  if (query.isPending) return <Apoio>Verificando pagamentos pendentes…</Apoio>;
  const invoice = query.data.itens.find((i) => i.saldoCentavos > 0);
  if (!invoice) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <Titulo nivel={3}>Pagamento pendente</Titulo>
      <Texto>
        {new Intl.NumberFormat("pt-BR", {
          style: "currency",
          currency: invoice.moeda.toUpperCase(),
        }).format(invoice.saldoCentavos / 100)}
      </Texto>
      <Apoio>A confirmação e a atualização do plano são automáticas.</Apoio>
      <PagamentoFatura
        key={`${empresaId}:${invoice.id}`}
        id={invoice.id}
        empresaId={empresaId}
      />
      {query.data.possuiMais || query.data.itens.length > 1 ? (
        <Apoio>Há outras cobranças em aberto. Consulte a aba Faturas.</Apoio>
      ) : null}
    </View>
  );
}
