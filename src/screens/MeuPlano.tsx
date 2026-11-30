import { useState } from "react";
import { ScrollView } from "react-native";
import { PagamentoPendentePlano } from "../components/PagamentoPendentePlano";
import { AssinaturaPlano } from "../components/AssinaturaPlano";
import { ConsumoPlano } from "../components/ConsumoPlano";
import { Faturas } from "../components/Faturas";
import { Seletor } from "../components/ui/formulario";
import { Apoio } from "../components/ui/base";
import { useEmpresaAtivaId, useUsuario } from "../stores/session";
import { pode } from "../constants/permissoes";
import { spacing } from "../theme";
export function MeuPlano() {
  const [tab, setTab] = useState("assinatura");
  const empresaId = useEmpresaAtivaId();
  const usuario = useUsuario();
  if (!pode(usuario, "configuracoes.gerenciar"))
    return (
      <Apoio>
        Somente o administrador pode consultar o plano e as faturas.
      </Apoio>
    );
  return (
    <ScrollView
      contentContainerStyle={{
        padding: spacing.md,
        paddingBottom: 150,
        gap: spacing.lg,
      }}
    >
      <Seletor
        valor={tab}
        onChange={setTab}
        opcoes={[
          { valor: "assinatura", rotulo: "Assinatura" },
          { valor: "consumo", rotulo: "Consumo" },
          { valor: "faturas", rotulo: "Faturas" },
        ]}
      />
      {tab === "assinatura" ? (
        <>
          <PagamentoPendentePlano key={empresaId} empresaId={empresaId} />
          <AssinaturaPlano />
        </>
      ) : tab === "consumo" ? (
        <ConsumoPlano />
      ) : (
        <Faturas key={empresaId} empresaId={empresaId} />
      )}
    </ScrollView>
  );
}
