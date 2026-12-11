const express = require('express')
const router = express.Router()

const autenticacao = require('../middlewares/autenticacao')

const clienteController = require('../controller/clienteController')

router.get(
    '/',
    autenticacao.validarTokenAdmin,
    clienteController.listarClientes
)

router.post('/cadastro', clienteController.criarConta)

router.post('/login', clienteController.loginCliente)

const google = require('../services/loginGoogle')
const entrarGoogle = google.criarLogin()
const tokens = require('../config/tokens')
router.get('/google/configuracao', (request, response) => response.json({clientId: google.clientId()}))
router.post('/google', async (request, response, next) => {
    try {
        const resultado = await entrarGoogle(request.body || {})
        if (!resultado.cliente) return response.status(resultado.senhaInvalida ? 401 : 200).json(resultado)
        const {id, nome, email, telefone} = resultado.cliente
        response.json({status: true, token: tokens.emitir({id, nome, email, tipo: 'cliente'}), cliente: {id, nome, email, telefone}})
    } catch (erro) {
        if (erro.publica) return response.status(erro.status).json({message: erro.message})
        if (erro.code === 'ER_DUP_ENTRY') return response.status(409).json({message: 'Este email acabou de ser cadastrado. Tente entrar novamente.'})
        next(erro)
    }
})

module.exports = router