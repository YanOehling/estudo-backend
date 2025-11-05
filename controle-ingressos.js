const express = require('express');
const app = express();
const sqlite3 = require('sqlite3');
const bodyParser = require('body-parser');
const { default: axios } = require('axios');

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extends:true}));

const service = '/ControleIngressos';
const PORT = 8070;

const db = new sqlite3.Database('./db/ingressos.db', (err) => {
    if(err){
        console.log("ERROR: Não foi possível acessar o sqlite3");
        throw err;
    }else{
        console.log("Conexão com sqlite realizada com Sucesso!");
    }
});

db.run(`CREATE TABLE IF NOT EXISTS controle_ingressos
    (email TEXT PRIMARY KEY NOT NULL UNIQUE,
    ingresso INTEGER NOT NULL,
    usos INTEGER CHECK(usos >= 0),
    data_inicial DATE,
    data_final DATE)`,
    [], (err) =>{
        if(err) {
            console.log("ERROR: Não foi possível criar a tabela controle de ingressos!");
            throw err;
        } else {
            console.log("Tabela criada com sucesso!");
        }
    }
);

app.listen(PORT, ()=>{
    console.log("Servidor rodando na porta " + PORT);
});

//ingresso = 1 -> ingresso para um número predeterminado de acessos às atrações, que será decrementado toda vez que o usuário escanear o ingresso em uma catraca;
//ingresso = 2 -> ingresso com acessos ilimitados às atrações, válido por 1 dia;
//ingresso = 3 -> passaporte anual, com direito a acessos ilimitados durante 365 dias corridos.

app.post(service + '/compra-ingresso', async (req, res) =>{
    const emailVerify = await axios(`http://localhost:8050/CadastroUsuarios/get/${req.body.email}`);
    const tipo_ingresso = req.body.ingresso;
    let usos = null;
    let data_inicial = null;
    let data_final = null;

    if (tipo_ingresso == 1){
        usos = req.body.usos;
    } else if (tipo_ingresso == 2) {
        data_inicial = new Date().toISOString().split('T')[0];
        data_final = acrescentarDia(data_inicial, 1);
    } else if (tipo_ingresso == 3) {
        data_inicial = new Date().toISOString().split('T')[0];
        data_final = acrescentarDia(data_inicial, 365);
    } else {
        return res.status(400).send("ERROR: Tipo do ingresso deve ser entre 1 e 3.");
    }
    db.run(`INSERT INTO controle_ingressos (email, ingresso, usos, data_inicial, data_final) VALUES (?, ?, ?, ?, ?)`,
        [req.body.email, tipo_ingresso, usos, data_inicial, data_final],
        (err) => {
            if(err){
                console.log("ERROR: " + err);
                return res.status(500).send("ERROR: não foi possível cadastrar compra!");
            }
            return res.status(200).send("Compra do ingresso cadastrada com sucesso!");
        }
    );
});

app.patch(service + '/usa-ingresso/:email', async (req, res) =>{
    try{
        const {data: ingresso} = await axios.get(`http://localhost:8070/ControleIngressos/get/${req.params.email}`);
        if (ingresso[0].usos <= 0) {
            await axios.delete(`http://localhost:8070/ControleIngressos/delete-ingresso/${req.params.email}`);
            return res.status(400).send("ERROR: sem usos disponíveis; ingresso deletado");
        } else {
            console.log("diminuindo uso")
            db.run(`UPDATE controle_ingressos SET usos = usos-1 WHERE email = ?`,
                [req.params.email], async (error, result) => {
                    if(error){
                        console.log("ERROR: " + error);
                        return res.status(500).send("ERROR: não foi possível atualizar a tabela ingresso!");
                    } else if (this.changes == 0){
                        return res.status(400).send("ERROR: O cliente não comprou um ingresso!");
                    } else {
                        return res.status(200).send("Ingresso usado com sucesso!");
                    }
                }
            );
            if (ingresso[0].usos == 1) {
                await axios.delete(`http://localhost:8070/ControleIngressos/delete-ingresso/${req.params.email}`);
                return res.status(200).send("Ingresso zerado - deletado com sucesso!");
            }
        }
        
    } catch (err){
        console.log("ERROR: " + err);
        return res.status(500).send("ERROR: não foi possível acessar microsserviços internos");
    }
});

app.delete(service + '/delete-ingresso/:email', async (req, res)=>{
    db.run(`DELETE FROM controle_ingressos WHERE email = ?`,
        [req.params.email], (err) => {
            if(err){
                console.log("ERROR: " + err);
                return res.status(500).send("ERROR: Não foi possível deletar ingresso!");
            }else{
                return res.status(200).send("Ingresso deletado com sucesso!");
            }
        }
    );
});

app.get(service + '/get-all', (req, res, next) => {
    db.all(`SELECT * FROM controle_ingressos`, [], (err, result) => {
        if (err) {
            console.log("Erro: " + err);
            res.status(500).send('Erro ao obter dados.');
        } else {
            res.status(200).json(result);
        }
    });
});

app.get(service + '/get/:email', (req, res, next) => {
    db.all(`SELECT * FROM controle_ingressos WHERE email = ?`, 
        [req.params.email], (err, result) => {
            if (err) {
                console.log("Erro: " + err);
                res.status(500).send('Erro ao obter dados.');
            } else {
                res.status(200).json(result);
            }
        }
    );
});


//utils
function acrescentarDia(data, dias){
    const dataFinal = new Date(data);
    dataFinal.setDate(dataFinal.getDate() + dias);
    return dataFinal.toISOString().split('T')[0];
};
