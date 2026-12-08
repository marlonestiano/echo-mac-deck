# Echo Mac Deck

**Uma segunda tela para o seu Mac, usando a Echo Show que você já tem.**

Monitoramento, atalhos de aplicativos, comandos do Photoshop, emojis e gerenciamento de apps — em um painel local feito para tocar com o dedo, com letras grandes e visual leve.

![Monitoramento do Echo Mac Deck, com dados fictícios](docs/screenshots/monitoramento.jpg)

> Projeto independente, sem vínculo com Amazon, Apple ou Adobe. Funciona como um site no Amazon Silk; não instala firmware, não desbloqueia a Echo e não precisa de uma skill Alexa.

## O que tem no painel

| Tela | Para que serve |
| --- | --- |
| **Monitoramento** | CPU, GPU quando disponível, memória e espaço livre em dois discos. Cartões ficam vermelhos a partir de 90% de uso. |
| **Stream Deck** | Abrir aplicativos configurados no Mac. Ícones reais são extraídos localmente durante a instalação. |
| **Photoshop** | Novo documento, abrir, salvar, salvar como e exportar. As janelas aparecem no Mac. |
| **Emojis** | Catálogo local com 3.944 emojis, categorias e busca digitada no teclado do Mac. Toque na Echo para inserir no campo ativo. |
| **EXECUTANDO** | Apps abertos, ícones e parcela da CPU total usada por cada um. Encerrar um app ou somente os selecionados, com confirmação. |
| **Extras** | Previsão do tempo configurável, tela cheia, Keep Silk Open e avisos opcionais de conclusão do Codex com som. |

O Mac executa o serviço. A Echo acessa o painel pela mesma rede local. O Mac precisa estar ligado, com a conta do usuário conectada e sem estar em repouso.

## Veja as telas

Todas as capturas abaixo têm **800 × 400 pixels**, o formato da Echo Show 5. Foram produzidas com **dados fictícios**, sem métricas, localização, documentos ou contas do autor. Clique em uma imagem para abrir em tamanho original. Os ícones disponíveis dependem dos apps instalados no seu Mac.

| Atalhos de aplicativos | Photoshop |
| --- | --- |
| ![Atalhos](docs/screenshots/stream-deck.jpg) | ![Photoshop](docs/screenshots/photoshop.jpg) |

| Emojis | Aplicativos em execução |
| --- | --- |
| ![Emojis](docs/screenshots/emojis.jpg) | ![Executando](docs/screenshots/executando.jpg) |

| Encerrar selecionados | Previsão do tempo |
| --- | --- |
| ![Confirmação do grupo](docs/screenshots/encerrar-selecionados.jpg) | ![Previsão](docs/screenshots/previsao.jpg) |

![Avisos opcionais do Codex, com saldo fictício](docs/screenshots/codex.jpg)

## Requisitos e compatibilidade

- **Mac** com macOS, Node.js **22 ou superior**, Python **3.9 ou superior** e as Command Line Tools da Apple, que incluem o compilador Swift.
- **Echo Show com Amazon Silk** e acesso à mesma rede local do Mac. A referência de uso é a **Echo Show 5 de segunda geração**, em 800 × 400.
- O projeto original foi utilizado em um **Mac com Apple Silicon**. Os componentes são compilados no próprio computador; outras gerações de Echo, Macs Intel e outras versões de macOS precisam de validação e podem ter diferenças de sensores e permissões.
- Photoshop é necessário somente para os comandos dessa aba. Codex é opcional. O servidor real não funciona em Windows ou Linux; a demonstração funciona com Node.js nesses sistemas.

Não há dependências npm para instalar. Não use `sudo` para executar o painel.

## Prefere pedir para uma IA instalar?

Envie o link deste repositório a uma IA com acesso autorizado ao seu Mac e peça para seguir o **[guia de instalação por IA](docs/INSTALACAO-POR-IA.md)**. O guia inclui um texto pronto para copiar, comandos, verificações, cuidados com instalações existentes e critérios para confirmar o resultado. O [AGENTS.md](AGENTS.md) serve como ponto de entrada para ferramentas que leem instruções de repositórios.

A IA precisa realmente ter acesso ao seu Mac; um chat comum ou sandbox remoto não instala no computador por conta própria. As permissões de privacidade do macOS e o teste físico na Echo podem exigir sua intervenção.

