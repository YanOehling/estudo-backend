const express = require('express');
const app = express();
const sqlite3 = require('sqlite3');
const bodyParser = require('body-parser');

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extended: true}));

const service = '/CadastroUsuarios';
let PORT = 8050;

var db = new sqlite3.Database('./db/usuarios.db', (err) => {
    if (err){
        console.log("ERRO: não foi possível conectar ao SQLite.");
    } else { 
        console.log("Conectado ao SQLite3.");
    }
});

db.run(`CREATE TABLE IF NOT EXISTS usuarios
        (email TEXT PRIMARY KEY NOT NULL UNIQUE,
        nome TEXT NOT NULL,
        cpf INTEGER UNIQUE)`,
    [], (err) => {
        if (err){
            console.log("ERRO: não foi possível criar tabela.");
        } else {
            console.log("Tabela conectada com sucesso!");
        }
    }
);

app.listen(PORT, () => {
    console.log(`Servidor executando na porta ${PORT}`)
});

app.post(service + '/create-usuario', (req, res, next) => {
    db.run(`INSERT INTO usuarios(email, nome, cpf) VALUES(?,?,?)`, 
        [req.body.email, req.body.nome, req.body.cpf], (err) => {
        if (err) {
            console.log("Error: " + err);
            return res.status(500).send('Erro ao cadastrar usuário.');
        } else {
            console.log('Usuário cadastrado com sucesso!');
            return res.status(200).send('Usuário cadastrado com sucesso!');
        }
    });
});

app.get(service + '/get-all', (req, res, next) => {
    db.all(`SELECT * FROM usuarios`, [], (err, result) => {
        if (err) {
            console.log("Erro: " + err);
            return res.status(500).send('Erro ao obter dados.');
        } else {
            return res.status(200).json(result);
        }
    });
});

app.get(service + '/get/:email', (req, res, next) => {
    db.get( `SELECT * FROM usuarios WHERE email = ?`,
            req.params.email, (err, result) => {
        if (err) {
            console.log("Erro: "+ err);
            return res.status(500).send('Erro ao obter dados.');
        } else if (result == null) {
            console.log("Usuário não encontrado.");
            return res.status(400).send('Usuário não encontrado.');
        } else {
            return res.status(200).json(result);
        }
    });
});
