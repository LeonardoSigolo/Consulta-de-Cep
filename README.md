# Exercício: consultor de CEPs com async/await

Exercício de estudos para fixar `async/await` e `fetch` em JavaScript, usando uma API real em vez de simular espera com `setTimeout`.

## API utilizada

[ViaCEP](https://viacep.com.br), API pública e gratuita, sem chave de acesso.

```
GET https://viacep.com.br/ws/{cep}/json/
```

## Requisitos

- Node.js 18 ou superior (já inclui `fetch`) ou o console do navegador
- Para usar `await` no topo do arquivo no Node, o arquivo precisa ser um módulo ES: use a extensão `.mjs` ou adicione `"type": "module"` no `package.json`

## Como executar

```bash
node index.mjs
```

## O que o exercício pede

### Parte 1: uma consulta

Criar `async function buscarCep(cep)` que faz o `fetch`, converte a resposta com `await resp.json()` e retorna um objeto com `{ cep, logradouro, bairro, cidade, uf }`.

### Parte 2: tratamento de erros

A função precisa lidar com três situações diferentes:

| Situação | Como a API se comporta | Como tratar |
|---|---|---|
| CEP inexistente (`"00000000"`) | Responde **200** com `{ "erro": true }` | Checar `dados.erro` e lançar erro |
| CEP malformado (`"123"`) | Responde **400** com corpo que não é JSON | Checar `resp.ok` **antes** do `resp.json()` |
| Sem internet | O próprio `fetch` rejeita a promise | Cai no `catch` sem nenhum código extra |

### Parte 3: várias consultas

Dada a lista:

```js
const ceps = ["18200000", "01001000", "30140071", "00000000", "abc"];
```

- [x] Buscar todos **em sequência** (`for...of` com `await`) e medir o tempo com `console.time`
- [x] Buscar todos **em paralelo** com `Promise.all` e observar o que acontece quando um falha
- [x] Refazer com `Promise.allSettled`, separando os que deram certo dos que falharam
- [x] Comparar os tempos entre sequencial e paralelo

### Desafio extra

- [x] Limitar a **3 requisições simultâneas**, processando a lista em lotes (simula uma API com rate limit)

## Código

```javascript
const ceps = ["18200000", "01001000", "30140071", "00000000", "abc"];

// Parte 1 e 2: uma consulta, com validação
async function buscarCep(cep) {
  const resp = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
  if (!resp.ok) throw new Error(`Formato inválido (HTTP ${resp.status})`);

  const dados = await resp.json();
  if (dados.erro) throw new Error("CEP não encontrado");

  return {
    cep: dados.cep,
    logradouro: dados.logradouro,
    bairro: dados.bairro,
    cidade: dados.localidade,
    uf: dados.uf,
  };
}

// Parte 3a: sequencial, uma consulta de cada vez
async function buscarVariosSequencial(ceps) {
  const certos = [];
  const falhas = [];

  for (const cep of ceps) {
    try {
      certos.push(await buscarCep(cep));
    } catch (e) {
      falhas.push({ cep, motivo: e.message });
    }
  }

  return { certos, falhas };
}

// Parte 3b: paralelo, todas ao mesmo tempo, sem perder as que deram certo
async function buscaVariosParalelo(ceps) {
  const dados = await Promise.allSettled(ceps.map((cep) => buscarCep(cep)));

  const certos = [];
  const falhas = [];

  dados.forEach((dado, i) => {
    if (dado.status === "fulfilled") {
      certos.push(dado.value);
    } else {
      falhas.push({ cep: ceps[i], motivo: dado.reason.message });
    }
  });

  return { certos, falhas };
}

// Desafio extra: em lotes, no máximo `tamanho` consultas ao mesmo tempo
async function buscaVariosEmLote(ceps, tamanho = 3) {
  const certos = [];
  const falhas = [];

  for (let i = 0; i < ceps.length; i += tamanho) {
    const lista = ceps.slice(i, i + tamanho);
    const resultado = await buscaVariosParalelo(lista);

    certos.push(...resultado.certos);
    falhas.push(...resultado.falhas);
  }

  return { certos, falhas };
}

// Execução e comparação dos tempos
const estrategias = [
  ["Sequencial", buscarVariosSequencial],
  ["Paralelo", buscaVariosParalelo],
  ["Lotes de 3", buscaVariosEmLote],
];

for (const [nome, estrategia] of estrategias) {
  console.time(nome);
  const { certos, falhas } = await estrategia(ceps);
  console.timeEnd(nome);

  console.log("Certos:", certos);
  console.log("Falhas:", falhas);
}
```

## Resultado dos tempos

Medidos com `console.time` na mesma lista de 5 CEPs. Os valores variam com a internet, então vale rodar mais de uma vez.

| Estratégia | Tempo | Observação |
|---|---|---|
| Sequencial | _preencher_ | Soma do tempo de todas as consultas |
| Paralelo | _preencher_ | Aproximadamente o tempo da consulta mais lenta |
| Lotes de 3 | _preencher_ | Dois lotes em sequência, com paralelismo dentro de cada um |

Em todas as estratégias o resultado esperado é o mesmo: 3 CEPs em `certos` e 2 em `falhas` (`00000000` e `abc`).

## O que aprendi

**Sobre `async/await` e `fetch`**
- Toda função `async` retorna uma Promise, então quem chama precisa usar `await`
- `fetch` exige **dois** `await`: um para a resposta e outro para ler o corpo (`resp.json()`)
- `fetch` só rejeita em erro de rede. Status 4xx e 5xx **não** caem no `catch`, então é preciso checar `resp.ok`
- Uma API pode responder 200 e mesmo assim indicar erro no corpo (`{ "erro": true }`)
- `throw` interrompe a função e o erro sobe até o `try/catch` mais próximo
- CEP deve ser passado como **string**, senão o zero à esquerda se perde
- Usar `e.message` no `catch` em vez de um texto fixo mostra o erro real

**Sobre várias requisições**
- Sequencial (`for...of` com `await`): uma de cada vez, tempo total é a **soma**
- Paralelo (`map` + `Promise.all`): todas juntas, tempo total é o da **mais lenta**
- `Promise.all` é "tudo ou nada": se uma falha, rejeita na hora e perde os resultados das outras
- `Promise.allSettled` nunca rejeita e devolve `{ status, value }` ou `{ status, reason }` para cada Promise, na mesma ordem da lista
- `await` dentro do `map` não resolve sozinho: é preciso o `Promise.all` em volta
- `forEach` com `async` não espera, então para sequencial se usa `for...of`
- Em lotes, `slice(i, i + n)` pega o pedaço e o `await` dentro do `for` espera cada lote terminar
- `push(...array)` (spread) adiciona os itens de um array a outro. `+=` não junta objetos
- Cada função com uma responsabilidade: `buscarCep` valida um CEP, as outras decidem como rodar vários

## Tecnologias

- JavaScript (ES2022)
- Node.js
- API ViaCEP
