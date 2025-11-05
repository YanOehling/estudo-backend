const express = require('express');
const app = express();
const sqlite3 = require('sqlite3');
const bodyParser = require('body-parser');
const axios = require('axios');

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extended: true}));

const service = '/ControleFilas';
const PORT = 8060;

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

app.listen(PORT, () => console.log("Servidor rodando na porta " + PORT));

app.patch(service + '/entra-na-fila/:idAtracao', async (req, res) => { //body: email
    try {
        
        const {data: atracao} = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
        await axios.post(`http://localhost:8060/ControleFilas/create-fila/${req.params.idAtracao}`);

        const {data: ingresso_usuario} = await axios.get(`http://localhost:8070/ControleIngressos/get/${req.body.email}`);
        const dataAtual = new Date();
        const dataFinal = new Date(ingresso_usuario[0].data_final);

        const {data: fila} = await axios.get(`http://localhost:8060/ControleFilas/get/${req.params.idAtracao}`);
        const nova_quantidade = fila[0].tamanho_atual_fila + 1;

        if ((tipo_ingresso == 1 && ingresso_usuario[0].usos >= 1) || ((tipo_ingresso == 2 || tipo_ingresso == 3) && dataAtual <= dataFinal)) {    
            await axios.patch(`http://localhost:8060/ControleFilas/update-tamanho-fila/${req.params.idAtracao}`,
                {"nova_quantidade": nova_quantidade}
            );
            await axios.patch(`http://localhost:8070/ControleIngressos/usa-ingresso/${req.body.email}`);
            return res.status(200).send("Entrou na fila com sucesso.");
        } else {
            return res.status(400).send("Ingresso inválido (sem fichas para uso ou data inválida).");
        }
        // return res.status(200).send(`${tipo_ingresso == 1 && ingresso_usuario[0].usos >= 1}`);
    } catch {
        return res.status(500).send("Problema ao acessar os microsserviços.");
    }
});

app.patch(service + '/anda-fila/:idAtracao', async (req, res) => {
    try {
        const {data: atracao} = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
        const {data: fila} = await axios.get(`http://localhost:8060/ControleFilas/get/${req.params.idAtracao}`);
        const quant_maxima = atracao[0].quantidade_maxima;
        const tamanho_atual = fila[0].tamanho_atual_fila;

        let nova_quantidade;
        if (tamanho_atual <= quant_maxima) {
            nova_quantidade = 0;
        } else {
            nova_quantidade = tamanho_atual - quant_maxima;
        }

        await axios.patch(`http://localhost:8060/ControleFilas/update-tamanho-fila/${req.params.idAtracao}`,
            {"nova_quantidade": nova_quantidade}
        );

        return res.status(200).send("Fila avançou com sucesso.");
    } catch {
        return res.status(500).send("Problema no acesso aos microsserviços.");
    }
});

app.patch(service + '/update-tamanho-fila/:idAtracao', async (req, res) =>{
    const {data: atracao} = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
    if(req.body.nova_quantidade <= atracao[0].capacidade && req.body.nova_quantidade >= 0){
        db.run(`UPDATE filas SET tamanho_atual_fila = ? WHERE idAtracao = ?`,
            [req.body.nova_quantidade, req.params.idAtracao], (err, response) =>{
                if(err){
                    console.log("ERROR: " + err);
                    return res.status(500).send("ERROR: não foi possível alterar a quantidade de pessoas na fila!");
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

app.post(service + '/create-fila/:idAtracao', (req, res, next) => {
    db.run(`INSERT OR IGNORE INTO filas (idAtracao, tamanho_atual_fila)
            VALUES (?, ?)`,
        [req.params.idAtracao, 0], (err) => {
        if (err) {
            console.log("Error: " + err);
            res.status(500).send('Erro ao criar Fila.');
        } else {
            console.log('Fila conectada / cadastrada com sucesso!');
            res.status(200).send('Fila conectada / cadastrada com sucesso!');
        }
    });
});

app.get(service + '/get-all', (req, res, next) => {
    db.all(`SELECT * FROM filas`, [], (err, result) => {
        if (err) {
            console.log("Erro: " + err);
            res.status(500).send('Erro ao obter dados.');
        } else {
            res.status(200).json(result);
        }
    });
});

app.get(service + '/get/:idAtracao', (req, res, next) => {
    db.get(`SELECT * FROM filas WHERE idAtracao = ?`,
            req.params.idAtracao, (err, result) => {
        if (err) {
            console.log("Erro: "+err);
            res.status(500).send('Erro ao obter dados.');
        } else if (result == null) {
            console.log("Fila não encontrada.");
            res.status(400).send('Fila não encontrada.');
        } else {
            res.status(200).json(result);
        }
    });
});
