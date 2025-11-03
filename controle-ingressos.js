const express = require('express');
const app = express();
const sqlite3 = require('sqlite3');
const bodyParser = require('body-parser');
const { default: axios } = require('axios');

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extends:true}));

const service = 'ControleIngressos';

const db = new sqlite3.Database('./db/ingressos.db', (err) => {
    if(err){
        console.log("ERROR: Não foi possível acessar o sqlite3");
        throw err;
    }else{
        console.log("Conexão com sqlite realizada com Sucesso!");
    }
})

const PORT = 8070;
app.listen(PORT, ()=>{
    console.log("Servidor rodando na porta " + PORT);
});

db.run(`CREATE TABLE IF NOT EXISTS controle_ingressos(email TEXT PRIMARY KEY NOT NULL UNIQUE, ingresso INTEGER NOT NULL, usos INTEGER, data_inicial DATE, data_final DATE)`, [], (err) =>{
    if(err){
        console.log("ERROR: Não foi possível criar a tabela controle de ingressos!");
        throw err;
    }else{
        console.log("Tabela criada com sucesso!");
    }
})

//ingresso = 1 -> ingresso para um número predeterminado de acessos às atrações, que será decrementado toda vez que o usuário escanear o ingresso em uma catraca;
//ingresso = 2 -> ingresso com acessos ilimitados às atrações, válido por 1 dia;
//ingresso = 3 -> passaporte anual, com direito a acessos ilimitados durante 365 dias corridos.

app.post(service + '/compra-ingresso', async (req, res) =>{
    const emailVerify = await axios(`http://localhost:8050/CadastroUsuarios/get/${req.body.email}`)
    if(req.body.ingresso == 1){
        db.run(`INSERT INTO controle_ingressos (email, ingresso, usos, data_inicial, data_final) VALUES (?, 1, ?, NULL, NULL)`, 
            [req.body.email, req.body.usos], (err) =>{
                if(err){
                    console.log("ERROR: " + err);
                    return res.status(500).send("ERROR: não foi possível cadastrar compra!");
                }
                return res.status(200).send("Compra do ingresso cadastrada com sucesso!");

            }
        )
    }else if(req.body.ingresso == 2){
        db.run(`INSERT INTO controle_ingressos (email, ingresso, usos, data_inicial, data_final) VALUES(?, 2, null, ?, ?)`,
            [req.body.email, req.body.data_inicial, acrescentarDia(req.body.data_inicial, 1)], (err) =>{
                if(err){
                    console.log("ERROR: " + err);
                    return res.status(500).send("ERROR: não foi possível cadastrar compra!");
                }
                return res.status(200).send("Compra do ingresso cadastrada com sucesso!");
            }
        )
    }else if(req.body.ingresso == 3) {
        db.run(`INSERT INTO controle_ingressos (email, ingresso, usos, data_inicial, data_final) VALUES(?, 3, null, ?, ?)`,
            [req.body.email, req.body.data_inicial, acrescentarDia(req.body.data_inicial, 365)], (err) =>{
                if (err){
                    console.log("ERROR: " + err);
                    return res.status(500).send("ERROR: não foi possível cadastrar compra!");
                }
                return res.status(200).send("Compra do ingresso cadastrada com sucesso!");
            }
        )
    }else{
        return res.status(400).send("ERROR: Valor do ingresso deve ser entre 1 e 3");
    }
})

app.patch(service + '/usa-ingresso/:email', async (req, res) =>{
    const emailVerify = await axios.get(`http://localhost:8050/CadastroUsuarios/get/${req.params.email}`)
    if(req.body.usos <= 0){
        return res.status(404).send("ERROR: usos tem que ser um número inteiro");
    }
    db.get(`SELECT usos FROM controle_ingressos WHERE email = ?`,
        [req.params.email], async (err, row) =>{
            if(err){
                console.log("ERROR: " + err);
                return res.status(500).send("ERROR: não foi possível buscar usos na tabela!");
            }else if(req.body.usosUsados > row.usos){
                return res.status(404).send("ERROR: cartão tem menos usos do que o requisitado!");
            }else if(req.body.usosUsados == row.usos){
                await axios.delete(`http://localhost:8070/ControleIngressos/delete-ingresso/${req.params.email}`)
            }
        }
    )
    db.run(`UPDATE controle_ingressos SET usos = usos- ? WHERE email = ?`,
        [req.body.usosUsados, req.params.email], (err, result) =>{
            if(err){
                console.log("ERROR: " + err);
                res.status(500).send("ERROR: não foi possível atualizar a tabela ingresso!");
            }else if(this.changes == 0){
                res.status(404).send("ERROR: O cliente não comprou um ingresso!");
            }else{
                res.status(200).send("Ingresso usado com sucesso!")
            }
        }
    )
})

app.delete(service + '/delete-ingresso/:email', async (req, res)=>{
    const emailVerify = await axios(`http://localhost:8050/CadastroUsuarios/get/${req.params.email}`)
    db.run(`DELETE FROM controle_ingressos WHERE email = ?`,
        [req.params.email], (err) =>{
            if(err){
                console.log("ERROR: " + err);
                return res.status(500).send("ERROR: Não foi possível deletar ingresso!");
            }else{
                return res.status(200).send("Ingresso deletado com sucesso!");
            }
        }
    )
})
//utils
function acrescentarDia(data, dias){
    const dataFinal = new Date(data);
    dataFinal.setDate(dataFinal.getDate() + dias);
    return dataFinal.toISOString().split('T')[0];
}