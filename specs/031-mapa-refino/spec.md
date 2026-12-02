# Spec 031: refino visual do mapa da Área

Origem: o redesign "Mapa da área" e o documento "Melhorias visuais — Mapa da área" (2 dez 2026). A tela já tem mapa em tela cheia, painel "Visão geral", gaveta, cor por célula e enquadramento automático (Specs 016, 025, 028–030). Esta spec ajusta hierarquia e uso de espaço.

## Objetivo

Que o mapa mostre de cara onde agir: quem está sem discipulador, de qual célula é cada pessoa e onde estão todos, no computador e no celular.

## Requisitos

### R1. Marcadores (T001)
- O anel de cada rosto usa a cor da célula; quem está sem célula fica com anel cinza tracejado.
- Legenda pequena no canto do mapa explica os selos (sem discipulador, líder, casa da célula) e o anel.
- Grupos seguem uma regra só: até 3 rostos sobrepostos e depois "+N". O grupo mostra um selo único "N !" com quantas pessoas ali estão sem discipulador, em vez de vários "!".
- Rótulos do marcador um pouco maiores.

### R2. Visão geral (T002)
- Os três números do topo (Pessoas, Sem discipulador, Prontos para servir) viram os filtros; o selecionado fica destacado. O bloco "Filtrar o mapa" sai.
- "Sem discipulador" com fundo laranja suave quando maior que zero.
- Na lista de células aparece "Sem célula: N" quando houver.
- "Nova pessoa" vira botão primário.
- Celular: a gaveta recolhida mostra os mesmos números como chips clicáveis (15 pessoas · 7 sem discipulador · 12 prontos).

### R3. Computador: lista lateral (T003)
- A partir de 1024 px a gaveta inferior dá lugar a uma lista lateral à direita, recolhível, com as pessoas filtradas. Passar o mouse ou focar um nome destaca o marcador. A gaveta continua no celular.
- O enquadramento automático desconta painel, lista e cabeçalho, para todos aparecerem no centro.

### R4. Controles, mapa base e cabeçalho (T004)
- Zoom com margem e fundo branco com sombra no computador; no celular, no lugar de + e −, um botão "recentralizar" que volta a mostrar todos.
- Créditos do mapa recolhidos num "ⓘ" (a atribuição continua acessível); escala menor.
- Mapa base com menos rótulos: sem escudos de rodovia e rótulos de bairro mais claros.
- Selects de setor e célula em estilo chip; no celular viram um botão "Filtros" com contador que abre uma folha.
- Bloco de controles com fundo; título "Mapa da área" só para leitores de tela.
- Cabeçalho e menu sem papel repetido; nome do usuário visível. "Ajustes" nos dois tamanhos. Sair continua acessível a todos os perfis, mas fora do alcance de um toque acidental no celular.

## Fora do escopo
- Território sombreado da célula: as posições são aproximadas (~300 m, ADR-0005), um contorno sugeriria precisão que não existe. Fica para depois.
