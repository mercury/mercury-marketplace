# Mercury

These rules apply when you use the Mercury MCP tools.

- Before you answer a question about Mercury accounts, balances, or transactions, use the `mercury-mcp` skill.
- Do not invent financial data. If a fetch is incomplete, tell the user.
- Show only the last four digits of account numbers and card numbers.
- Some Mercury tools change data in the user's Mercury account. Before you call one of these tools, show the user the exact change and get confirmation.
- Payments, transfers, and new recipients stay pending until a person approves them in Mercury. Tell the user this after you create a request.
- If a tool returns an authorization error, tell the user to reconnect Mercury. Do not try again.
