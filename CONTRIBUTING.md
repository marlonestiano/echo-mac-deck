# Contribuir

Obrigado por ajudar a melhorar o Echo Mac Deck. Comece com uma issue descrevendo o problema ou a proposta; para mudanças pequenas, um pull request com contexto e verificação também é bem-vindo.

## Executar e testar

```sh
npm test
npm run demo
```

O modo demo não lê sensores nem controla apps reais. Para compilar os helpers no macOS:

```sh
python3 build.py
```

Para testar uma instalação separada, sem registrar um serviço e sem aceitar conexões da LAN:

```sh
python3 install.py --non-interactive --no-start --destination /tmp/echo-mac-deck-test --port 18766 --interface none
node /tmp/echo-mac-deck-test/server.mjs
```

Ela ainda consulta dados reais do Mac após parear o navegador. Não use seus dados reais em screenshots públicos. Pare o processo com Control+C e não confunda essa pasta com a instalação diária.

## Critérios para mudanças

- Verifique as cinco abas em **800 × 400**. Alvos de toque devem ter pelo menos 44 px.
- Evite animações constantes, desfoque, GIFs ou bibliotecas pesadas: o navegador da Echo é limitado.
- Preserve validações de origem, pareamento e listas de comandos permitidos.
- Nunca force encerramento de aplicativos nem descarte documentos como parte de um teste.
- Execute os testes relacionados à mudança e descreva limites de validação.
- Não adicione binários compilados, credenciais, configuração instalada, logs ou dados pessoais.
- Informe se a contribuição depende de uma permissão nova do macOS.

Há um exemplo opcional de GitHub Actions em [docs/ci.example.yml](docs/ci.example.yml). O mantenedor pode revisá-lo e copiá-lo para `.github/workflows/test.yml` se quiser ativar CI. O exemplo não publica pacotes nem recebe segredos; compilação Swift usa runner macOS.

As contribuições ao código original são oferecidas sob a licença MIT do projeto. Preserve os avisos de terceiros.
