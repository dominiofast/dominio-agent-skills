---
name: dominio-tech
description: Operar o ERP Domínio Tech por MCP para consultar ou gerenciar restaurantes, pedidos, vendas, cardápio, estoque, caixa, financeiro, fiscal, clientes, marketing, entregas e RH. Use quando o usuário pedir dados ou ações da loja conectada.
---

# Domínio Tech

Use o servidor MCP `dominio-tech` como fonte de verdade. Descubra o catálogo atual pelo MCP; nunca invente nomes, argumentos ou resultados de ferramentas.

## Fluxo obrigatório

1. Antes da primeira operação, use a ferramenta de identidade disponível no MCP para confirmar empresa, papel e permissões.
2. Para consultas, chame a ferramenta adequada e apresente somente dados retornados pelo ERP. Informe período e empresa quando isso evitar ambiguidade.
3. Para alterações, obtenha e mostre a prévia completa. Não trate intenção inicial como confirmação.
4. Espere um “sim” explícito do usuário sobre aquela prévia e só então execute a confirmação exigida pela ferramenta.
5. Após executar, confira o resultado retornado. Se houver dúvida, consulte o estado atual antes de repetir.

## Limites

- Respeite a empresa e as permissões da conexão; nunca tente contornar escopo de leitura ou papel do usuário.
- Não exponha tokens, credenciais, documentos pessoais, dados bancários ou outros dados sensíveis desnecessários.
- Não repita uma ação após timeout sem verificar se ela já foi aplicada.
- Se uma capacidade não aparecer no catálogo MCP, diga que ela não está disponível nesta versão.
