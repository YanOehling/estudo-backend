const express = require('express');
const app = express();
const sqlite3 = require('sqlite3');

const bodyParser = require('body-parser');
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extended: true}))

const service = '/CadastroAtracoes'
let PORT = 8080;

app.listen(PORT, () => {
    console.log(`Servidor executando na porta ${PORT}`)
});

var db = new sqlite3.Database('./db/atracoes.db', (err) => {
    if (err){
        console.log("ERRO: não foi possível conectar ao SQLite.");
        throw err;
    }
    console.log("Conectado ao SQLite3.");
});

db.run(`CREATE TABLE IF NOT EXISTS atracoes
        (id INTEGER PRIMARY KEY NOT NULL UNIQUE,
        nome TEXT NOT NULL, descricao TEXT,
        capacidade_maxima INTEGER CHECK (capacidade_maxima > 0),
        quantidade_pessoas INTEGER CHECK (quantidade_pessoas >= 0),
        funcionando BOOLEAN)`,
    [], (err) => {
        if (err){
            console.log("ERRO: não foi possível criar tabela de atracoes.");
        }
});

app.post(service + '/create-atracao', (req, res, next) => {
    db.run(`INSERT INTO atracoes(id, nome, descricao, capacidade_maxima, quantidade_pessoas) VALUES(?, ?, ?, ?, ?, ?)`,
        [req.body.id, req.body.nome, req.body.descricao, req.body.capacidade_maxima, 0, true], (err) => {
        if (err) {
            console.log("Error: " + err);
            res.status(500).send('Erro ao cadastrar Atração.');
        } else {
            console.log('Atração cadastrada com sucesso!');
            res.status(200).send('Atração cadastrada com sucesso!');
        }
    });
});

app.get(service + '/get-all', (req, res, next) => {
    db.all(`SELECT * FROM atracoes`, [], (err, result) => {
        if (err) {
            console.log("Erro: " + err);
            res.status(500).send('Erro ao obter dados.');
        } else {
            res.status(200).json(result);
        }
    });
});

app.get(service + '/get/:id', (req, res, next) => {
    db.get( `SELECT * FROM atracoes WHERE id = ?`,
            req.params.id, (err, result) => {
        if (err) {
            console.log("Erro: "+err);
            res.status(500).send('Erro ao obter dados.');
        } else if (result == null) {
            console.log("Atração não encontrada.");
            res.status(404).send('Atração não encontrada.');
        } else {
            res.status(200).json(result);
        }
    });
});

app.patch(service + '/edit/:id', (req, res, next) => {
    db.run(`UPDATE atracoes SET
        nome = COALESCE(?, nome),
        descricao = COALESCE(?, descricao),
        capacidade_maxima = COALESCE(?, capacidade_maxima),
        quantidade_pessoas = COALESCE(?, quantidade_pessoas) WHERE id = ?,
        funcionando = COALESCE(?, funcionando)`,
            [req.params.id, req.body.nome, req.body.descricao, req.body.capacidade_maxima,
                req.body.quantidade_pessoas, req.body.funcionando], (err) => {
            if (err){
                res.status(500).send('Erro ao alterar dados.');
            } else if (this.changes == 0) {
                console.log("Atração não encontrada.");
                res.status(404).send('Atração não encontrada.');
            } else {
                res.status(200).send('Atração alterado com sucesso!');
            }
    });
});

app.delete(service + '/delete/:id', (req, res, next) => {
    db.run(`DELETE FROM atracoes WHERE id = ?`, req.params.id, (err) => {
        if (err){
            res.status(500).send('Erro ao remover Atração.');
        } else if (this.changes == 0) {
            console.log("Atração não encontrada.");
            res.status(404).send('Atração não encontrada.');
        } else {
            res.status(200).send('Atração removido com sucesso!');
        }
    });
});

app.patch(service + '/update-quantidade-pessoas/:id', (req, res) =>{
    if(!(req.body.quantidade_pessoas + req.body.acrescentado > req.body.capacidade_maxima && req.body.quantidade_pessoas + req.body.acrescentado < 0))
        db.run(`UPDATE SET quantidade_pessoas = COALESCE(quantidade_pessoas, ?) WHERE id = ?`, [req.body.quantidade_pessoas, req.params.id], (err, response) =>{
    if(err){
        console.log("ERROR: " + err);
        return res.status(500).send("ERROR: não foi possível acrescentar a quantidade de pessoas na atração!");
    }else if(response == null){
        return res.status(404).send("Não existe atração com esse id!");
    }
    return res.status(200).send("Quantidade de Pessoas alterada com sucesso!");
});
    });

app.get(service + '/get-descricao/:id', (req, res) => {
    db.get(`SELECT descricao FROM atracoes WHERE id = ?`, 
        [req.params.id], (err, response) =>{
            if(err){
                console.log("ERROR: " + err);
                return res.status(500).send("ERROR: não foi possíve buscar Descrição na tabela!");
            }else if(response == null){
                return res.status(404).send("ERROR: não existe atração com esse id!");
            }else {
                return res.status(200).json(response);
            }
        })
})