# Segurança e privacidade

## Escopo

Echo Mac Deck é um controle remoto local executado com as permissões do seu usuário do macOS. Quem consegue enviar ações autorizadas pode abrir/encerrar seus aplicativos e inserir emojis no campo ativo. Use somente em rede confiável; não publique o serviço na internet.

## Proteções

- Escuta em loopback e em um IPv4 privado da interface escolhida. Recusa clientes fora da sub-rede local configurada.
- Valida Host para reduzir risco de DNS rebinding.
- Ações POST exigem origem exata, JSON e cabeçalho próprio. Não há CORS aberto.
- Pareamento ativo por padrão: código aleatório de oito números, verificação scrypt, limitação de tentativas e cookie assinado HttpOnly/SameSite=Strict.
- Cabeçalhos CSP, X-Frame-Options e nosniff; arquivos e comandos servidos por listas permitidas.
- Ações de apps usam caminhos da configuração local, não comandos de shell enviados pelo navegador.
- Encerramento revalida PID, data de início, bundle e caminho; não usa force quit. Componentes protegidos são recusados.
- Emojis aceitam apenas IDs do catálogo. A atualização da busca exige um segredo aleatório da sessão e conexão por loopback.
- Sem root, `sudo`, abertura automática de portas no roteador ou instalação de extensões na Echo.

## Limites importantes

O transporte na rede local é **HTTP sem criptografia**. Um adversário na rede pode observar tráfego; o pareamento não oferece a proteção de TLS. Não use em Wi-Fi público, rede compartilhada com desconhecidos, proxy público, túnel ou redirecionamento de portas. Não há suporte a acesso remoto pela internet nesta versão.

Desativar `security.pairing` permite que outros dispositivos da mesma sub-rede acessem os controles. Isso é uma escolha explícita do administrador local; o padrão permanece ativado.

A permissão de Acessibilidade/controle de apps concedida ao helper nativo é ampla no macOS. O código restringe os eventos aos emojis do catálogo, mas você deve revisar o código que compila e autorizar somente sua própria instalação.

Não há promessa de auditoria de segurança independente ou de ausência de vulnerabilidades.

## Dados e conexões externas

| Recurso | Dados usados | Destino |
| --- | --- | --- |
| Monitoramento/apps | Métricas, nomes e ícones de apps | Mac e navegadores pareados na LAN |
| Emojis/busca | Emoji selecionado e termo de busca | Memória local e helper no Mac |
| Clima, opcional | Coordenadas configuradas | Open-Meteo por HTTPS |
| Codex, opcional | Eventos locais de início/fim e saldo da conta já conectada | Integração local do Codex; o CLI pode usar os serviços da OpenAI |
| Atualização/telemetria | Nenhuma automática implementada pelo projeto | — |

O observador do Codex percorre os registros locais e filtra eventos de ciclo de vida. Não publica textos de chats nem inclui seu histórico no repositório. O recurso vem desativado. A estimativa de consumo não é uma medição exata por tarefa.

O diagnóstico de emojis pode manter até 40 registros em memória com resultado, duração, nome do aplicativo, PID e papel do campo. Não grava texto digitado, termo de busca ou emoji escolhido nesse diagnóstico. A rota é restrita a loopback e ao pareamento.

## Arquivos privados

Na instalação local: `config.json`, `pairing.json`, `pairing-code.txt`, logs, cache de clima/ícones e estado de alertas. Esses arquivos não devem ser publicados; `.gitignore` contém exclusões. O instalador aplica permissões privadas à pasta de instalação e às credenciais.

A senha do GitHub, tokens e configurações do Codex não fazem parte do projeto. Para compartilhar uma captura, use `npm run demo` e confira os dados visíveis.

## Relatar vulnerabilidades

Não publique credenciais, provas com dados pessoais ou detalhes exploráveis em uma issue pública. Se o repositório disponibilizar **Security → Report a vulnerability**, use esse canal privado. Caso contrário, abra uma issue genérica pedindo um canal privado, sem incluir a vulnerabilidade ou seus segredos. A disponibilidade de atendimento depende dos mantenedores.
