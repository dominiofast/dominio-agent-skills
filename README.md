# Domínio Tech para agentes de IA

CLI, skills e plugin oficiais para conectar Claude Code, ChatGPT, Codex, Cursor, OpenClaw e Hermes ao ERP Domínio Tech sem copiar o catálogo de ferramentas. O catálogo atual é descoberto diretamente no servidor MCP remoto.

## Conexão rápida

Requer Node.js 20 ou mais recente.

```sh
npx @dominio-tech/cli connect codex
npx @dominio-tech/cli doctor --client codex
npx @dominio-tech/cli skills install --client codex
```

Troque `codex` por `claude`, `chatgpt`, `cursor`, `openclaw`, `hermes` ou `all`.

O caminho principal é o OAuth MCP nativo de cada cliente. Para clientes sem suporte adequado, existe o fallback stdio:

```sh
npx @dominio-tech/cli auth login
npx @dominio-tech/cli mcp proxy
```

Tokens do proxy são guardados exclusivamente no cofre do sistema operacional: Windows Password Vault, macOS Keychain ou Secret Service no Linux. Se não houver cofre seguro, o CLI recusa a persistência.

## Comandos nativos

```sh
claude mcp add --transport http --scope user dominio-tech https://mcp.dominio.tech/mcp
codex mcp add dominio-tech --url https://mcp.dominio.tech/mcp
openclaw mcp set dominio-tech '{"url":"https://mcp.dominio.tech/mcp","transport":"streamable-http","auth":"oauth","oauth":{"scope":"erp:read erp:write"}}'
openclaw mcp login dominio-tech
hermes mcp add dominio-tech --url https://mcp.dominio.tech/mcp --auth oauth
hermes mcp login dominio-tech
```

Para Cursor, use o botão “Add to Cursor” em https://dominio.tech/gerenciar-com-ia ou deixe o CLI mesclar `~/.cursor/mcp.json`. Para ChatGPT, instale o plugin hospedado; administradores de workspace podem limitar plugins ou modo desenvolvedor.

## Skills

- `dominio-tech`
- `dominio-vendas-operacao`
- `dominio-cardapio-estoque`
- `dominio-financeiro-fiscal`
- `dominio-clientes-marketing`
- `dominio-entregas-rh`

Também é possível instalar pela distribuição aberta:

```sh
npx skills add dominiofast/dominio-agent-skills
```

As skills descrevem fluxos e regras de segurança. Elas não congelam nomes de ferramentas: cada agente deve descobrir o catálogo no MCP e mostrar prévia antes de alterações.

## Plugin Codex e ChatGPT

O manifesto está em `.codex-plugin/plugin.json`, o conector em `.mcp.json` e as skills em `skills/`. O plugin solicita OAuth no servidor `https://mcp.dominio.tech/mcp`.

Os materiais sem credenciais para a submissão pública ficam em [`submission/README.md`](submission/README.md). Credenciais de revisão nunca são versionadas.

## Desenvolvimento

```sh
npm ci
npm test
node ./bin/dominio.js --help
```

Alterações de configuração são mescladas de forma idempotente. Antes de mudar um arquivo existente, o CLI cria um backup ao lado do original.

## Segurança e marca

Não publique tokens, cookies, credenciais ou arquivos de cofre em issues. Veja [TRADEMARK.md](TRADEMARK.md) para as condições de uso da marca.
