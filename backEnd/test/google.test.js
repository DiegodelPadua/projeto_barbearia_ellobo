const test = require('node:test')
const assert = require('node:assert/strict')
const {generateKeyPairSync} = require('node:crypto')
const jwt = require('jsonwebtoken')
const {OAuth2Client} = require('google-auth-library')
const google = require('../services/loginGoogle')
const clientId = 'teste.apps.googleusercontent.com'
const {privateKey, publicKey} = generateKeyPairSync('rsa', {modulusLength: 2048})
const certs = {teste: publicKey.export({type:'spki',format:'pem'})}
const oauth = new OAuth2Client()
// Mesma verificação criptográfica oficial, com certificados locais em vez da rede Google.
const verificar = google.criarVerificador({verifyIdToken: async ({idToken, audience}) => {
    assert.equal(audience, clientId)
    return oauth.verifySignedJwtWithCertsAsync(idToken, certs, audience, ['accounts.google.com', 'https://accounts.google.com'])
}})
const assinar = (payload = {}, options = {}) => jwt.sign({sub:'1234567890',name:'Cliente Google',email:'cliente@example.test',email_verified:true,...payload},
    privateKey, {algorithm:'RS256',keyid:'teste',audience:clientId,issuer:'https://accounts.google.com',expiresIn:'1h',...options})

test('Google desativado sem ID não aceita credencial', async () => {
    delete process.env.GOOGLE_CLIENT_ID
    assert.equal(google.clientId(), null)
    await assert.rejects(verificar('qualquer'), erro => erro.status === 503)
})
test('Google verifica assinatura, emissor, audiência, validade e email confirmado', async () => {
    process.env.GOOGLE_CLIENT_ID = clientId
    const perfil = await verificar(assinar())
    assert.equal(perfil.sub,'1234567890')
    for (const token of [assinar({email_verified:false}), assinar({sub:''}), assinar({}, {audience:'outro.apps.googleusercontent.com'}),
        assinar({}, {issuer:'https://invasor.test'}), assinar({}, {expiresIn:-600}), assinar()+'falso', 'inventado']) {
        await assert.rejects(verificar(token), erro => erro.status === 401)
    }
})
test('não usa perfil enviado pelo navegador e exige credencial verificada antes do DAO', async () => {
    let chamadas=0
    const entrar = google.criarLogin(verificar, {entrar: async (identidade, dados) => {chamadas++; return {identidade,dados}}})
    const resultado = await entrar({credential:assinar(),sub:'invasor',email:'admin@test',telefone:'+55 (11) 98765-4321'})
    assert.equal(resultado.identidade.email,'cliente@example.test'); assert.equal(resultado.dados.telefone,'11987654321')
    await assert.rejects(entrar({credential:'falso'}))
    assert.equal(chamadas,1)
    assert.equal(google.telefoneValido('123'),null)
})
