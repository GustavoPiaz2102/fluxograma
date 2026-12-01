# Fluxograma: Grade curricular UFSC Joinville

Página para acompanhar a grade curricular dos cursos da UFSC Joinville: escolha o curso, marque as disciplinas cursadas e veja o progresso e os pré-requisitos.

🔗 **Online:** https://fluxograma.servercontrol.dev.br/

## Funcionalidades

- Seleção de curso e grade curricular
- Marcação de disciplinas concluídas
- Pré-requisitos de cada disciplina
- Barra de progresso
- Tema claro/escuro

## Estrutura

```
.
├── src/
│   ├── index.html   # estrutura da página (HTML)
│   ├── styles.css   # aparência (cores, layout, tema claro/escuro)
│   ├── data.js      # dados: cursos, grades, disciplinas e pré-requisitos
│   └── app.js       # comportamento (seletores, marcar disciplina, progresso)
├── build.py         # junta tudo em um único arquivo
└── dist/
    └── grade.html   # saída do build (arquivo único, pronto para publicar)
```

## Como usar

Edite os arquivos em `src/` e rode o build:

```bash
python3 build.py
```

O resultado é o `dist/grade.html`, um arquivo único com HTML, CSS e JS embutidos. Dá pra abrir direto no navegador ou publicar em qualquer servidor estático.

## Deploy :D

Servido por nginx a partir da pasta `dist/`, publicado via Cloudflare Tunnel:

```nginx
server {
    listen 8095;
    server_name fluxograma.servercontrol.dev.br;

    root /var/www/fluxograma/dist;
    index grade.html;

    location / {
        try_files $uri $uri/ =404;
    }
}
```

Fluxo de atualização: editar `src/` → `python3 build.py` → pronto (arquivos estáticos, não precisa recarregar o nginx).

## Editando os dados

Cursos, disciplinas e pré-requisitos ficam em `src/data.js`. Para adicionar ou corrigir uma grade, é só mexer nesse arquivo e rodar o build de novo.