## Instalação, passo a passo

### 1. Prepare o Mac

Instale a versão LTS do [Node.js pelo site oficial](https://nodejs.org/), se ainda não tiver. Abra o **Terminal** e confira:

```sh
node --version
python3 --version
```

Instale as ferramentas da Apple, se necessário:

```sh
xcode-select --install
```

Conclua a instalação na janela do macOS e confira `swiftc --version`. Se o Python não estiver disponível, instale-o pelo [site oficial do Python](https://www.python.org/downloads/macos/).

### 2. Baixe o projeto

Nesta página do GitHub, clique no botão **Code → Download ZIP**. Descompacte o arquivo.

No Terminal, digite `cd ` (com um espaço), arraste a pasta descompactada para a janela e pressione Enter. Isso funciona mesmo se o caminho tiver espaços.

### 3. Instale

Dentro da pasta do projeto, execute:

```sh
python3 install.py
```

O instalador:

1. Detecta os aplicativos disponíveis em `/Applications`, `/System/Applications` e na pasta Applications do seu usuário.
2. Pergunta o caminho do SSD externo; pressione Enter se não usar um.
3. Pergunta se deseja ativar os avisos opcionais do Codex. O padrão é desativado.
4. Compila os dois componentes nativos a partir do código Swift.
5. Instala uma cópia em `~/Library/Application Support/EchoMacDeck`.
6. Gera um **código de pareamento exclusivo** e configura início automático ao entrar na sua conta do Mac.
7. Mostra a URL local para abrir na Echo.

A primeira compilação pode levar alguns minutos. A instalação preserva sua configuração e o código de pareamento nas atualizações. Se outro serviço estiver usando a porta 8766, escolha outra:

```sh
python3 install.py --port 8767
```

### 4. Abra na Echo

Abra o **Amazon Silk** e digite a URL que o instalador mostrou como **“Na Echo”**. O endereço começa com `http://` e termina com a porta escolhida.

Digite o código de oito números exibido no Terminal. O navegador fica pareado por até 30 dias. Toque no botão de **tela cheia** e toque na página para permitir a reprodução do áudio usado pelo Keep Silk Open.

Se o instalador não mostrar uma URL para a Echo, confira a conexão Wi-Fi do Mac. Acesso por `127.0.0.1` funciona apenas no próprio Mac.

**Mac e Echo precisam estar na mesma sub-rede.** Dois Wi-Fi da mesma operadora podem separar os aparelhos. Uma reserva DHCP no roteador pode manter o endereço estável; ela é opcional e depende do seu roteador.

### 5. Autorize somente os recursos que usar

**Emojis:** abra a aba Emojis e toque em **Autorizar no Mac**. Nos ajustes de privacidade do macOS, autorize o app **Mac Deck Emojis** para enviar eventos de teclado/controlar aplicativos. A seção e os textos variam conforme a versão do macOS; procure Acessibilidade ou a seção de proteção/controle de apps indicada pelo sistema. O app está em:

```text
~/Library/Application Support/EchoMacDeck/native/Mac Deck Emojis.app
```

Selecione um campo de texto no Mac e toque em um emoji. A busca “Buscar no Mac” abre uma janela onde você usa o teclado do Mac; a lista da Echo acompanha a busca. O helper envia apenas emojis do catálogo, não altera a área de transferência e não pressiona Enter.

**Photoshop:** ao usar um comando pela primeira vez, o macOS pode pedir autorização de Automação para controlar Photoshop e System Events. As janelas de abrir/salvar/exportar continuam sendo tratadas no Mac. Idioma, versão e atalhos personalizados do Photoshop podem afetar os comandos.

**EXECUTANDO:** usa pedidos normais de encerramento. Se houver documentos não salvos, confirme no aplicativo no Mac. Não força o encerramento. Finder e componentes protegidos ficam indisponíveis para seleção.

## Personalizar aplicativos, SSD e clima

Edite **a configuração instalada**, não o arquivo de exemplo:

```sh
open -e "$HOME/Library/Application Support/EchoMacDeck/config.json"
```

Consulte o [guia de configuração](docs/configuracao.md) para exemplos de apps, caminhos, discos, cidade, interface de rede e Codex. Depois de salvar:

```sh
python3 control.py restart
```

Se você mudou os aplicativos e quer regenerar os ícones, execute `python3 install.py` novamente a partir da pasta do projeto. Ela preserva os valores existentes.

## Uso diário

- **Início automático:** ocorre ao entrar na sua conta do macOS. Antes do login ou durante repouso, a Echo não recebe atualizações.
- **Recarregar a Echo:** necessário após alterações do código/interface.
- **Selecionar apps para encerrar:** marque os desejados, inclusive em páginas diferentes, e toque em “Encerrar selecionados”. Os desmarcados não recebem pedido de fechamento. A seleção é da sessão atual e da instância exata do app.
- **CPU por app:** soma processos auxiliares identificáveis e divide pela capacidade total dos núcleos. Não é a escala de “100% por núcleo” do Monitor de Atividade. A primeira amostra mostra um traço.
- **Sensores:** GPU pode ficar indisponível dependendo do hardware/macOS. Não há leitura de temperatura no painel padrão. Memória é uma estimativa baseada em `vm_stat`.
- **Tela cheia:** avisos e controles do próprio Silk são controlados pela Amazon. O painel não remove esses elementos do navegador.

## Comandos úteis

Execute dentro da pasta baixada do projeto:

```sh
python3 control.py status    # Ver o serviço
python3 control.py restart   # Reiniciar
python3 control.py stop      # Parar
python3 control.py start     # Iniciar novamente
python3 control.py code      # Mostrar seu código de pareamento
python3 control.py uninstall # Confirmar e mover instalação para a Lixeira
```

Para atualizar, baixe a nova versão, abra sua pasta no Terminal e execute `python3 install.py`. Alterações no helper de emojis podem exigir nova autorização no macOS.

## Experimentar sem instalar

```sh
npm run demo
```

Abra `http://127.0.0.1:18767` no computador. Todos os números são fictícios. Os botões simulam ações e **não acessam seus aplicativos, sua conta Codex nem os sensores do Mac**. Encerre o Terminal com `Control+C` quando terminar. A demonstração aceita conexões apenas do próprio computador.

## Privacidade e segurança

O painel é para **rede local confiável**, com pareamento ativado por padrão. Não configure encaminhamento de portas, domínio público, proxy público ou túnel para esse serviço. HTTP local não cifra o tráfego; o pareamento não substitui uma rede confiável.

Configurações locais, código de pareamento, chaves, caches, logs e binários gerados ficam fora do Git. Os componentes nativos são compilados no Mac de cada pessoa. Não há telemetria do projeto. A previsão, se ativada, envia a localização configurada ao Open-Meteo. Os avisos opcionais do Codex leem eventos locais e consultam o saldo da conta conectada; não são ativados sem a escolha do usuário.

Veja os detalhes em [SECURITY.md](SECURITY.md) e o [guia de solução de problemas](docs/solucao-de-problemas.md).

## Desenvolvimento e contribuições

JavaScript sem framework no navegador, Node.js no servidor, Python para coleta/instalação e Swift/AppKit para integração nativa. A interface evita efeitos de vidro, desfoque, GIFs e canvas animados para aliviar o Silk.

```sh
npm test
python3 build.py
```

Há testes de origem e rede, pareamento, fila de emojis, avisos do Codex, agregação de CPU e seleção/encerramento de aplicativos. A compilação nativa requer macOS. Leia [CONTRIBUTING.md](CONTRIBUTING.md) antes de enviar mudanças.

## Créditos e licença

Código original do Echo Mac Deck sob [MIT](LICENSE). Bibliotecas, dados e imagens de terceiros mantêm suas próprias licenças, listadas em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md): Keep Silk Open, Twemoji e Unicode/CLDR.

Nomes e ícones de aplicativos pertencem aos respectivos titulares. Ícones de apps não são distribuídos como recursos do projeto; são extraídos da instalação local. As capturas usam esses ícones apenas para ilustrar o painel.

---

**English:** Echo Mac Deck is a local dashboard for controlling and monitoring a Mac from an Echo Show's Silk browser. It includes app shortcuts, Photoshop actions, local emoji input and safe app quitting. Setup and documentation are in Brazilian Portuguese. Requires macOS, Node.js 22+, Python 3.9+ and Apple's command-line developer tools. Demo mode uses synthetic data and runs on localhost only.
