const assert = require('node:assert/strict')
const store = require('../model/registroStore')
const email = require('../services/avisosEmail')
const senhas = require('../services/senhas')
async function main() {
    const envios=[]
    const transporte={sendMail:async mensagem=>{envios.push(mensagem);return {accepted:[mensagem.to],rejected:[]}}}
    for(let i=0;i<10&&await email.processarUm(transporte);i++) {}
    assert.equal(envios.length,1)
    assert.equal(envios[0].to,'google-novo@example.test')
    const token=envios[0].text.match(/#token=([a-f0-9]{64})/)[1]
    const [enviado]=await store.pool.query("SELECT mensagem FROM el_lobo_emails WHERE destinatario_tipo='senha' AND estado='enviado'")
    assert.ok(enviado.every(item=>item.mensagem===''))
    assert.ok(!senhas.senhaValida('é'.repeat(37)))
    await senhas.redefinir(token,'google-com-senha-123')
    await assert.rejects(senhas.redefinir(token,'segunda-tentativa-123'),erro=>erro.status===400)
    console.log('senha-fila-ok')
}
main().catch(erro=>{console.error(erro);process.exitCode=1}).finally(()=>store.pool.end())
