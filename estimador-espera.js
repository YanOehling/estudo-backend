const express = require('express');
const app = express();
const { default: axios } = require('axios');

const service = '/EstimadorEspera';
let PORT = 8050;

app.listen(PORT, () => {
    console.log(`Estimador de espera rodando na porta ${PORT}`);
});


let tempos_espera = {};
async function atualizarResultado() {
    try {
        const filas = await axios.get("http://localhost:8060/ControleFilas/get-all");
        for (f in filas){
            let atracao = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${f.idAtracao}`);
            resultadoAtual[`${f.idAtracao}`] = (f.tamanho_atual % atracao.capacidade) * f.tempo_estimado;
        }
    } catch (err) {
        console.error("Erro ao atualizar tempos estimados de espera: ", err.message);
    }
}

atualizarResultado();
setInterval(atualizarResultado, 30 * 1000);


app.get(service + "/get-all/", (req, res) => {
    res.json({tempos_espera});
});

app.get(service + "/get/:idAtracao", (req, res) => {
    tempo_atracao = tempos_espera[req.params.idAtracao];
    res.json({"tempo-espera": tempo_atracao});
});
