# Créditos e licenças de terceiros

A licença MIT na raiz aplica-se ao código original do Echo Mac Deck. Os itens abaixo mantêm suas próprias licenças. Marcas citadas não indicam afiliação ou endosso.

## Keep Silk Open

- Autor: **DaGammla**, copyright 2022.
- Projeto: https://gitlab.com/DaGammla/keep-silk-open
- Licença: MIT, preservada em [public/vendor/keep-silk-open/LICENSE](public/vendor/keep-silk-open/LICENSE).
- Arquivos: script e áudio silencioso na mesma pasta.
- Alteração local: tratamento da rejeição de `audio.play()` para tolerar toques que interrompem a reprodução. A cópia original do script também está preservada como `keep.original.js`.
- O mecanismo depende das regras de reprodução e suspensão do Silk; não é uma API oficial da Amazon.

## Twemoji

- Imagens: Twemoji **17.0.3**, Twitter e colaboradores, mantidas pela comunidade jdecked/twemoji.
- Projeto: https://github.com/jdecked/twemoji
- Licença das imagens: **Creative Commons Attribution 4.0**, preservada em [public/vendor/twemoji/LICENSE-GRAPHICS](public/vendor/twemoji/LICENSE-GRAPHICS).
- SVGs utilizados sem alteração. Não redistribuímos o parser JavaScript do Twemoji.
- O crédito também está disponível na interface, pelo link ⓘ da aba Emojis.

## Unicode e CLDR

- Catálogo de sequências: Unicode Emoji **17.0**.
- Nomes e termos de pesquisa em português: Unicode CLDR **48**.
- Dados reunidos em `public/emoji-catalog.json`.
- Licença e aviso de copyright preservados em [public/UNICODE-LICENSE.txt](public/UNICODE-LICENSE.txt).
- Fontes: https://unicode.org/emoji/ e https://cldr.unicode.org/.

## Open-Meteo

Previsão opcional fornecida por https://open-meteo.com/. A interface mantém o link de atribuição. Dados meteorológicos e acesso à API têm condições próprias; a licença MIT do painel não concede direitos adicionais sobre o serviço. Consulte https://open-meteo.com/en/terms antes de uso comercial ou em escala.

## Aplicativos e capturas

Amazon, Alexa, Echo, Apple, macOS, Safari, Photoshop, Illustrator, CapCut, Codex e demais nomes pertencem aos respectivos titulares. O projeto não distribui os aplicativos nem suas licenças.

Ícones de apps são extraídos no próprio Mac durante a instalação e ficam em uma pasta ignorada pelo Git. As imagens da documentação mostram o painel em modo de demonstração, com números fictícios; podem incluir ícones para identificar os aplicativos ilustrados. Não há fotografias do ambiente pessoal, arquivos de usuários ou capturas de contas reais.

O sino WAV e os ícones SVG de navegação do painel foram produzidos para o projeto. Não há bibliotecas Liquid Glass ou GIFs distribuídos nesta versão.
