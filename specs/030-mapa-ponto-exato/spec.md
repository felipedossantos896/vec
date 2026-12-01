# Ponto exato no mapa para quem autorizou

Opção B aprovada pelo responsável em 01/12/2026. Issue #298. Emenda o ADR-0005.

Problema: o líder ajustava o ponto da casa na ficha, mas no mapa da Área a pessoa continuava no centro da grade de ~300 m. Parecia que o mapa ainda usava o CEP.

Regras:
- **Ponto exato no mapa:** o ponto confirmado na ficha vai para o mapa no lugar exato, arredondado a ~11 m, quando a pessoa autorizou mostrá-lo no mapa da Área para a liderança.
- **Quem mora junto:** fica no mesmo ponto e abre em leque (Spec 029).
- **Pontos antigos:** os confirmados antes desta mudança foram autorizados só para a ficha. Continuam aproximados até alguém confirmar de novo com o texto novo. A ficha avisa isso.
- **Endereço mudou:** se a rua, o número ou o complemento mudar, o ponto e a autorização somem e a pessoa volta à grade.
- **Demais endereços:** sem ponto confirmado, seguem na grade de ~300 m.
- **Indicação no cartão:** "Ponto confirmado na ficha" ou "Posição aproximada, num raio de ~300 m".
- **Escopo:** o mesmo do mapa e da ficha. Ninguém vê pontos de pessoas fora do que já acompanha.

Sem migração: a autorização do mapa fica em `geo_fonte = 'manual_mapa'`, que já é zerado junto com a coordenada quando o endereço muda.
