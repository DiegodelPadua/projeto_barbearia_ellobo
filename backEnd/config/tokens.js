const jwt = require('jsonwebtoken')
const secret = require('./jwt')
const opcoes = {algorithm: 'HS256', issuer: 'el-lobo', audience: 'el-lobo-web', expiresIn: '2h'}

function emitir(usuario) {
    return jwt.sign(usuario, secret, opcoes)
}

function verificar(token) {
    const usuario = jwt.verify(token, secret, {
        algorithms: ['HS256'], issuer: opcoes.issuer, audience: opcoes.audience, maxAge: '2h'
    })
    if (!usuario || !Number.isSafeInteger(usuario.id) || usuario.id < 1 ||
        !['cliente', 'admin'].includes(usuario.tipo) || !Number.isInteger(usuario.exp)) {
        throw new Error('Sessão inválida.')
    }
    return usuario
}

module.exports = {emitir, verificar}
