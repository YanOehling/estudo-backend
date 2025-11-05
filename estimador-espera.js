const express = require('express');
const app = express();
const { default: axios } = require('axios');

const service = '/EstimadorEspera';
let PORT = 8040;

app.listen(PORT, () => {
  console.log("Servidor rodando na porta " + PORT);
});

app.get(service + "/calcula/:idAtracao", async (req, res) => {
  try{
    const {data: fila} = await axios.get(`http://localhost:8060/ControleFilas/get/${req.params.idAtracao}`);
    const {data: atracao} = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
    let tempo_espera = (fila.tamanho_atual_fila % atracao.capacidade) * atracao.tempo_permanencia;
    return res.status(200).send(tempo_espera);
  } catch(err) {
    return res.status(500).send('ERRO')
  }
});


let tempos_espera = {};
async function atualizarTempos() {
    try {
        const {data: filas} = await axios.get("http://localhost:8060/ControleFilas/get-all");
        for (f of filas){
            let {data: tempo} = await axios.get(`http://localhost:8040/EstimadorEspera/calcula/${f.idAtracao}`);
            tempos_espera[f.idAtracao] = tempo;
        }
        console.log(tempos_espera);
    } catch (err){
        console.error("Erro ao atualizar tempos estimados de espera: ", err.message);
    }
}

atualizarTempos();
setInterval(atualizarTempos, 30 * 1000);


app.get(service + "/get-all/", (req, res) => {
    res.send(tempos_espera);
});

// app.get(service + "/get/:idAtracao", (req, res) => {
//     tempo_atracao = tempos_espera[req.params.idAtracao];
//     res.json({"tempo-espera": tempo_atracao});
// });

