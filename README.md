# Fideliza+ Mobile

Aplicativo Expo/React Native para os três perfis do Fideliza+.

| Perfil | Fluxos incluídos |
| --- | --- |
| Cliente | confirmação por código, cartão, selos, sorteios e prêmios |
| Administrador/dono | indicadores, campanhas, clientes, equipe e configurações |
| Funcionário | consulta de clientes, lançamento de compra e entrega de prêmio |

## Rodar localmente

```bash
cp .env.example .env
npm install
npm run android
```

Por padrão, o app usa `https://api-fideliza.nexta.click`. A variável
`EXPO_PUBLIC_API_URL` também aceita a URL com o sufixo `/api/`.

## Reconhecimento facial

O app usa a câmera nativa do Expo e executa TensorFlow.js/Human em um WebView
local. Ele envia ao backend somente o descritor FaceRes compatível com o painel
web; a foto capturada fica na memória durante a análise e não é armazenada.

Em desenvolvimento, os modelos são carregados do CDN indicado em
`EXPO_PUBLIC_HUMAN_BASE_URL`. Em produção, publique a mesma versão do pacote
Human em infraestrutura própria e altere essa variável para a URL publicada.

## Verificações

```bash
npm run typecheck
npm run export:android
```

## Sessão e assinatura

O app usa token de sessão no SecureStore e envia `Authorization: Bearer`.
A empresa ativa segue em `X-Empresa-Id`; o servidor valida o acesso.
Sessões anteriores à atualização precisam de novo login.

Em Mais → Meu plano, o aplicativo exibe início, vencimento, fim da carência e situação.
O histórico de faturas e pagamentos é consultado dentro do aplicativo. O checkout e a alteração de cartão abrem no navegador seguro da Stripe. Ao voltar ao app,
a situação é consultada novamente. A API precisa estar atualizada com a migração V16.

As chaves da Stripe pertencem somente ao backend. Nunca use `EXPO_PUBLIC` para segredos.

Em **Meu plano → Faturas**, faturas abertas possuem **Pagar fatura**. O pagamento seguro abre em WebView dentro do app, com opção de copiar o link. Quando a Stripe disponibiliza uma tentativa Pix válida na própria fatura, são exibidos QR Code, validade e botão **Copiar Pix** (`expo-clipboard`). A consulta é atualizada a cada 5 segundos; **Já paguei** consulta novamente sem conceder acesso antes do webhook. As opções no checkout dependem dos métodos habilitados na conta Stripe, inclusive a elegibilidade e autorização do Pix Automático para assinaturas.

Em **Meu plano → Assinatura**, a cobrança aberta mais recente aparece diretamente com valor, botão **Pagar agora** e Pix válido, quando emitido pela Stripe. Não é necessário abrir o histórico para pagar. A confirmação é consultada a cada 5 segundos com a tela aberta; ao confirmar, faturas, assinatura e consumo são atualizados automaticamente. Outras cobranças ficam acessíveis na aba Faturas.

## Gerar Android com a API de produção

Os perfis abaixo fixam a API em `https://api-fideliza.nexta.click`.

```bash
# APK para instalar diretamente no celular
npx eas-cli build --platform android --profile preview

# AAB para enviar ao Google Play
npx eas-cli build --platform android --profile production
```

É necessário estar autenticado no Expo com acesso ao projeto `workcte2/fideliza-mobile`.
O build não publica automaticamente o aplicativo na loja.

### Assinatura do Google Play

O pacote Android é `fideliza.mais`. Os perfis usam as credenciais remotas do EAS,
já configuradas com a chave de upload original aceita pelo Google Play.
SHA-1 esperado: `0A:4C:53:E2:DC:F0:F5:14:FC:50:66:83:F5:EB:80:17:9E:77:22:5B`.
Não gere outra chave ao publicar atualizações.

O perfil `production` gera AAB com incremento automático do `versionCode` remoto.
O perfil `preview` gera APK para instalação direta. Ambos usam a API de produção.

Arquivos `credentials.json`, `.credentials-original/` e keystores locais são privados
e ficam fora do Git. O build normal não depende desses arquivos locais.
