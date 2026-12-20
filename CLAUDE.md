# Infinity Memory — instruções para o Claude

App de flashcards (PWA estático, GitHub Pages: https://biel1412.github.io/infinity-memory/).
Os dados de estudo ficam no IndexedDB do aparelho do usuário.

## Fluxo principal: o usuário pede baralhos, o Claude cria e envia

O usuário **não cria cards manualmente**. Ele pede algo como
“crie um baralho de X dentro da seção Y” e o Claude:

1. Escreve o pacote em `inbox/<id>.json` (formato abaixo).
2. Registra (ou atualiza) a entrada em `inbox/index.json`.
3. Faz commit e push na `main`. O app busca a caixa de entrada sozinho ao abrir
   (e ao voltar para o app), cria a seção (por nome) e o baralho, e importa os cards.

O usuário apaga cards/baralhos pelo próprio app — o Claude não precisa apagar nada.

### Regras de importação (implementadas em `js/app.js`, `syncInbox`)

- Seção: procurada por **nome** (sem diferenciar maiúsculas); criada se não existir.
- Um pacote só é reprocessado quando sua `version` no índice **aumenta**.
- Só entram cards cujo `id` **nunca foi recebido** naquele aparelho:
  cards apagados pelo usuário não voltam e o progresso dos existentes não muda.
- **Nunca reutilize nem renumere `id` de card** já publicado. Para acrescentar cards a um
  baralho existente, adicione novos ids e aumente `version`.
- A ordem dos cards no arquivo é a ordem em que os novos aparecem no estudo
  (do básico ao avançado).
- Para corrigir um card já enviado, crie outro com id novo (o antigo o usuário apaga).

### Comandos de limpeza (`commands` no índice)

Quando o usuário pedir explicitamente para apagar seções, use `commands` em `inbox/index.json`.
Cada comando roda **uma única vez por aparelho** (o `id` fica registrado em meta `inboxCmds`) e
**antes** dos pacotes:

```json
{ "commands": [ { "id": "limpeza-2026-11-28", "deleteSectionsExcept": ["Programação", "Inglês"] } ], "packs": [ … ] }
```

`deleteSectionsExcept` apaga as seções que não estão na lista, junto com os baralhos e cards delas.
`deletePacks: ["pack-id"]` apaga só os baralhos que vieram desses pacotes (tire-os também do índice).
`moveDecks: ["pack-id"]` + `toSection: {name, emoji, color}` move baralhos para outra seção **mantendo o progresso**
(atualize também `section` no pacote e no índice, sem subir a `version`). `deleteEmptySections: ["Nome"]` apaga seções que ficaram vazias.
Inclua sempre as seções dos pacotes que estão sendo enviados. Nunca reutilize o `id` de um comando.
Remova também do índice os pacotes dessas seções.

### `inbox/index.json`

```json
{
  "packs": [
    { "id": "csharp-completo", "version": 1, "file": "inbox/csharp-completo.json",
      "title": "C# — do básico ao avançado", "section": "Programação", "cards": 191, "updated": "2026-11-28" }
  ]
}
```

### Pacote `inbox/<id>.json`

```json
{
  "id": "csharp-completo",
  "version": 1,
  "section": { "name": "Programação", "emoji": "💻", "color": 4 },
  "deck": { "name": "C# — do básico ao avançado", "emoji": "🟣", "color": 0, "ttsLang": "pt-BR" },
  "cards": [
    {
      "id": "cs001",
      "tags": ["fundamentos"],
      "front": [ { "type": "text", "text": "O que é o **CLR**?" } ],
      "back":  [ { "type": "text", "text": "Common Language Runtime…" },
                 { "type": "code", "lang": "csharp", "code": "Console.WriteLine(1);" } ]
    }
  ]
}
```

Blocos aceitos:
- `{"type":"text","text":"..."}` — aceita `**negrito**`, `*itálico*`, `==destaque==`, `` `código` `` e `\n`.
  Um texto curto sozinho na frente aparece grande e centralizado.
- `{"type":"code","lang":"csharp","code":"..."}` — linguagens: `javascript`, `typescript`, `python`,
  `java`, `kotlin`, `c`, `csharp`, `go`, `rust`, `php`, `sql`, `html`, `css`, `bash`, `json`, `text`.
- `{"type":"image","src":"inbox/img/arquivo.png"}` — imagem baixada e guardada no aparelho.
- Uma string solta equivale a um bloco de texto.

`color` de seção/baralho: índice 0–7 (0 roxo, 1 ciano, 2 rosa, 3 verde, 4 laranja, 5 lilás, 6 azul, 7 coral).
`ttsLang` (leitura em voz alta): `pt-BR`, `en-US`, `es-ES`, `fr-FR`, `de-DE`, `it-IT`, `ja-JP`, `zh-CN`, `ko-KR`.

### Boas práticas para os cards

- Escreva em português do Brasil, frente curta e verso objetivo.
- Um conceito por card; use blocos de código para exemplos e perguntas “o que imprime?”.
- Ordene do básico ao avançado; use `tags` para o tema.
- Confira a exatidão técnica (versões de linguagem/framework citadas).

## Estrutura

```
index.html, css/app.css, js/app.js   app
js/srs.js                             repetição espaçada (SM-2 estilo Anki)
js/highlight.js                       realce de sintaxe
js/db.js                              IndexedDB
inbox/                                baralhos enviados pelo Claude
sw.js                                 cache offline (suba a versão do CACHE ao mudar arquivos do app)
```
