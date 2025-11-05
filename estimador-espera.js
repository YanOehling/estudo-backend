// estimador.js
const express = require('express');
const axios = require('axios'); // versão simples e correta
const app = express();

const service = '/EstimadorEspera';
const PORT = 8050;

app.use(express.json());

// armazenamento em memória dos tempos (idAtracao -> segundos/minutos conforme seus dados)
let tempos_espera = {};

// evita reentrância: se uma atualização ainda está em andamento, ignora chamadas extras
let updating = false;

async function atualizarResultado() {
  if (updating) return; // evita chamadas concorrentes
  updating = true;

  try {
    // pegar filas
    const filasRes = await axios.get('http://localhost:8060/ControleFilas/get-all');
    const filas = Array.isArray(filasRes.data) ? filasRes.data : [];

    // novo mapa temporário para só trocar ao final (evita estado parcial em caso de erro)
    const novoMapa = {};

    for (const f of filas) {
      if (!f || typeof f.idAtracao === 'undefined') continue;

      try {
        const atracaoRes = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${f.idAtracao}`);
        const atracao = atracaoRes.data;

        // validar números
        const tamanho_atual = Number(f.tamanho_atual) || 0;
        const capacidade = Number(atracao && atracao.capacidade) || 1; // evitar divisão por zero
        const tempo_estimado = Number(f.tempo_estimado) || 0;

        // cálculo típico: quantos "lotes" (batches) serão necessários?
        // usar Math.ceil(tamanho / capacidade) — usar % provavelmente está errado.
        const lotes = Math.ceil(tamanho_atual / capacidade);
        const tempoTotal = lotes * tempo_estimado;

        novoMapa[String(f.idAtracao)] = tempoTotal;
      } catch (errAttr) {
        console.error(`Erro pegando atracao ${f.idAtracao}:`, errAttr.message);
        // opcional: deixar valor anterior se existir
        if (tempos_espera[String(f.idAtracao)] !== undefined) {
          novoMapa[String(f.idAtracao)] = tempos_espera[String(f.idAtracao)];
        }
      }
    }

    // substitui o mapa somente se tudo correu razoavelmente
    tempos_espera = novoMapa;
  } catch (err) {
    console.error('Erro ao atualizar tempos estimados de espera:', err.message);
    // mantém tempos_espera anterior em caso de erro global
  } finally {
    updating = false;
  }
}

// primeira execução
atualizarResultado();
// atualiza a cada 30s
setInterval(atualizarResultado, 30 * 1000);

// Rotas
app.get(`${service}/get-all`, (req, res) => {
  // devolve objeto plano: { "123": 45, "456": 120 }
  res.json(tempos_espera);
});

app.get(`${service}/get/:idAtracao`, (req, res) => {
  const id = String(req.params.idAtracao);
  const tempo = tempos_espera[id];

  if (typeof tempo === 'undefined') {
    return res.status(404).json({ error: 'Tempo de espera não encontrado para essa atração' });
  }

  res.json({ 'tempo-espera': tempo });
});

app.listen(PORT, () => {
  console.log(`Estimador de espera rodando na porta ${PORT}`);
});
