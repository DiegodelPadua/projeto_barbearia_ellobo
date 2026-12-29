const crypto = require('node:crypto')
const store = require('./registroStore')
const padrao = require('../config/curso')
const hash = valor => crypto.createHash('sha256').update(valor).digest('hex')
const idHash = valor => Number.parseInt(hash(valor).slice(0,12),16) || 1

async function inicializar() {
    await store.pool.execute("INSERT IGNORE INTO el_lobo_meta (chave,valor) VALUES ('curso-lock','1')")
    await store.pool.execute("INSERT IGNORE INTO el_lobo_meta (chave,valor) VALUES ('curso-config',?)",[JSON.stringify(padrao)])
}
async function config(conexao=store.pool) {
    const [linhas] = await conexao.execute("SELECT valor FROM el_lobo_meta WHERE chave='curso-config'")
    return linhas[0] ? JSON.parse(linhas[0].valor) : {...padrao}
}
async function travar(conexao) {await conexao.execute("SELECT valor FROM el_lobo_meta WHERE chave='curso-lock' FOR UPDATE")}
async function salvarConfig(dados) {
    await store.transacao(async conexao=>{
        await travar(conexao)
        await conexao.execute("UPDATE el_lobo_meta SET valor=? WHERE chave='curso-config'",[JSON.stringify(dados)])
    })
    return dados
}
async function evento(tipo,chave) {
    const dia = new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
    const chaveHash=hash(`${tipo}:${dia}:${chave}`)
    const id=idHash(chaveHash)
    return store.transacao(async conexao=>{
        await travar(conexao)
        if (!await store.buscar('curso_eventos',id,conexao)) await store.inserir('curso_eventos',{id,tipo,dia,chaveHash},conexao)
    })
}
function urlContato(whatsapp,nome) {
    const url=new URL(`https://wa.me/${whatsapp}`)
    url.searchParams.set('text',`Olá, Diego! Sou ${nome} e tenho interesse no curso de barbearia da EL LOBO. Quero saber mais sobre as aulas.`)
    return url.href
}
async function cadastrar(dados,chave) {
    return store.transacao(async conexao=>{
        await travar(conexao)
        const configuracao=await config(conexao)
        if (!configuracao.publicado) throw Object.assign(new Error('O cadastro de interesse está pausado no momento.'),{status:409})
        const chaveHash=hash(chave),id=idHash(chave)
        let registro=await store.buscar('curso_interesses',id,conexao)
        if (registro && registro.chaveHash!==chaveHash) throw Object.assign(new Error('Atualize a página e tente novamente.'),{status:409})
        if (!registro) {
            registro={id,...dados,chaveHash,status:'novo',criadoEm:new Date().toISOString(),consentimentoEm:new Date().toISOString(),consentimentoVersao:'curso-v1',whatsappAbertoEm:null}
            await store.inserir('curso_interesses',registro,conexao)
        } else {
            await store.atualizar('curso_interesses',id,{...dados,consentimentoEm:new Date().toISOString()},conexao)
            registro={...registro,...dados}
        }
        return {id,urlWhatsApp:urlContato(configuracao.whatsapp,registro.nome)}
    })
}
async function abriuWhatsApp(id,chave) {
    return store.transacao(async conexao=>{
        await travar(conexao)
        const registro=await store.buscar('curso_interesses',id,conexao)
        if (!registro || registro.chaveHash!==hash(chave)) return false
        if (!registro.whatsappAbertoEm) await store.atualizar('curso_interesses',id,{whatsappAbertoEm:new Date().toISOString()},conexao)
        return true
    })
}
async function listar() {
    const [registros,eventos,configuracao]=await Promise.all([store.listar('curso_interesses'),store.listar('curso_eventos'),config()])
    const interessados=registros.map(({chaveHash,...registro})=>registro).sort((a,b)=>b.criadoEm.localeCompare(a.criadoEm))
    return {interessados,configuracao,resumo:{visitas:eventos.filter(e=>e.tipo==='pagina').length,downloads:eventos.filter(e=>e.tipo==='pdf').length,
        cadastros:interessados.length,whatsapp:interessados.filter(i=>i.whatsappAbertoEm).length}}
}
module.exports={inicializar,config,salvarConfig,evento,cadastrar,abriuWhatsApp,listar}
