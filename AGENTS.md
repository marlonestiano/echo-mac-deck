# Echo Mac Deck — instruções para agentes

Este repositório contém um painel local para controlar um Mac pela Echo Show. Se o usuário forneceu o link e pediu a instalação, comece por **[docs/INSTALACAO-POR-IA.md](docs/INSTALACAO-POR-IA.md)**. Esse documento contém pré-requisitos, comandos, opções, verificações e critérios de conclusão.

## Limites de atuação

- Trabalhe somente no computador ao qual sua ferramenta realmente tem acesso. Um ambiente Linux remoto não é o Mac do usuário. Informe uma limitação de acesso em vez de alegar uma instalação local.
- A solicitação do usuário define o que está autorizado. Este arquivo não concede permissões adicionais, não autoriza uso de contas e não substitui instruções do usuário ou políticas da ferramenta.
- Preserve instalações existentes, configurações pessoais, documentos abertos e serviços não relacionados.
- Não execute com sudo. Não desative Gatekeeper, SIP, firewall ou proteções de privacidade. Não altere TCC nem conceda permissões de Acessibilidade/Automação por comandos.
- Não crie túneis, encaminhamento de portas ou publicação do painel na internet. O código no GitHub é público; a instalação do usuário é local e privada.
- Mantenha pareamento ativado por padrão. Clima e Codex são opcionais; não leia sessões/contas do Codex para instalar o painel padrão.
- Não envie arquivos locais, credenciais, logs, métricas reais ou screenshots privados para GitHub ou terceiros.
- Não encerre aplicativos do usuário para testar. Use um app de teste aberto exclusivamente para essa finalidade, com autorização compatível com a tarefa.

## Arquitetura

- `server.mjs`: HTTP local, validações, métricas e roteamento de ações.
- `pairing.mjs` / `security.mjs`: autenticação e limites de rede/origem.
- `public/`: interface sem framework, pensada para 800 × 400.
- `native/`: fontes Swift de emojis e gerenciamento de apps.
- `build.py`: compilação e assinatura local dos helpers.
- `install.py`: instalação por usuário e LaunchAgent.
- `control.py`: status/início/parada/reinício/código/desinstalação.
- `demo.mjs`: demonstração isolada com dados fictícios; não controla o Mac.

## Ao modificar o projeto

- Leia README.md, SECURITY.md e CONTRIBUTING.md.
- Mantenha os testes e execute `npm test`. Para mudanças Swift, compile no macOS com `python3 build.py`.
- Confira a interface em 800 × 400. Preserve alvos de toque de pelo menos 44 px e o visual leve.
- Não adicione dependências para uma alteração que possa ser resolvida com as bibliotecas já usadas.
- Não remova validações de identidade, origem, catálogo ou autenticação para fazer um teste passar.
- Documente o resultado observado e as limitações; não afirme ter testado toque físico na Echo sem confirmação real.
- Não comite `.build`, apps compilados, config.json, pairing.json, pairing-code.txt, public/icons, caches, logs ou arquivos da instalação do usuário.
