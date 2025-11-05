const httpProxy = require('express-http-proxy');
const express = require('express');
const app = express();
var logger = require('morgan');

app.use(logger('dev'));

function selectProxyHost(req) {
    if (req.path.startsWith('/CadastroAtracoes'))
        return 'http://localhost:8080';
    else if (req.path.startsWith('/ControleIngressos'))
        return 'http://localhost:8070';
    else if (req.path.startsWith('/ControleFilas'))
        return 'http://localhost:8060';
    else if (req.path.startsWith('/CadastroUsuarios'))
        return 'http://localhost:8050';
    else if (req.path.startsWith('/EstimadorEspera'))
        return 'http://localhost:8040';
    else return null;
}

app.use((req, res, next) => {
    var proxyHost = selectProxyHost(req);
    if (proxyHost == null)
        return res.status(404).send('Microsserviço não encontrado.');
    else
        return httpProxy(proxyHost, {
    proxyReqPathResolver: req => req.originalUrl})(req, res, next);
});

app.listen(8000, () => {
    console.log('API Gateway iniciado!');
});
