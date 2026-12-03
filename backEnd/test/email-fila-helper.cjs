const assert = require('node:assert/strict')
if (!process.env.DB_NAME?.startsWith('ellobo_test_')) throw new Error('Use somente banco de teste isolado.')
const store = require('../model/registroStore')
const email = require('../services/avisosEmail')
const reserva = id => ({id, data:'2027-01-04', horario:'17:00', statusAgendamento:'confirmado',
    cliente:{nome:'Cliente Teste', email:'cliente@example.test', telefone:'000'},
    servico:{nome:'Corte de teste', preco:50}})
async function executar() {
    const a = reserva(9999001)
    await assert.rejects(store.transacao(async conexao => {
        await store.inserir('agendamentos', a, conexao)
        await email.enfileirar(conexao, a)
        throw new Error('Reverter teste')
    }))
    assert.equal(await store.buscar('agendamentos', a.id), undefined)
    assert.equal(Number((await store.pool.query('SELECT COUNT(*) AS total FROM el_lobo_emails'))[0][0].total), 0)
    await store.transacao(async conexao => {
        await store.inserir('agendamentos', a, conexao)
        await email.enfileirar(conexao, a)
    })
    assert.ok(await store.buscar('agendamentos', a.id))
    const recebidas = []
    const transporte = {sendMail: async mensagem => {recebidas.push(mensagem);return {accepted:[mensagem.to],rejected:[]}}}
    await Promise.all([email.processarUm(transporte),email.processarUm(transporte)])
    assert.equal(recebidas.length,2)
    assert.deepEqual(recebidas.map(m=>m.to).sort(), ['admin@example.test','cliente@example.test'])
    assert.ok(recebidas.every(m=>m.text.includes('04/01/2027')&&m.text.includes('17:00')&&m.text.includes('Corte de teste')))
    assert.equal(await email.processarUm(transporte),false)
    await store.transacao(conexao=>email.enfileirar(conexao, reserva(9999002)))
    const falha = {sendMail: async()=>{throw Object.assign(new Error('Falha SMTP simulada'),{code:'ETEST'})}}
    await email.processarUm(falha)
    const [pendentes] = await store.pool.query("SELECT * FROM el_lobo_emails WHERE estado='pendente' AND tentativas=1")
    assert.equal(pendentes.length,1)
    assert.equal(pendentes[0].ultimo_erro,'ETEST')
    assert.ok(await store.buscar('agendamentos', a.id))
    await store.pool.query("UPDATE el_lobo_emails SET proxima_tentativa=NOW() WHERE estado='pendente'")
    await email.processarUm(transporte)
    await email.processarUm(transporte)
    assert.equal(Number((await store.pool.query("SELECT COUNT(*) AS total FROM el_lobo_emails WHERE estado='enviado'"))[0][0].total),4)
    process.env.EMAIL_ENABLED='false'
    await store.transacao(conexao=>email.enfileirar(conexao,reserva(9999003)))
    assert.equal(Number((await store.pool.query('SELECT COUNT(*) AS total FROM el_lobo_emails'))[0][0].total),4)
}
executar().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>store.pool.end())
