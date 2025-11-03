// executor.js
const { exec } = require('child_process');

const scripts = [
    'api-gateway.js',
    'cadastro-atracoes.js',
    'cadastro-usuarios.js',
    'controle-filas.js',
    'controle-ingressos.js',
    'estimador-espera.js'
];

scripts.forEach(script => {
    const comando = `start cmd /k node ${script}`;

    exec(comando, (erro) => {
        if (erro) {
        console.error(`Erro ao abrir ${script}:`, erro.message);
        }
    });
});

