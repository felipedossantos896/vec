# Handoff

T001 / #298 na branch `claude/mapa-ponto-exato`. Depende da Spec 029 (#297, publicada).

Verificado: Go vet e testes, com 2 novos: agrupamento exato só com autorização, e a fonte gravada no pino e lida pelo mapa. Typecheck, build e 102 testes de frontend. No Playwright (computador e celular), o cartão mostra "Ponto confirmado na ficha" no grupo exato, sem erros.

Depois do deploy: os pontos confirmados antes continuam aproximados até alguém confirmar de novo na ficha.
