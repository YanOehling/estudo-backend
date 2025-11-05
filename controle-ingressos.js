const express = require('express');
const app = express();
const sqlite3 = require('sqlite3');
const bodyParser = require('body-parser');
const { default: axios } = require('axios');

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extends:true}));

const service = '/ControleIngressos';
const PORT = 8070;

app.listen(PORT, ()=>{
    console.log("Servidor rodando na porta " + PORT);
});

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
    usos INTEGER,
    data_inicial TEXT,
    data_final TEXT)`,
    [], (err) =>{
        if(err) {
            console.log("ERROR: Não foi possível criar a tabela controle de ingressos!");
            throw err;
        } else {
            console.log("Tabela criada com sucesso!");
        }
    }
);

//ingresso = 1 -> ingresso para um número predeterminado de acessos às atrações, que será decrementado toda vez que o usuário escanear o ingresso em uma catraca;
//ingresso = 2 -> ingresso com acessos ilimitados às atrações, válido por 1 dia;
//ingresso = 3 -> passaporte anual, com direito a acessos ilimitados durante 365 dias corridos.

app.post(service + '/compra-ingresso', async (req, res) =>{
    const emailVerify = await axios.get(`http://localhost:8050/CadastroUsuarios/get/${req.body.email}`);
    const tipo_ingresso = req.body.ingresso;
    let usos = null;
    let data_inicial = null;
    let data_final = null;

    if(1 <= req.body.ingresso <= 3){
        if (req.body.ingresso == 1){
            usos = req.body.usos;
        } else if (req.body.ingresso == 2) {
            data_inicial = req.body.data_inicial;
            data_final = acrescentarDia(req.body.data_inicial, 1);
        } else if  (req.body.ingresso == 3) {
            data_inicial = req.body.data_inicial;
            data_final = acrescentarDia(req.body.data_inicial, 360);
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
    } else {
        return res.status(400).send("ERROR: Tipo do ingresso deve ser entre 1 e 3.");
    }
});

app.patch(service + '/usa-ingresso/:email', async (req, res) =>{
    const emailVerify = await axios.get(`http://localhost:8050/CadastroUsuarios/get/${req.params.email}`);
    if(req.body.usos <= 0){
        return res.status(400).send("ERROR: usos tem que ser um número inteiro");
    }
    db.get(`SELECT usos FROM controle_ingressos WHERE email = ?`,
        [req.params.email], async (err, row) =>{
            if(err){
                console.log("ERROR: " + err);
                return res.status(500).send("ERROR: não foi possível buscar usos na tabela!");
            }else if(req.body.usosUsados > row.usos){
                return res.status(400).send("ERROR: cartão tem menos usos do que o requisitado!");
            }else if(req.body.usosUsados == row.usos){
                await axios.delete(`http://localhost:8070/ControleIngressos/delete-ingresso/${req.params.email}`);
            }
        }
    )
    db.run(`UPDATE controle_ingressos SET usos = usos-? WHERE email = ?`,
        [req.body.usosUsados, req.params.email], (err, result) => {
            if(err){
                console.log("ERROR: " + err);
                return res.status(500).send("ERROR: não foi possível atualizar a tabela ingresso!");
            }else if(this.changes == 0){
                return res.status(400).send("ERROR: O cliente não comprou um ingresso!");
            }else{
                return res.status(200).send("Ingresso usado com sucesso!");
            }
        }
    );
});

app.delete(service + '/delete-ingresso/:email', async (req, res)=>{
    const emailVerify = await axios(`http://localhost:8050/CadastroUsuarios/get/${req.params.email}`);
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

app.get(service + '/get/:email', (req, res, next) => {
    db.get(`SELECT * FROM controle_ingressos WHERE email = ?`, 
        [req.params.email], (err, result) => {
            if (err) {
                console.log("Erro: " + err);
                return res.status(500).send('Erro ao obter dados.');
            } else {
                return res.status(200).json(result);
            }
        }
    );
});

//utils
function acrescentarDia(dataStr, dias) {
    const data = parseDiaBr(dataStr);
    data.setDate(data.getDate() + dias);
    return formatarDiaBr(data);
}

function parseDiaBr(dataStr) {
    const [dia, mes, ano] = dataStr.split('/').map(Number);
    return new Date(ano, mes, dia);
}

function formatarDiaBr(date) {
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
}