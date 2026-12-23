<img src="icone-192.png" width="96" alt="Logo do Poltrona: uma estrela sentada em uma poltrona">

# Poltrona

**[Abrir o app](https://f-henrique-m.github.io/poltrona/)**

Lançamentos e meu diário de filmes, séries e animes, em português do Brasil. Funciona no navegador e pode ser instalado na tela de início do iPhone.

É meu primeiro projeto publicado.

## O que ele faz

- **Casa:** o que está nos cinemas, novidades do streaming, séries que estrearam, animes populares e animes com episódio novo
- **Estrela:** minhas avaliações, de 0,5 a 5 estrelas
- **Lupa:** busca de filmes, séries e animes, e o que está em alta na semana
- **Marcador:** lista do que quero ver
- **Perfil:** foto, nome, 9 ambientes de cor (um deles segue o filme em destaque) e backup
- Mostra em qual streaming o título está no Brasil
- Cria uma imagem da avaliação para postar nos stories do Instagram, em três estilos: Vitrine, Cartaz e Colagem
- Abre sem internet, com os últimos lançamentos carregados

## Como usar

1. Crie uma conta grátis em [themoviedb.org](https://www.themoviedb.org) e peça uma chave de API nas configurações da conta.
2. Abra o app e cole a chave em **Perfil > Conexão com o TMDB**.

A chave e as avaliações ficam só no aparelho. Nenhuma delas é enviada para este repositório. Para mais segurança, o app só conversa com os serviços listados nos créditos, e o arquivo de backup não leva a chave.

## Arquivos

| Arquivo | Para que serve |
| --- | --- |
| `index.html` | A estrutura das telas |
| `style.css` | O visual |
| `temas.js` | As cores do app |
| `story.js` | Os três estilos de imagem para o story e a marca do app |
| `app.js` | O funcionamento: lançamentos, busca, notas, story e backup |
| `sw.js` | Faz o app abrir sem internet |
| `manifest.webmanifest` | Nome e ícone para instalar no celular |
| `titulo.woff2` | A fonte dos títulos |

Feito com HTML, CSS e JavaScript puros, sem bibliotecas. O banco de dados é o IndexedDB, que já vem dentro do navegador.

## Créditos

- Dados e imagens fornecidos pelo [TMDB](https://www.themoviedb.org). Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.
- Informações de streaming fornecidas pelo [JustWatch](https://www.justwatch.com).
- Imagens de personagens para a foto do perfil: [AniList](https://anilist.co) (animes), [TVmaze](https://www.tvmaze.com) (séries, licença CC BY-SA) e [superhero-api](https://github.com/akabab/superhero-api) (filmes). Elas são carregadas na hora e não ficam neste repositório. Os personagens pertencem aos seus donos.
- Quando o servidor de capas falha, elas são buscadas pelo [wsrv.nl](https://wsrv.nl).
- Fonte dos títulos: [Unbounded](https://github.com/googlefonts/unbounded), licença SIL OFL 1.1 (`titulo-LICENCA.txt`).
- Paletas de cores inspiradas em publicações de [@uiuxaadi](https://www.instagram.com/uiuxaadi/) no Instagram.

Projeto sem fins comerciais.
