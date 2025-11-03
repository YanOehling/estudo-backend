const express = require('express');
const app = express();
const sqlite3 = require('sqlite3');

const bodyParser = require('body-parser');
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extended: true}))

const service = '/CadastroUsuarios';
let PORT = 8050;

app.listen(PORT, () => {
    console.log(`Servidor executando na porta ${PORT}`)
});


var db = new sqlite3.Database('./db/usuarios.db', (err) => {
    if (err){
        console.log("ERRO: não foi possível conectar ao SQLite.");
        throw err;
    }
    console.log("Conectado ao SQLite3.");
});

db.run(`CREATE TABLE IF NOT EXISTS usuarios
        (email TEXT PRIMARY KEY NOT NULL UNIQUE,
        nome TEXT NOT NULL,
        cpf INTEGER UNIQUE)`,
    [], (err) => {
        if (err){
            console.log("ERRO: não foi possível criar tabela.");
        } else {
            console.log("Tabela criada com sucesso!");
        }
});

app.post(service + '/create-usuario', (req, res, next) => {
    db.run(`INSERT INTO usuarios(nome, email, cpf) VALUES(?,?,?)`, 
        [req.body.nome, req.body.email, req.body.cpf], (err) => {
        if (err) {
            console.log("Error: " + err);
            res.status(500).send('Erro ao cadastrar usuário.');
        } else {
            console.log('Usuário cadastrado com sucesso!');
            res.status(200).send('Usuário cadastrado com sucesso!');
        }
    });
});

app.get(service + '/get-all', (req, res, next) => {
    db.all(`SELECT * FROM usuarios`, [], (err, result) => {
        if (err) {
            console.log("Erro: " + err);
            res.status(500).send('Erro ao obter dados.');
        } else {
            res.status(200).json(result);
        }
    });
});

app.get(service + '/get/:email', (req, res, next) => {
    db.get( `SELECT * FROM usuarios WHERE email = ?`,
            req.params.email, (err, result) => {
        if (err) {
            console.log("Erro: "+err);
            res.status(500).send('Erro ao obter dados.');
        } else if (result == null) {
            console.log("Usuário não encontrado.");
            res.status(400).send('Usuário não encontrado.');
        } else {
            res.status(200).json(result);
        }
    });
});

app.patch(service + '/edit/:email', (req, res, next) => {
    db.run(`UPDATE usuarios SET nome = COALESCE(?,nome), email = COALESCE(?,email) WHERE email = ?`,
            [req.body.nome, req.body.email, req.params.email], (err) => {
            if (err){
                res.status(500).send('Erro ao alterar dados.');
            } else if (this.changes == 0) {
                console.log("Usuário não encontrado.");
                res.status(400).send('Usuário não encontrado.');
            } else {
                res.status(200).send('Usuário alterado com sucesso!');
            }
    });
});

app.delete(service + '/delete/:email', (req, res, next) => {
    db.run(`DELETE FROM usuarios WHERE email = ?`, req.params.email, (err) => {
        if (err){
            res.status(500).send('Erro ao remover Usuário.');
        } else if (this.changes == 0) {
            console.log("Usuário não encontrado.");
            res.status(400).send('Usuário não encontrado.');
        } else {
            res.status(200).send('Usuário removido com sucesso!');
        }
    });
});

