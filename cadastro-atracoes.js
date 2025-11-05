const express = require('express');
const app = express();
const sqlite3 = require('sqlite3');
const { default: axios } = require('axios');
const bodyParser = require('body-parser');

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extended: true}))

const service = '/CadastroAtracoes'
let PORT = 8080;

var db = new sqlite3.Database('./db/atracoes.db', (err) => {
    if (err){
        console.log("ERRO: não foi possível conectar ao SQLite.");
        throw err;
    }
    console.log("Conectado ao SQLite3.");
});

db.run(`CREATE TABLE IF NOT EXISTS atracoes
        (id INTEGER PRIMARY KEY NOT NULL UNIQUE,
        nome TEXT NOT NULL,
        descricao TEXT,
        capacidade INTEGER CHECK (capacidade > 0),
        tempo_permanencia INTEGER CHECK (tempo_permanencia > 0),
        funcionando BOOLEAN)`,
    [], (err) => {
        if (err){
            console.log("ERRO: não foi possível criar tabela de atracoes.");
        } else {
            console.log("Tabela conectada com sucesso!");
        }
});

app.listen(PORT, () => {
    console.log(`Servidor executando na porta ${PORT}`)
});


app.post(service + '/create-atracao', (req, res, next) => {
    db.run(`INSERT INTO atracoes(id, nome, descricao, capacidade, tempo_permanencia, funcionando) VALUES(?, ?, ?, ?, ?, ?)`,
        [req.body.id, req.body.nome, req.body.descricao, req.body.capacidade, req.body.tempo_permanencia, true], (err) => {
        if (err) {
            console.log("Error: " + err);
            return res.status(500).send('Erro ao cadastrar Atração.');
        } else {
            console.log('Atração cadastrada com sucesso!');
            return res.status(200).send('Atração cadastrada com sucesso!');
        }
    });
});

app.get(service + '/get-all', (req, res, next) => {
    db.all(`SELECT * FROM atracoes`, [], (err, result) => {
        if (err) {
            console.log("Erro: " + err);
            return res.status(500).send('Erro ao obter dados.');
        } else {
            return res.status(200).json(result);
        }
    });
});

app.get(service + '/get/:id', (req, res, next) => {
    db.get(`SELECT * FROM atracoes WHERE id = ?`,
            req.params.id, (err, result) => {
        if (err) {
            console.log("Erro: "+err);
            return res.status(500).send('Erro ao obter dados.');
        } else if (result == null) {
            console.log("Atração não encontrada.");
            return res.status(400).send('Atração não encontrada.');
        } else {
            return res.status(200).json(result);
        }
    });
});

app.patch(service + '/edit/:id', (req, res, next) => {
    db.run(`UPDATE atracoes SET
        nome = COALESCE(?, nome),
        descricao = COALESCE(?, descricao),
        capacidade = COALESCE(?, capacidade),
        tempo_permanencia = COALESCE(?, tempo_permanencia),
        funcionando = COALESCE(?, funcionando)`,
            [req.params.id, req.body.nome, req.body.descricao, req.body.capacidade, req.body.funcionando, req.body.tempo_permanencia], (err) => {
            if (err){
                return res.status(500).send('Erro ao alterar dados.');
            } else if (this.changes == 0) {
                console.log("Atração não encontrada.");
                return res.status(400).send('Atração não encontrada.');
            } else {
                return res.status(200).send('Atração alterado com sucesso!');
            }
    });
});

app.patch(service + '/altera-funcionamento/:id', async (req, res) =>{
    const {data: atracao} = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.id}`);
    if (atracao[0]) {
        db.run(`UPDATE atracoes SET funcionando = ? WHERE id = ?`,
            [!atracao[0].funcionando, req.params.id], (err, response) =>{
                if(err){
                    console.log("ERROR: " + err);
                    return res.status(500).send("ERROR: não foi possível alterar o estado de funcionamento!");
                } else {
                    return res.status(200).send("Estado de funcionamento alterado com sucesso!");
                }
                
            }
        );
    } else {
        return res.status(400).send("ERROR: não existe atração com esse id");
    }
});

app.get(service + '/get-capacidade/:id', (req, res) => {
    db.get(`SELECT capacidade FROM atracoes WHERE id = ?`,
        [req.params.id], (err, response) =>{
            if(err){
                console.log("ERROR: " + err);
                return res.status(500).send("ERROR: não foi possíve buscar Descrição na tabela!");
            }else if(response == null){
                return res.status(400).send("ERROR: não existe atração com esse id!");
            }else {
                return res.status(200).json(response);
            }
        }
    );
});