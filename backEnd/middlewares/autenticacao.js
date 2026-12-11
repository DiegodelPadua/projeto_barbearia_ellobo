const tokens = require('../config/tokens')

// Um único verificador para todas as rotas, sem aceitar tokens sem Bearer.
const validarToken = function(request, response, next) {
    const header = request.headers.authorization
    const correspondencia = typeof header === 'string' && /^Bearer ([^\s]+)$/i.exec(header)
    if (!correspondencia) {
        return response.status(401).json({status: false, message: 'Faça login para continuar.'})
    }
    try {
        request.usuario = tokens.verificar(correspondencia[1])
    } catch (erro) {
        return response.status(401).json({status: false, message: 'Sessão inválida ou expirada. Faça login novamente.'})
    }
    next()
}

const validarTokenAdmin = function(request, response, next) {
    validarToken(request, response, () => {
        if (request.usuario.tipo !== 'admin') {
            return response.status(403).json({status: false, message: 'Acesso permitido apenas para administradores.'})
        }
        next()
    })
}

module.exports = {validarToken, validarTokenAdmin}
