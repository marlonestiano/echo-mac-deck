# Solução de problemas

## A Echo não abre a página

1. Confira se o Mac está ligado e com sua conta conectada.
2. No Mac, abra `http://127.0.0.1:8766` (ou a porta configurada).
3. Confira o serviço com `python3 control.py status`.
4. Verifique se Mac e Echo estão no mesmo Wi-Fi/sub-rede. Mesh, rede de convidados, VPN e isolamento entre clientes podem impedir a conexão.
5. Use a URL “Na Echo” exibida pelo instalador. `localhost` e `127.0.0.1` na Echo apontam para a própria Echo, não para o Mac.
6. Se o firewall do macOS pedir autorização, permita conexões locais para o executável Node que você instalou. Não é necessário desativar todo o firewall.

## Não lembro o código

Na pasta do projeto, execute `python3 control.py code`. O código pertence à sua instalação e não é uma senha padrão publicada neste repositório.

## O instalador diz que a porta está ocupada

Outro processo já usa essa porta. Escolha `python3 install.py --port 8767`, ou pare a instalação anterior que você conhece. Não encerre processos desconhecidos apenas para liberar a porta.

## Emojis não são inseridos

- Selecione primeiro um campo de texto no aplicativo do Mac.
- Confira a permissão do **Mac Deck Emojis** nos ajustes de privacidade. O helper tem identidade própria; autorizar apenas o Terminal não é suficiente.
- Se o helper foi recompilado/atualizado, remova a entrada antiga da lista de permissões e autorize a versão atual.
- Alguns campos protegidos ou aplicativos podem rejeitar eventos de teclado. Teste em um documento vazio do Editor de Texto.
- “Buscar no Mac” abre a busca no Mac; a Echo acompanha o termo. Ao escolher um emoji, o helper tenta voltar ao app usado antes da busca.
- Um envio que falha não é repetido automaticamente, para não duplicar texto.

## O app continua aberto após “Encerrar”

O botão envia um pedido de fechamento normal. O aplicativo pode pedir para salvar documentos ou recusar o pedido. Resolva a janela no Mac. O painel não força fechamento nem descarta documentos.

## Photoshop não responde

Confira o caminho do app com ID `photoshop`, a autorização de Automação e as janelas já abertas no Photoshop. Feche diálogos pendentes antes de enviar outro comando. Versão, idioma e atalhos personalizados podem interferir; isso não significa que o documento foi salvo ou exportado.

## GPU ou SSD aparecem indisponíveis

Alguns drivers e modelos não publicam a leitura de GPU esperada. Não inventamos um percentual. O SSD precisa estar conectado e montado no caminho configurado. APFS compartilha capacidade entre volumes.

## O Silk mostra controles de tela cheia

São elementos do próprio navegador. O Keep Silk Open usa áudio silencioso e depende das regras do Silk; toque na página após abri-la. Não há garantia de impedir todos os timeouts, interrupções da Alexa ou mudanças de firmware.

## Logs para diagnóstico

O serviço grava `service.log` e `error.log` na pasta instalada. Antes de enviar logs em uma issue, remova caminhos, nomes de usuário, localização, IP, identificadores de chats e qualquer credencial. Nunca anexe `config.json`, `pairing.json` ou `pairing-code.txt`.

Ao relatar um problema, informe modelo da Echo, versão do macOS, versão de Node/Python, a etapa que falhou e uma mensagem de erro sem dados privados.
