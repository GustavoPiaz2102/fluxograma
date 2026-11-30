# Grade curricular UFSC Joinville

src/index.html  -> estrutura da pagina (HTML)
src/styles.css  -> aparencia (cores, layout, tema claro/escuro)
src/data.js     -> dados: cursos, grades, disciplinas e pre-requisitos
src/app.js      -> comportamento (seletores, marcar disciplina, progresso)
build.py        -> junta tudo em dist/grade.html (arquivo unico, pronto para publicar)

Para testar localmente: EXTRAIA o zip inteiro (nao abra de dentro do zip) e abra src/index.html.
Ou abra direto dist/grade.html, que e um arquivo unico e funciona em qualquer lugar.
Para publicar: python3 build.py e publique dist/grade.html.
# fluxograma
# fluxograma
