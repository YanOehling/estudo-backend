const express = require('express');
const app = express();
const sqlite3 = require('sqlite3');
const bodyParser = require('body-parser');
const axios = require('axios');

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extended: true}));

const service = '/EstimadorEspera';
const PORT = 8040;

app.listen(PORT, () => console.log("Servidor rodando na porta " + PORT));

app.get(service + '/:idAtracao', async (req, res) =>{
    let tamanho_fila, capacidade_maxima;
    try {
        const atracao = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
        tamanho_fila = atracao.quantidade_pessoas;
        quant_maxima = atracao.capacidade_maxima;
    } catch(err) {
        if(err.response.status == 500){
            console.log("ERROR: não foi possível buscar atração no banco de dados!");
            return res.status(500).send("ERROR: não foi possível buscar atração no banco de dados!");
        } else if(err.response.status == 400) {
            console.log("ERROR: não existe atração com esse id");
            return res.status(400).send("ERROR: não existe atração com esse id");
        }
    }
    return res.status(200).json(atracao);
})