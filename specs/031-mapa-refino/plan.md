# Plano

Quatro frentes em paralelo, cada uma numa branch a partir de `main`, com o CSS em arquivo próprio para evitar conflito:

| Tarefa | Arquivos principais | CSS |
|---|---|---|
| T001 marcadores | `mapa.ts` (desenho dos marcadores e leque), `mapa-regras.ts`, `frontend/test/mapa.test.js` | `area-marcadores.css` |
| T002 visão geral | `area.ts`, `area-regras.ts`, testes de área | `area-painel.css` |
| T003 lista lateral | `area-layout.ts`, `gaveta-regras.ts`, marcação da gaveta em `index.html`, função de destaque em `mapa.ts` | `area-lateral.css` |
| T004 controles e cabeçalho | `iniciarLeaflet`/fundo em `mapa.ts`, barra de filtros e topo em `index.html`, `admin.ts` | `area-controles.css` |

Regras: sem `<svg>` escrito à mão (ícones pelo pacote), CSP sem estilos inline, sem dados reais nos testes, cada PR mergeado com CI verde.
