// Executado apenas pelo banco de teste isolado, sem tokens nem chamadas Google reais.
const assert = require('node:assert/strict')
const store = require('../model/registroStore')
const dao = require('../model/googleDAO')
const {criarLogin} = require('../services/loginGoogle')
async function main() {
    const novo={sub:'google-cliente-teste',nome:'Google Novo',email:'google-novo@example.test'}
    const login=criarLogin(async token=>{assert.equal(token,'credencial-testada');return novo},dao)
    assert.equal((await login({credential:'credencial-testada'})).etapa,'telefone')
    assert.equal((await login({credential:'credencial-testada',telefone:'123'})).etapa,'telefone')
    const respostas=await Promise.all([login({credential:'credencial-testada',telefone:'11987654321'}),login({credential:'credencial-testada',telefone:'11987654321'})])
    assert.equal(respostas[0].cliente.id,respostas[1].cliente.id)
    const cliente=respostas[0].cliente
    assert.equal(cliente.senha,undefined)
    assert.equal((await dao.entrar({...novo,email:'email-alterado@example.test'},{})).cliente.id,cliente.id)
    const existente={sub:'google-legado-teste',nome:'Nome sobrescrito',email:'0@example.test'}
    assert.equal((await dao.entrar(existente,{})).etapa,'vincular')
    assert.equal((await dao.entrar(existente,{senha:'errada'})).senhaInvalida,true)
    const vinculado=await dao.entrar(existente,{senha:'senha-teste-12345'})
    assert.equal(vinculado.cliente.nome,'Teste 0')
    assert.equal(vinculado.cliente.telefone,'000000000')
    assert.equal((await dao.entrar(existente,{})).cliente.id,vinculado.cliente.id)
    assert.equal((await dao.entrar({...existente,sub:'outra-conta'}, {senha:'senha-teste-12345'})).etapa,'outra-conta')
    const [linhas]=await store.pool.execute('SELECT COUNT(*) AS total FROM el_lobo_google')
    assert.equal(linhas[0].total,2)
    console.log('google-mysql-ok')
}
main().catch(erro=>{console.error(erro);process.exitCode=1}).finally(()=>store.pool.end())
