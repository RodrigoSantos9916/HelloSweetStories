# Como ligar o site ao Google Sheets

Esta versão foi ajustada para carregar os produtos diretamente de uma planilha do Google Sheets.

Você não precisa mais editar `produtos.xlsx` para mudar produto, preço, descrição, categoria ou estoque.

## 1. Crie a planilha

1. Abra o Google Sheets.
2. Crie uma planilha nova.
3. Importe o arquivo `modelo-google-sheets.csv` que está nesta pasta.
4. Mantenha a primeira linha com os nomes das colunas exatamente como está.

## 2. Colunas que o site usa

| Coluna | Exemplo | Função |
|---|---|---|
| ativo | sim | `sim` aparece no site, `nao` esconde |
| id | CAN001 | Código único do produto |
| nome | Caneca Personalizada | Nome exibido no card |
| categoria | Canecas personalizadas | Usada no filtro |
| preco | 39.90 | Use ponto ou vírgula |
| descricao_curta | Caneca com foto | Texto curto do card |
| descricao_completa | Descrição maior | Texto do modal |
| imagem | assets/produtos/caneca.svg ou URL | Foto do produto |
| personalizavel | sim | Mostra campos de personalização |
| permite_upload | sim | Mostra campo de upload no modal |
| modelos_prontos | Modelo 1\|Modelo 2 | Separe opções com `|` |
| prazo_producao | 1 a 3 dias úteis | Prazo exibido no produto |
| entrega | Fortaleza e região metropolitana | Informação de entrega |
| estoque | 50 | Quantidade informativa |
| destaque | sim | Prioriza nos destaques |
| tags | caneca,presente | Ajuda na busca |

## 3. Como inserir produto

Crie uma nova linha na planilha e preencha as colunas.

O produto aparece no site quando:

```txt
ativo = sim
```

## 4. Como remover produto

Você tem duas opções:

1. Apagar a linha do produto na planilha.
2. Ou deixar a linha e mudar `ativo` para:

```txt
nao
```

Minha recomendação é usar `ativo = nao`, porque assim você não perde o histórico do produto.

## 5. Como trocar preço, nome ou foto

Altere diretamente na célula da planilha.

Depois salve normalmente. O Google Sheets salva automático.

No site, atualize a página com:

```txt
Ctrl + F5
```

## 6. Como publicar a planilha

Opção recomendada:

1. No Google Sheets, clique em `Arquivo`.
2. Clique em `Compartilhar`.
3. Clique em `Publicar na Web`.
4. Escolha a aba da planilha.
5. Escolha o formato `Valores separados por vírgula (.csv)`.
6. Clique em `Publicar`.
7. Copie o link gerado.

Outra opção:

1. Clique em `Compartilhar`.
2. Mude o acesso para `Qualquer pessoa com o link pode visualizar`.
3. Copie o link normal da planilha.

O código aceita tanto o link CSV publicado quanto o link normal `/edit?gid=0`, desde que a planilha esteja pública.

## 7. Onde colocar o link no site

Abra o arquivo `app.js` e encontre:

```js
googleSheetsCsvUrl: "",
```

Cole o link da sua planilha entre as aspas:

```js
googleSheetsCsvUrl: "https://docs.google.com/spreadsheets/d/SEU_ID_DA_PLANILHA/edit?gid=0#gid=0",
```

Ou, se você publicou como CSV:

```js
googleSheetsCsvUrl: "https://docs.google.com/spreadsheets/d/e/SEU_LINK_PUBLICADO/pub?output=csv",
```

## 8. Sobre imagens dos produtos

Você pode usar dois tipos de imagem:

### Imagem dentro do projeto

Exemplo:

```txt
assets/produtos/caneca-personalizada.svg
```

Neste caso, a imagem precisa existir dentro da pasta `assets/produtos`.

### Imagem por link público

Exemplo:

```txt
https://cdn.shopify.com/s/files/...
```

Para mexer nos produtos sem reenviar o site para a Vercel, o melhor é usar imagem por link público.

## 9. Atualização na Vercel

Depois que o link do Google Sheets estiver no `app.js`, você só precisa subir essa versão uma vez para a Vercel.

Depois disso:

```txt
Alterou a planilha → atualizou o site
```

Sem precisar alterar código ou fazer novo deploy para preço, nome, descrição, categoria e status do produto.

Apenas novas imagens locais dentro da pasta `assets/produtos` exigem novo envio para a Vercel.
