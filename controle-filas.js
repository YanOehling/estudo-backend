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

app.patch(service + '/entra-na-fila/:idAtracao', async (req, res) => { //body: email
    try {
        const atracao = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
        await axios.patch(`http://localhost:8060/ControleFilas/create-fila/${req.params.idAtracao}`);
        if (atracao.funcionando){
            const ingresso_usuario = await axios.get(`http://localhost:8070/ControleIngressos/get/${req.params.email}`);
            const dataAtual = new Date();
            const dataFinal = new Date(ingresso_usuario.data_final);

            if ((ingresso_usuario.ingresso == 1 && ingresso_usuario.usos >= 1) || dataAtual <= dataFinal) {
                const nova_quantidade = atracao.tamanho_atual_fila + 1;
                await axios.patch(`http://localhost:8080/CadastroAtracoes/update-tamanho-fila/${req.params.idAtracao}`,
                    {"nova_quantidade": nova_quantidade}
                );
                await axios.patch(`http://localhost:8070/ControleIngressos/usa-ingresso/${req.params.email}`);
            } else {
                return res.status(400).send("Ingresso inválido (sem fichas para uso ou data inválida).");
            }
        } else {
            return res.status(400).send("Atração não está em funcionamento.");
        }
    } catch {
        return res.status(500).send("Problema no acesso aos microsserviços.");
    }
});

app.patch(service + '/anda-fila/:idAtracao', async (req, res) => {
    try {
        const atracao = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
        const fila = await axios.get(`http://localhost:8060/ControleFilas/get/${req.params.idAtracao}`);
        const nova_quantidade = atracao.quantidade_maxima - fila.tamanho_atual_fila;
        await axios.patch(`http://localhost:8060/ControleFilas/update-tamanho-fila/${req.params.idAtracao}`,
            {"nova_quantidade": nova_quantidade}
        );
    } catch {
        return res.status(500).send("Problema no acesso aos microsserviços.");
    }
});

app.patch(service + '/update-tamanho-fila/:idAtracao', async (req, res) =>{
    const atracao = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
    if(req.body.nova_quantidade <= atracao.capacidade && req.body.nova_quantidade >= 0){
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
    db.run(`INSERT INTO fila(idAtracao, tamanho_atual_fila) VALUES(?, ?)
            WHERE NOT EXISTS (SELECT idAtracao FROM filas WHERE idAtracao = ?)`,
        [req.params.idAtracao, 0, req.params.idAtracao], (err) => {
        if (err) {
            console.log("Error: " + err);
            res.status(500).send('Erro ao criar Fila.');
        } else {
            console.log('Fila cadastrada com sucesso!');
            res.status(200).send('Fila cadastrada com sucesso!');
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