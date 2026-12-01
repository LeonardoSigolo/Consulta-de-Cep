const ceps = ["18200000", "01001000", "30140071", "00000000", "abc"];

async function buscarCep(cep) {
  const resp = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
  if (!resp.ok) throw new Error("Formato inválido");
  const dados = await resp.json();
  if (dados.erro) throw new Error("Cep não encontrado");

  return {
    cep: dados.cep,
    logradouro: dados.logradouro,
    bairro: dados.bairro,
    cidade: dados.localidade,
    uf: dados.uf,
  };
}

async function buscarVariosSequencial(ceps) {
  console.time("Sequencial");
  for (const cep of ceps) {
    try {
      const res = await buscarCep(cep);
      console.log(res);
    } catch (e) {
      console.log(`Erro: ${e.message}`);
    }
  }
  console.timeEnd("Sequencial");
}

async function buscaVariosParalelo(ceps) {
  console.time("Paralelo");

  const promises = ceps.map((cep) => buscarCep(cep));
  const dados = await Promise.allSettled(promises);

  const certos = [];
  const falhas = [];

  dados.forEach((dado, i) => {
    if (dado.status === "fulfilled") {
      certos.push(dado.value);
    } else {
      falhas.push({ cep: ceps[i], motivo: dado.reason.message });
    }
  });

  console.log(certos);
  console.log(falhas);

  console.timeEnd("Paralelo");

  return { certos, falhas };
}

async function buscaVariosEmLote(ceps, tamanho = 3) {
  console.time("Lotes");

  const certos = [];
  const falhas = [];

  for (let i = 0; i < ceps.length; i += tamanho) {
    const lista = ceps.slice(i, i + tamanho);
    const resultados = await buscaVariosParalelo(lista);
    certos.push(...resultados.certos);
    falhas.push(...resultados.falhas);
  }

  console.log(certos);
  console.log(falhas);
  console.timeEnd("Lotes");

  return { certos, falhas };
}

// buscarVariosSequencial(ceps);
// buscaVariosParalelo(ceps);
buscaVariosEmLote(ceps);
