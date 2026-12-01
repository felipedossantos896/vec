# ADR-0005 — Mapa de membros e células

- Status: **Aceito** em 2026-11-21 pelo responsável. A Spec 003 implementa o mapa com posição aproximada (grupos de ~300 m), Nominatim no servidor e Leaflet com OpenStreetMap.
- Data: 2026-11-18

- Emenda em 2026-12-01, aprovada pelo responsável (opção B da Spec 030): o ponto confirmado na ficha aparece no lugar exato (arredondado a ~11 m) quando a pessoa autorizou mostrá-lo no mapa da Área. Pontos confirmados antes, com autorização só para a ficha, e todos os demais endereços continuam na grade de ~300 m. Se o endereço mudar, o ponto volta a ser aproximado.

## Contexto
A liderança deseja visualizar distribuição territorial de membros e células para apoiar planejamento.

## Decisão proposta
Criar visualização geográfica com filtros por setor/célula, agrupamento de marcadores e alternância mapa/lista. Mostrar localização aproximada por padrão; exibir endereço exato somente com autorização explícita. Respeitar os mesmos escopos do servidor, sem confiar apenas nos filtros do navegador.

## Alternativas
Mapa público com pontos exatos; relatórios apenas por bairro; mapas estáticos.

## Consequências
Novo fluxo de permissões, dados e integração cartográfica; membros sem coordenadas permanecem visíveis na lista, sem ponto no mapa.

## Validação
Testes de escopo AREA/SETOR/CELULA, não vazamento de coordenadas e comportamento com dados incompletos.
