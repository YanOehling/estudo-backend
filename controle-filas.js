const express = require('express');
const app = express();
const sqlite3 = require('sqlite3');
const bodyParser = require('body-parser');
const axios = require('axios');

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extended: true}));

const service = '/ControleFilas';
const PORT = 8060;

app.listen(PORT, () => console.log("Servidor rodando na porta " + PORT));

var db = new sqlite3.Database('./db/filas.db', (err) => {
    if (err){
        console.log("ERROR: não foi possível conectar ao sqlite3");
        throw err;
    }else{
        console.log("Sqlite3 conectado com sucesso!");
    }
});

app.get(service + '/:idAtracao', async (req, res) =>{
    let atracaodata;
    try{
        const atracao = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
        atracaodata = atracao.data;
    }catch(err){
        if(err.response.status == 500){
            console.log("ERROR: não foi possível buscar atração no banco de dados!");
            return res.status(500).send("ERROR: não foi possível buscar atração no banco de dados!");
        }else if(err.response.status == 400){
            console.log("ERROR: não existe atração com esse id");
            return res.status(400).send("ERROR: não existe atração com esse id");
        }
    }
    return res.status(200).json(atracao);
});

app.get(service + '/:idAtracao', async (req, res) =>{
    let atracaodata;
    try{
        const atracao = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
        atracaodata = atracao.data;
    }catch(err){
        if(err.response.status == 500){
            console.log("ERROR: não foi possível buscar atração no banco de dados!");
            return res.status(500).send("ERROR: não foi possível buscar atração no banco de dados!");
        }else if(err.response.status == 400){
            console.log("ERROR: não existe atração com esse id");
            return res.status(400).send("ERROR: não existe atração com esse id");
        }
    }
    return res.status(200).json(atracao);
});