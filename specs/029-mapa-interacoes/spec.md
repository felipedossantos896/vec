# Interações do mapa no padrão dos apps de localização

Aprovada pelo responsável em 01/12/2026 ("seguir as recomendações de mercado"). Issue #296. Sobre as Specs 012, 014, 017, 025 e 028; a posição continua aproximada (ADR-0005), o que muda é a apresentação.

Referências de mercado: Life360, Find My, Google Maps, Leaflet.markercluster/Supercluster (agrupamento e spiderfy).

1. **Rótulo curto:** uma pílula por marcador: "Ana", "Ana e Bia", "Ana, Bia +2". A pilha mostra até 3 rostos e um "+N". Substitui a lista de nomes em cartões empilhados (#249); os nomes completos ficam no leque e no rótulo acessível.
2. **Agrupamento por zoom:** áreas a menos de ~80 px na tela viram um marcador. Tocar nele aproxima o mapa até separar. Ao mudar o zoom, as pessoas deslizam entre o agrupamento e as posições próprias.
3. **Leque (spiderfy):** quem está na mesma área abre em elipse (até 8) ou em anéis em volta do ponto, com uma linha fina até o centro e o nome de cada um. Cada rosto abre o cartão apontado para ele. Fecha ao tocar fora, arrastar, dar zoom ou Esc (com o foco de volta). O mapa desliza se o leque não couber.
4. **Hover, pressão e foco:** hover levanta a pilha e afasta os rostos; pressão encolhe 5%; com cartão fixo ou leque aberto, o resto do mapa recua.
5. **Entrada e deslocamento:** marcadores entram em sequência curta no primeiro desenho; quem muda de posição desliza até a nova (380 ms).
6. **Atualização:** salvar ou remover o endereço e salvar o ponto recarregam o mapa na hora.
7. **Movimento reduzido:** sem animações; o comportamento é o mesmo.

## Ajuste de 01/12/2026 (pedido do responsável)

- **Juntos, mostra quantos são:** o marcador com mais de uma pessoa mostra "2 pessoas" em vez dos nomes colados. Os nomes aparecem separados no leque.
- **Prévia ao passar o mouse:** os rostos se separam em leque, com os nomes, e voltam ao sair. O resto do mapa não recua. Clicar fixa o leque. No agrupamento de áreas diferentes, o clique continua aproximando o mapa.
- **Separação automática:** a partir do zoom 16 (nível de rua), quem está no mesmo ponto aparece já separado, com os nomes, sem precisar tocar. O centro vira um ponto discreto de onde saem as linhas.
- **Cordas e nomes:** as linhas do leque são curvas e caem para baixo, como uma corda (2,5 px). Os nomes aparecem inteiros, sem reticências, e o leque abre largo o bastante para o maior nome.
- **Ritmo:** a prévia só abre se o mouse parar 120 ms. A abertura dura 300 ms com mola suave e 30 ms entre rostos. A saída dura 170 ms, sem mola.
- **Rostos maiores:** 46 px no computador e 50 px no celular, no lugar dos 36/40 px da Spec 025. Selos, pilha, leque e agrupamento acompanham.
