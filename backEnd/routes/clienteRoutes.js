const express = require('express')
const router = express.Router()

const autenticacao = require('../middlewares/autenticacao')

const clienteController = require('../controller/clienteController')

router.get(
    '/',
    autenticacao.validarTokenAdmin,
    clienteController.listarClientes
)

router.post('/presencial', autenticacao.validarTokenAdmin, clienteController.cadastroPresencial)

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
        response.json({status: true, token: tokens.emitir({id, nome, email, tipo: 'cliente', versaoSenha: resultado.cliente.versaoSenha || 0}), cliente: {id, nome, email, telefone}})
    } catch (erro) {
        if (erro.publica) return response.status(erro.status).json({message: erro.message})
        if (erro.code === 'ER_DUP_ENTRY') return response.status(409).json({message: 'Este email acabou de ser cadastrado. Tente entrar novamente.'})
        next(erro)
    }
})

const senhas = require('../services/senhas')
const tratarSenha = acao => async (request,response,next) => {
    try {await acao(request,response)} catch(erro) {
        if (erro.publica) return response.status(erro.status).json({message:erro.message})
        next(erro)
    }
}
router.post('/recuperar-senha',tratarSenha(async(request,response)=>{
    await senhas.solicitar(request.body?.email)
    response.status(202).json({message:'Se este email estiver cadastrado, enviaremos um link válido por 30 minutos. Confira também o spam. Se acabou de pedir, aguarde alguns minutos.'})
}))
router.post('/redefinir-senha',tratarSenha(async(request,response)=>{
    await senhas.redefinir(request.body?.token,request.body?.novaSenha)
    response.json({message:'Senha renovada! Entre novamente para marcar seu próximo horário.'})
}))
router.put('/senha',autenticacao.validarToken,tratarSenha(async(request,response)=>{
    if(request.usuario.tipo!=='cliente') return response.status(403).json({message:'Esta opção é exclusiva de clientes.'})
    await senhas.alterar(request.usuario.id,request.body?.senhaAtual,request.body?.novaSenha)
    response.json({message:'Senha alterada! Por segurança, entre novamente nos seus dispositivos.'})
}))
module.exports = router
