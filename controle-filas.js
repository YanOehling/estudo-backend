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
        const atracaoResp = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
        const atracao = atracaoResp.data;
        const filaResp = await axios.get(`http://localhost:8060/ControleFilas/get/${req.params.idAtracao}`);
        const fila = filaResp.data;
        await axios.post(`http://localhost:8060/ControleFilas/create-fila/${req.params.idAtracao}`);
        if (atracao.funcionando){
            const ingresso_usuarioResp = await axios.get(`http://localhost:8070/ControleIngressos/get/${req.body.email}`);
            const ingresso_usuario = ingresso_usuarioResp.data;
            const dataAtual = new Date();
            const dataFinal = new Date(ingresso_usuario.data_final);

            if ((ingresso_usuario.ingresso == 1 && ingresso_usuario.usos >= 1) || dataAtual <= dataFinal) {
                const nova_quantidade = fila.tamanho_atual_fila + 1;
                await axios.patch(`http://localhost:8060/ControleFilas/update-tamanho-fila/${req.params.idAtracao}`,
                    {nova_quantidade}
                );
                await axios.patch(`http://localhost:8070/ControleIngressos/usa-ingresso/${req.body.email}`,
                    {
                        usosUsados: 1
            });
            } else {
                return res.status(400).send("Ingresso inválido (sem fichas para uso ou data inválida).");
            }
        } else {
            return res.status(400).send("Atração não está em funcionamento.");
        }
        return res.status(200).send("Usuário entrou na fila!");
    } catch {
        return res.status(500).send("Problema no acesso aos microsserviços.");
    }
});


app.patch(service + '/anda-fila/:idAtracao', async (req, res) => {
    try {
        const {data: atracao} = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
        const {data: fila} = await axios.get(`http://localhost:8060/ControleFilas/get/${req.params.idAtracao}`);
        const capacidade = atracao.capacidade;
        const tamanho_atual = fila.tamanho_atual_fila;

        let nova_quantidade;
        if (tamanho_atual <= capacidade) {
            nova_quantidade = 0;
        } else {
            nova_quantidade = tamanho_atual - capacidade;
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
    const atracaoResp = await axios.get(`http://localhost:8080/CadastroAtracoes/get/${req.params.idAtracao}`);
    const atracao = atracaoResp.data;
    if(req.body.nova_quantidade >= 0){
        db.run(`UPDATE filas SET tamanho_atual_fila = ? WHERE idAtracao = ?`,
            [req.body.nova_quantidade, req.params.idAtracao], (err, response) =>{
                if(err){
                    console.log("ERROR: " + err);
                    return res.status(500).send("ERROR: não foi possível alterar a quantidade de pessoas na fila!");
                }else if(this.changes == 0){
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
    db.run( `INSERT OR IGNORE INTO filas (idAtracao, tamanho_atual_fila) VALUES (?, 0)`,
        [req.params.idAtracao], (err) => {
        if (err) {
            console.log("Error: " + err);
            return res.status(500).send('Erro ao criar Fila.');
        } else {
            console.log('Fila cadastrada com sucesso!');
            return res.status(200).send('Fila cadastrada com sucesso!');
        }
    });
});

app.get(service + '/get-all', (req, res, next) => {
    db.all(`SELECT * FROM filas`, [], (err, result) => {
        if (err) {
            console.log("Erro: " + err);
            return res.status(500).send('Erro ao obter dados.');
        } else {
            return res.status(200).json(result);
        }
    });
});

app.get(service + '/get/:idAtracao', (req, res, next) => {
    db.get(`SELECT * FROM filas WHERE idAtracao = ?`,
            req.params.idAtracao, (err, result) => {
        if (err) {
            console.log("Erro: "+err);
            return res.status(500).send('Erro ao obter dados.');
        } else if (result == null) {
            console.log("Fila não encontrada.");
            return res.status(400).send('Fila não encontrada.');
        } else {
            return res.status(200).json(result);
        }
    });
});