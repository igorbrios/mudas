# Vitrine · Viveiro Árvores e Rios

Site do cliente: espécies, tamanhos e preços. Sem mapa, sem login, só leitura.

- Os dados vêm de `vitrine/catalogo` no Firebase, uma cópia limpa que o app do viveiro (estoque-pai) refaz sozinho.
- Ali só entram espécie, nome científico, embalagem, altura, preço e "Últimas unidades". Código, quantidade exata, observações, conferir, origem e mapa nunca saem do app.
- O pedido vai pelo WhatsApp: ponha o número em `config.js`.
- As regras do Firestore (público lê só a vitrine) ficam fora do git, no computador.
- Sem build: é só HTML, CSS e JS. Publica no GitHub Pages.
