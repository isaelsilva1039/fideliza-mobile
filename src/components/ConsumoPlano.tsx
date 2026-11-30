import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Apoio, Cartao, Texto, Titulo } from "./ui/base";
import { Botao } from "./ui/Botao";
import { pode } from "../constants/permissoes";
import { useConsumoPlano } from "../hooks/use-queries";
import { useUsuario } from "../stores/session";
import { colors, spacing } from "../theme";
import type { ConsumoPlano as DadosConsumo } from "../services/contrato";

const status = {
  NORMAL: "Dentro do limite", ATENCAO: "Perto do limite", ATINGIDO: "Limite atingido",
  ILIMITADO: "Ilimitado", NAO_INCLUIDO: "Não incluído no plano",
};

export function ConsumoPlano() {
  const usuario = useUsuario();
  const permitido = pode(usuario, "configuracoes.gerenciar");
  const query = useConsumoPlano(permitido);
  if (!permitido) return null;
  return <Cartao>
    <Titulo nivel={3}>Consumo do plano{query.data?.planoNome ? ` · ${query.data.planoNome}` : ""}</Titulo>
    {query.isError ? <View style={{ gap: spacing.sm }}><Apoio>Não foi possível consultar o consumo do plano.</Apoio><Botao titulo="Tentar novamente" onPress={() => void query.refetch()} /></View>
      : query.isPending ? <Apoio>Carregando consumo…</Apoio>
      : !query.data.planoId ? <Apoio>Sua empresa ainda não tem um plano definido. Fale com o responsável pela plataforma para definir os limites.</Apoio>
      : <View style={{ gap: spacing.lg }}>
        {query.data.recursos.map((recurso) => <Medidor key={recurso.chave} recurso={recurso} />)}
        <Apoio>Clientes e campanhas: total cadastrado. Usuários: contas ativas, sem o master. Avisos WhatsApp: envios bem-sucedidos neste mês. A cota renova em {new Date(`${query.data.proximaRenovacaoWhatsapp}T12:00:00`).toLocaleDateString("pt-BR")}.</Apoio>
        <Botao titulo={query.isFetching ? "Atualizando…" : "Atualizar consumo"} onPress={() => void query.refetch()} carregando={query.isFetching} />
      </View>}
  </Cartao>;
}

function Medidor({ recurso }: { recurso: DadosConsumo["recursos"][number] }) {
  const limitado = recurso.limite != null && recurso.limite > 0;
  const percentual = Math.min(100, Math.max(0, recurso.percentual ?? 0));
  const cor = recurso.situacao === "ATINGIDO" ? colors.danger : recurso.situacao === "ATENCAO" ? colors.warning : limitado ? colors.success : colors.muted;
  const restantes = limitado ? Math.max(0, recurso.limite! - recurso.utilizado) : null;
  const excedidos = limitado ? Math.max(0, recurso.utilizado - recurso.limite!) : 0;
  const circunferencia = 2 * Math.PI * 42;
  return <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surfaceMuted }}>
    <View accessibilityRole={limitado ? "progressbar" : undefined} accessibilityLabel={recurso.nome} accessibilityValue={limitado ? { min: 0, max: recurso.limite!, now: Math.min(recurso.utilizado, recurso.limite!), text: `${recurso.utilizado} de ${recurso.limite}, ${recurso.percentual}%, ${status[recurso.situacao]}` } : undefined} style={{ width: 104, height: 104, alignItems: "center", justifyContent: "center" }}>
      <Svg width={104} height={104} viewBox="0 0 100 100" style={{ position: "absolute" }} accessible={false}>
        <Circle cx={50} cy={50} r={42} fill="none" stroke={colors.border} strokeWidth={8} />
        {percentual > 0 ? <Circle cx={50} cy={50} r={42} fill="none" stroke={cor} strokeWidth={8} strokeLinecap="round" strokeDasharray={circunferencia} strokeDashoffset={circunferencia * (1 - percentual / 100)} rotation={-90} origin="50, 50" /> : null}
      </Svg>
      <Texto style={{ color: cor, fontSize: limitado ? 23 : 30, fontWeight: "700" }}>{limitado ? `${(recurso.percentual ?? 0).toLocaleString("pt-BR")}%` : recurso.situacao === "ILIMITADO" ? "∞" : "—"}</Texto>
      <Apoio style={{ fontSize: 10 }}>{limitado ? "utilizado" : recurso.situacao === "ILIMITADO" ? "sem limite" : "não incluído"}</Apoio>
    </View>
    <View style={{ flex: 1, gap: spacing.xs }}>
      <Titulo nivel={3}>{recurso.nome}</Titulo>
      <Texto>{recurso.utilizado.toLocaleString("pt-BR")}{recurso.limite != null ? ` de ${recurso.limite.toLocaleString("pt-BR")}` : " utilizados"}</Texto>
      <Apoio style={{ color: cor }}>{status[recurso.situacao]}</Apoio>
      {restantes !== null ? <Apoio>{excedidos > 0 ? `${excedidos.toLocaleString("pt-BR")} acima do limite` : `${restantes.toLocaleString("pt-BR")} disponíveis`}</Apoio> : null}
    </View>
  </View>;
}
