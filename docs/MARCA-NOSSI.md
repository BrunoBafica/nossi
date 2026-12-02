# Marca Nossi — guia rápido

## Conceito
**Nossi** vem de "nosso/nossa": o app é da família inteira, não só dos pais. É curto (5 letras), fácil de falar e de digitar, soa bem em português e não carrega a palavra "rotina" ou "mesada" — o produto pode crescer (hábitos, metas, poupança) sem o nome ficar pequeno.

**Símbolo:** um arco (os responsáveis, a casa, o abrigo) abraçando uma figura âmbar (a criança). O ponto âmbar no "i" do logotipo repete a criança.

## Cores
| Uso | Cor | Hex |
|---|---|---|
| Índigo (início do degradê, texto do logotipo) | | `#4338CA` / `#312E81` |
| Violeta (meio do degradê) | | `#7C3AED` |
| Magenta (fim do degradê) | | `#DB2777` |
| Âmbar (criança, ponto do "i") | | `#FBBF24` |

Degradê oficial: 135°, índigo → violeta (55%) → magenta.

## Arquivos (`brand/`)
- `svg/`: `nossi-marca`, `-preto`, `-branco`, `nossi-wordmark` (+ `-branco`), `nossi-horizontal`, `nossi-vertical`, `nossi-icone-app`, `nossi-icone-maskable`, `nossi-favicon`, `_previa`.
- `png/`: ícones 16 a 1024, maskable 192/512, marca, horizontal, vertical, `_previa.png`.
- O app usa `src/app/ui/logo.ts` (SVG inline) e `public/icons/*`.

## Uso
- Fundo claro: marca com degradê + logotipo `#312E81`. Fundo escuro/colorido: marca branca com criança âmbar + logotipo branco. Uma cor só (carimbo, fax): versões preta/branca.
- Área de respiro: metade da largura do arco em todos os lados.
- Tamanho mínimo: marca 16 px (use o ícone de app, não o arco solto); logotipo horizontal 80 px de largura.
- Não: esticar, girar, trocar as cores, aplicar sombra forte, colocar o degradê sobre fundo violeta/magenta.
- Escreva sempre "Nossi" (só a inicial maiúscula) no texto corrido; o logotipo em minúsculas é só arte.

## Pesquisa de nome (resumo)
Concorrentes/referências: Greenlight, BusyKid, GoHenry, Homey, Cozi, OurHome, GoKids, NeatKid, Rotina Divertida.
Descartados por conflito: Brota (Brota Company), Kindoo (Kindoo LLP), Semeia (fintech Semeia Crédito Rural e Instituto Semeia), Bentevi (app iOS existente e app infantil do Detran-SP), Rotiva (marca de pneus), Brilha e Combina (genéricos demais, difíceis de registrar).
"Nossi": nenhuma colisão relevante na busca web feita aqui.

## O que NÃO foi verificado (faça antes de investir na marca)
1. **INPI:** busca de marca nas classes 9, 36, 41 e 42 (busca.inpi.gov.br) e, se for seguir como produto, o depósito com um profissional de PI.
2. **Domínios:** nossi.com.br, nossi.app, getnossi.com (registro.br e registradores internacionais).
3. **Redes sociais:** @nossi / @nossiapp no Instagram, TikTok, YouTube e LinkedIn.
4. **Lojas:** disponibilidade do nome na App Store e no Google Play.
5. Atualizar `CONTROLLER` em `src/app/core/legal.ts` e o nome de exibição do app no Firebase (Autenticação → modelos de e-mail e "nome público" do projeto), pois os e-mails de verificação ainda mostram o nome antigo.
