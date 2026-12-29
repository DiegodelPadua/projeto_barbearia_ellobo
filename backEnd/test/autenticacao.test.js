const test = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')

process.env.JWT_SECRET = 'isolated-test-key-0000000000000000000000000000'
const tokens = require('../config/tokens')
const {validarToken, validarTokenAdmin} = require('../middlewares/autenticacao')

function chamada(middleware, authorization) {
    const request = {headers: {authorization}}
    const resultado = {passou: false}
    const response = {status(code) {resultado.code = code; return this}, json(body) {resultado.body = body; return this}}
    middleware(request, response, () => {resultado.passou = true; resultado.usuario = request.usuario})
    return resultado
}

const base = {id: 12, tipo: 'cliente'}
const opcoes = {algorithm: 'HS256', issuer: 'el-lobo', audience: 'el-lobo-web', expiresIn: '2h'}
const assinar = (claims = base, extras = {}, chave = process.env.JWT_SECRET) => jwt.sign(claims, chave, {...opcoes, ...extras})

test('clientes e administradores recebem permissões distintas', () => {
    const cliente = tokens.emitir(base)
    const admin = tokens.emitir({id: 1, tipo: 'admin'})
    assert.equal(chamada(validarToken, `Bearer ${cliente}`).passou, true)
    assert.equal(chamada(validarTokenAdmin, `Bearer ${cliente}`).code, 403)
    assert.equal(chamada(validarTokenAdmin, `Bearer ${admin}`).passou, true)
})

test('rejeita token ausente, formato incorreto, assinatura falsa e token expirado', () => {
    for (const header of [undefined, '', tokens.emitir(base), 'Basic abc', 'Bearer abc def',
        `Bearer ${assinar(base, {}, 'outra-chave')}`, `Bearer ${assinar(base, {expiresIn: -1})}`]) {
        assert.equal(chamada(validarToken, header).code, 401)
        assert.equal(chamada(validarTokenAdmin, header).code, 401)
    }
})

test('rejeita confusão de algoritmo, origem, audiência, identidade e perfil', () => {
    const semExpiracao = jwt.sign(base, process.env.JWT_SECRET, {issuer: 'el-lobo', audience: 'el-lobo-web'})
    const tokensInvalidos = [assinar(base, {algorithm: 'HS384'}), assinar(base, {issuer: 'outro'}),
        assinar(base, {audience: 'outro'}), assinar({id: '12', tipo: 'cliente'}),
        assinar({id: -1, tipo: 'admin'}), assinar({id: 12, tipo: 'outro'}),
        assinar({id: 12}), semExpiracao,
        jwt.sign({...base, tipo: 'admin'}, null, {algorithm: 'none'})]
    for (const token of tokensInvalidos) {
        assert.equal(chamada(validarToken, `Bearer ${token}`).code, 401)
        assert.equal(chamada(validarTokenAdmin, `Bearer ${token}`).code, 401)
    }
})

test('textos de cadastro não viram elementos HTML nem escapam de atributos', () => {
    const vm = require('node:vm')
    const contexto = vm.createContext({})
    vm.runInContext(require('node:fs').readFileSync(require('node:path').join(__dirname, '../../frontEnd/js/seguranca.js'), 'utf8'), contexto)
    const malicioso = '<img src=x onerror="alert(1)"> & \'texto\''
    const texto = contexto.escaparHTML(malicioso)
    assert.equal(texto.includes('<'), false)
    assert.equal(texto.includes('>'), false)
    assert.equal(texto.includes('"'), false)
    assert.equal(texto.includes("'"), false)
    assert.ok(texto.includes('&lt;img'))
    assert.equal(contexto.escaparHTML('João & Maria'), 'João &amp; Maria')
})
