# Handoff

T001 / #296 na branch `claude/mapa-interacoes`.

Verificado: typecheck, build, 102 testes de frontend (3 novos de regras do mapa). Playwright no Chromium (1440×900 e 390×844 com toque), com a CSP do painel e mock com pessoas no mesmo ponto e áreas próximas: leque abre com 5, cartão aponta para o rosto, Esc fecha cartão e depois o leque, foco some, ao afastar as áreas se agrupam e o toque aproxima até separar, o leque desliza para caber no celular, sem erros de página.

Próximo: PR 2, ponto exato para quem confirmou o ponto com consentimento (opção B).

Ajuste (branch `claude/mapa-expandir`): "N pessoas" no marcador, prévia em leque ao passar o mouse e separação automática no zoom ≥ 16. Verificado: typecheck, build, 101 testes de frontend. No Playwright (computador e celular), passaram a prévia, o fechamento ao sair, a separação no zoom 16 e o cartão a partir do leque automático, sem erros.
