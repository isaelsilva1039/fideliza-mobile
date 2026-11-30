import { useEffect, useState } from "react";
import { Alert, Linking, Modal, TextInput, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import QRCode from "react-native-qrcode-svg";
import { WebView } from "react-native-webview";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { consultarPagamentoFatura } from "../services";
import { Apoio, Cartao, Texto, Titulo } from "./ui/base";
import { Botao } from "./ui/Botao";
import { colors, spacing } from "../theme";

export function PagamentoFatura({
  id,
  empresaId,
}: {
  id: string;
  empresaId: string;
}) {
  const client = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const [checkout, setCheckout] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const query = useQuery({
    queryKey: [empresaId, "pagamento-fatura", id],
    queryFn: () => consultarPagamentoFatura(id),
    refetchInterval: 5_000,
  });
  const p = query.data;
  useEffect(() => {
    if (p?.situacao !== "paid") return;
    void client.invalidateQueries({ queryKey: [empresaId, "faturas"] });
    void client.invalidateQueries({ queryKey: [empresaId, "assinatura"] });
    void client.invalidateQueries({ queryKey: [empresaId, "consumo-plano"] });
  }, [p?.situacao, client, empresaId]);
  const pix =
    p?.pixCopiaECola && p.pixExpiraEm && Date.parse(p.pixExpiraEm) > now
      ? p.pixCopiaECola
      : null;
  function refresh() {
    void query.refetch();
    void client.invalidateQueries({ queryKey: [empresaId, "faturas"] });
    void client.invalidateQueries({ queryKey: [empresaId, "assinatura"] });
  }
  async function copy(value: string) {
    try {
      await Clipboard.setStringAsync(value);
      setNotice("Copiado.");
    } catch {
      Alert.alert(
        "Não foi possível copiar",
        "Selecione e copie o código exibido.",
      );
    }
  }
  if (query.isError)
    return (
      <Cartao>
        <Apoio>Não foi possível consultar o pagamento.</Apoio>
        <Botao titulo="Tentar novamente" onPress={refresh} />
      </Cartao>
    );
  if (!p) return <Apoio>Consultando opções de pagamento…</Apoio>;
  return (
    <Cartao>
      <Titulo nivel={3}>Pagar esta fatura</Titulo>
      {p.situacao === "paid" ? (
        <Texto>Pagamento confirmado. Aguarde a atualização do plano.</Texto>
      ) : p.situacao !== "open" ? (
        <Apoio>Esta fatura não está mais disponível para pagamento.</Apoio>
      ) : (
        <>
          {pix ? (
            <View style={{ gap: spacing.md }}>
              <View
                style={{
                  alignSelf: "center",
                  padding: 12,
                  backgroundColor: "white",
                  borderRadius: 12,
                }}
              >
                <QRCode value={pix} size={200} />
              </View>
              <Apoio>
                Válido até {new Date(p.pixExpiraEm!).toLocaleString("pt-BR")}
              </Apoio>
              <TextInput
                accessibilityLabel="Pix copia e cola"
                value={pix}
                editable={false}
                multiline
                style={{
                  color: colors.foreground,
                  borderWidth: 1,
                  borderColor: colors.border,
                  padding: spacing.sm,
                  borderRadius: 8,
                }}
              />
              <Botao titulo="Copiar Pix" onPress={() => void copy(pix)} />
            </View>
          ) : (
            <Apoio>
              Abra o pagamento seguro e escolha um dos meios disponíveis. Ao
              escolher Pix, o pagamento apresenta o QR Code e o código copia e
              cola.
            </Apoio>
          )}
          {p.url ? (
            <>
              <Botao titulo="Pagar agora" onPress={() => setCheckout(p.url!)} />
              <Botao
                titulo="Copiar link de pagamento"
                variante="secundario"
                onPress={() => void copy(p.url!)}
              />
            </>
          ) : !pix ? (
            <Apoio>
              O link ainda não está disponível. Atualize em instantes ou fale
              com o suporte.
            </Apoio>
          ) : null}
        </>
      )}
      <Botao
        titulo="Já paguei · atualizar"
        variante="sutil"
        carregando={query.isFetching}
        onPress={refresh}
      />
      {notice ? <Apoio>{notice}</Apoio> : null}
      <Modal
        visible={checkout !== null}
        animationType="slide"
        onRequestClose={() => {
          setCheckout(null);
          refresh();
        }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <View style={{ padding: spacing.md }}>
            <Botao
              titulo="Voltar às faturas"
              variante="sutil"
              onPress={() => {
                setCheckout(null);
                refresh();
              }}
            />
          </View>
          {checkout ? (
            <WebView
              source={{ uri: checkout }}
              originWhitelist={["https://*"]}
              incognito
              onShouldStartLoadWithRequest={(request) => {
                if (
                  request.url === "about:blank" ||
                  request.url.startsWith("https://")
                )
                  return true;
                if (!request.url.startsWith("http:"))
                  void Linking.openURL(request.url).catch(() => {});
                return false;
              }}
              onError={() =>
                Alert.alert(
                  "Pagamento indisponível",
                  "Feche e tente novamente em instantes.",
                )
              }
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </Cartao>
  );
}
