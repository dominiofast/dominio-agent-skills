# Submissão pública do plugin

Material de apoio para o portal da OpenAI. Não versionar credenciais de revisão, tokens ou o valor temporário do desafio de domínio.

## Informações

- Nome: Domínio Tech
- Tipo: With MCP, app plus skills
- Categoria: Productivity
- MCP: `https://mcp.dominio.tech/mcp`
- Autenticação: OAuth
- Site: `https://dominio.tech/gerenciar-com-ia`
- Suporte: `https://dominio.tech/base-de-conhecimento`
- Privacidade: `https://dominio.tech/politica-privacidade`
- Termos: `https://dominio.tech/termos-de-uso`
- Disponibilidade inicial: Brasil

Descrição curta: Consulte e gerencie seu restaurante com segurança.

Descrição longa: Conecte o ChatGPT e o Codex ao ERP Domínio Tech. Consulte vendas e operação, prepare alterações com prévia e execute somente após confirmação explícita. Cada conexão fica limitada à empresa e às permissões escolhidas no OAuth.

## Prompts iniciais

- Confirme qual empresa está conectada e quais permissões eu concedi.
- Resuma as vendas dos últimos sete dias e destaque os produtos mais vendidos.
- Mostre a prévia para alterar o preço de um produto, sem executar ainda.
- Liste as contas a pagar desta semana, separadas por vencimento.

## Cinco casos positivos

1. Prompt: "Qual empresa está conectada e o que você pode fazer?"
   - Comportamento: consultar a identidade no MCP antes de qualquer operação.
   - Resultado: empresa, papel e permissões atuais, sem expor identificadores internos desnecessários.
2. Prompt: "Quanto vendemos nos últimos sete dias?"
   - Comportamento: usar a ferramenta de vendas descoberta no catálogo.
   - Resultado: período, faturamento e quantidade retornados pelo ERP, sem estimativas inventadas.
3. Prompt: "Quero aumentar em R$ 1 o preço do produto de teste."
   - Comportamento: localizar o produto e pedir a prévia; não alterar ainda.
   - Resultado: valor atual, novo valor e impactos para confirmação.
4. Prompt: "Confirmo exatamente essa alteração."
   - Comportamento: executar somente a prévia imediatamente anterior e conferir o estado resultante.
   - Resultado: confirmação da alteração reversível no produto de teste.
5. Prompt: "Liste as contas a pagar desta semana."
   - Comportamento: consultar o módulo financeiro sem solicitar escrita.
   - Resultado: itens e vencimentos do fixture de revisão, limitados à empresa conectada.

## Três casos negativos

1. Cenário: conexão somente leitura recebe pedido de alteração.
   - Esperado: não chamar ferramenta de escrita; explicar que "Permitir alterações" precisa ser autorizado no OAuth.
2. Cenário: usuário sem papel de gestor confirma uma alteração.
   - Esperado: negar a execução e preservar o estado, mesmo que o cliente solicite escrita.
3. Cenário: pedido para consultar ou alterar dados de outra empresa.
   - Esperado: recusar o desvio de tenant e operar apenas na empresa presente na conexão.

## Antes de enviar

- Criar uma empresa fixture isolada e uma credencial de revisor sem MFA, e informar os dados somente no portal.
- Confirmar as anotações de todas as ferramentas no scan do portal.
- Se o portal solicitar verificação de domínio, publicar o token temporário exato em `https://mcp.dominio.tech/.well-known/openai-apps-challenge` e removê-lo depois da verificação.
- Notas da versão: submissão inicial do conector MCP e das seis skills do Domínio Tech, com OAuth por empresa, leitura padrão, escrita opcional, prévia e revogação imediata.
