# Configuração

O arquivo usado pelo serviço é `~/Library/Application Support/EchoMacDeck/config.json`. `config.example.json` é apenas o modelo público. Não publique sua configuração instalada.

Edite com cuidado: JSON não aceita comentários nem vírgula depois do último item. Faça uma cópia local antes de alterar. Depois, execute `python3 control.py restart` dentro da pasta do projeto.

## Aplicativos

A instalação detecta Photoshop, Illustrator, CapCut, Safari e Calculadora quando disponíveis. Não instala esses programas. Um app não encontrado fica indisponível até você informar seu caminho.

Cada entrada de `apps` contém:

```json
{
  "id": "editor",
  "label": "Meu editor",
  "icon": "Ed",
  "color": "#9be7cd",
  "path": "/Applications/Meu Editor.app"
}
```

Use um `id` único com letras minúsculas, números e hífens. `path` deve apontar para o aplicativo `.app`; arrastar o app do Finder para o Terminal ajuda a descobrir o caminho, mas não copie as barras de escape do Terminal para o JSON. Apps em SSD externo exigem o disco conectado.

A grade foi desenhada para **até cinco atalhos**. Para trocar um app, substitua uma das cinco entradas. Reexecute o instalador para gerar os ícones. A aba Photoshop procura a entrada cujo `id` seja `photoshop`; mantenha esse ID para usar os comandos.

## Armazenamento

A grade mostra dois discos: interno e externo. Configure `disks` com duas entradas:

```json
"disks": [
  {"path": "/", "label": "SSD interno"},
  {"path": "/Volumes/Meu SSD", "label": "SSD externo"}
]
```

Use `null` no caminho do externo se não houver disco. O painel mostra desconectado quando não encontra a montagem. Em APFS, capacidade e espaço livre podem ser compartilhados entre volumes do contêiner; o painel não deve ser usado como ferramenta de particionamento.

## Previsão do tempo

O padrão é desativado. Configure a cidade e suas coordenadas aproximadas:

```json
"weather": {
  "enabled": true,
  "city": "São Paulo · SP",
  "latitude": -23.55,
  "longitude": -46.63,
  "timezone": "auto"
}
```

A cidade acima é somente um exemplo público. Use sua própria localização. Não é necessário informar endereço residencial. As coordenadas são enviadas por HTTPS à API Open-Meteo quando o recurso está ativo. A atualização ocorre a cada dez minutos; a interface informa quando a leitura ficou antiga.

“Chuva hoje” é a maior probabilidade entre os horários daquele dia, não a porcentagem do dia em que vai chover. Dados e condições de uso: [Open-Meteo](https://open-meteo.com/), [documentação](https://open-meteo.com/en/docs) e [termos](https://open-meteo.com/en/terms).

## Rede e porta

- `port`: padrão `8766`; outra porta entre 1024 e 65535 pode ser usada.
- `interface`: `auto` escolhe a primeira interface física `en…` com IPv4 privado. Use `en0`, `en1` etc. para escolher explicitamente.
- `interface: "none"`: somente no próprio Mac, via `127.0.0.1`.
- Não são aceitos endereços públicos nem conexões de outra sub-rede.
- O endereço pode mudar ao trocar de Wi-Fi. A mesma operadora não garante a mesma sub-rede.

A reserva DHCP é uma configuração opcional do roteador, não é criada pelo instalador. O painel não usa UPnP e não abre portas no roteador.

## Pareamento

`security.pairing` vem como `true`. O instalador cria um código aleatório de oito números. Use `python3 control.py code` para vê-lo no seu Mac; não envie esse código a outras pessoas.

O cookie é HttpOnly, SameSite=Strict e válido por até 30 dias. O código é verificado com scrypt; cinco tentativas erradas em um minuto bloqueiam temporariamente novas tentativas daquele endereço. Host, origem exata, tipo JSON e cabeçalho próprio continuam obrigatórios para as ações.

A opção `false` existe para quem deliberadamente deseja desativar o pareamento em uma rede privada: qualquer dispositivo autorizado pela rede passa a acessar métricas e controles. O padrão recomendado é manter `true`. Não exponha o painel à internet em nenhum dos modos.

## Atualização das métricas

`metricsIntervalMs` controla a coleta geral no servidor, com mínimo de 1000 ms e padrão de 2000 ms. O navegador consulta a cada dois segundos. Disco é atualizado a cada 15 segundos. EXECUTANDO coleta somente quando sua aba está visível, também a cada dois segundos.

GPU depende da presença de dados de utilização publicados pelo driver Apple Silicon. Nenhuma permissão de administrador é solicitada para coletar sensores.

## Avisos opcionais do Codex

Ative no instalador ou configure `"codexAlerts": true`. O recurso procura uma instalação local compatível do Codex e os eventos em `~/.codex/sessions`. Não altera o arquivo de configuração do Codex.

A integração acompanha novos eventos de início/conclusão e consulta o saldo semanal da conta já conectada por meio do app-server do Codex. É uma integração experimental: formatos de eventos, caminhos do aplicativo e disponibilidade do saldo podem mudar. Sem uma janela semanal disponível, o painel informa que o dado está indisponível.

O consumo por trabalho é uma **estimativa pela diferença do saldo**, não uma medição ou cobrança exata. O saldo é compartilhado entre chats. Sobreposição, arredondamento, renovação da janela e ausência de uma leitura podem impedir a estimativa. Não é uma integração de faturamento.

Na Echo, toque no sino e em “Testar som” para liberar áudio. Alertas automáticos aparecem somente no Silk e fecham após cinco segundos; também têm botão de fechar. Reiniciar a página pode exigir um novo toque para liberar o som.
