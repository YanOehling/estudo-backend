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

db.run(`CREATE TABLE IF NOT EXISTS filas
        ( idAtracao INTEGER PRIMARY KEY NOT NULL UNIQUE,
        tamanho_atual_fila INTEGER CHECK (tamanho_atual_fila >= 0) )`,
    [], (err) => {
        if (err){
            console.log("ERRO: não foi possível criar tabela de filas.");
        } else {
            console.log("Tabela de filas criada com sucesso!");
        }
});

app.patch(service + '/entra-na-fila/:idAtracao', async (req, res) => { //idAtracao, email
    try {
        const atracao = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
        const ingresso_usuario = await axios.get(`http://localhost:8070/ControleIngressos/get/${req.params.email}`);
        const dataAtual = new Date();
        const dataFinal = new Date(ingresso_usuario.data_final);

        if ((ingresso_usuario.ingresso == 1 && ingresso_usuario.usos >= 1) || dataAtual <= dataFinal) {
            const nova_quantidade = atracao.tamanho_atual_fila + 1;
            await axios.patch(`http://localhost:8080/CadastroAtracoes/update-tamanho-fila/${req.params.idAtracao}`,
                {"nova_quantidade": nova_quantidade}
            );
            await axios.patch(`http://localhost:8070/ControleIngressos/usa-ingresso/${req.params.email}`);
            
            if (nova_quantidade == atracao.quantidade_maxima){
                await axios.patch(`http://localhost:8060/ControleFilas/anda-fila/${req.params.idAtracao}`);
            }
        } else {
            return //erro acabaram os usos ou fora da data
        }
    } catch (err){
        // erro não foi possivel acessar serviços internos
    }
});

app.patch(service + '/update-tamanho-fila/:id', (req, res) =>{
    if(req.body.nova_quantidade <= req.body.capacidade && req.body.nova_quantidade >= 0){
        db.run(`UPDATE filas SET tamanho_atual_fila = ? WHERE idAtracao = ?`,
            [req.body.nova_quantidade, req.params.id], (err, response) =>{
                if(err){
                    console.log("ERROR: " + err);
                    return res.status(500).send("ERROR: não foi possível alterar a quantidade de pessoas na atração!");
                }else if(response == null){
                    return res.status(400).send("Não existe atração com esse id!");
                }
                return res.status(200).send("Quantidade de Pessoas alterada com sucesso!");
            }
        );
    } else {
        return res.status(400).send("Quantidade de pessoas não bate com limites.");
    }
});

app.patch(service + '/anda-fila/:idAtracao', async (req, res) =>{
    try {
        const atracao = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
        const nova_quantidade = atracao.quantidade_maxima - atracao.tamanho_atual_fila;
        await axios.patch(`http://localhost:8080/CadastroAtracoes/update-tamanho-fila/${req.params.idAtracao}`,
            {"nova_quantidade": nova_quantidade}
        );
    } catch {
        // erro não foi possivel acessar serviços internos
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