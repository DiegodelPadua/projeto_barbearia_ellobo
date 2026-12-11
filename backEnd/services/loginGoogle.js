const {OAuth2Client} = require('google-auth-library')
const verificador = new OAuth2Client()

function clientId() {
    const id = (process.env.GOOGLE_CLIENT_ID || '').trim()
    return /^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id) ? id : null
}
function falha(status, message) {return Object.assign(new Error(message), {status, publica: true})}

function criarVerificador(cliente = verificador) { return async function (credential) {
    const audience = clientId()
    if (!audience) throw falha(503, 'Login com Google ainda não está disponível. Use email e senha.')
    if (typeof credential !== 'string' || credential.length > 10000 || !credential) throw falha(401, 'Escolha sua conta Google novamente.')
    let payload
    try {
        const ticket = await cliente.verifyIdToken({idToken: credential, audience})
        payload = ticket.getPayload()
    } catch {
        throw falha(401, 'Não foi possível confirmar sua conta Google. Tente novamente.')
    }
    // A biblioteca verifica assinatura, audiência, emissor e validade. Nunca aceitar dados do navegador como identidade.
    if (!payload || payload.email_verified !== true || typeof payload.email !== 'string' || payload.email.length > 254 ||
        typeof payload.sub !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(payload.sub)) {
        throw falha(401, 'Use uma conta Google com email verificado.')
    }
    return {sub: payload.sub, email: payload.email.trim().toLowerCase(),
        nome: typeof payload.name === 'string' ? payload.name.trim().slice(0, 100) : ''}
}}
const verificarCredencial = criarVerificador()

function telefoneValido(valor) {
    if (typeof valor !== 'string' || valor.length > 30) return null
    let digitos = valor.replace(/\D/g, '')
    if (digitos.length >= 12 && digitos.startsWith('55')) digitos = digitos.slice(2)
    return /^[1-9]{2}[2-9]\d{7,8}$/.test(digitos) ? digitos : null
}

// Verificador injetável apenas em testes; nenhum atalho de autenticação por variável de ambiente.
function criarLogin(verificar = verificarCredencial, dao = require('../model/googleDAO')) {
    return async dados => {
        const identidade = await verificar(dados.credential)
        return dao.entrar(identidade, {telefone: telefoneValido(dados.telefone), senha: dados.senha})
    }
}
module.exports = {criarVerificador, clientId, verificarCredencial, telefoneValido, criarLogin, falha}
