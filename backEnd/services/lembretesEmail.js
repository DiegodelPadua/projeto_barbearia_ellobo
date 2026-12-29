const crypto = require('node:crypto')
const nodemailer = require('nodemailer')
const store = require('../model/registroStore')
const email = require('./avisosEmail')
const horario = require('./horarioLembrete')
async function criarTabela() {
    await store.pool.query(`CREATE TABLE IF NOT EXISTS el_lobo_lembretes (
        agendamento_id BIGINT UNSIGNED NOT NULL,
        inicio_utc DATETIME NOT NULL,
        estado VARCHAR(16) NOT NULL DEFAULT 'pendente',
        tentativas INT NOT NULL DEFAULT 0,
        proxima_tentativa DATETIME NOT NULL,
        trava VARCHAR(64) NULL,
        ultimo_erro VARCHAR(64) NULL,
        PRIMARY KEY (agendamento_id,inicio_utc),
        KEY el_lobo_lembrete_fila (estado,proxima_tentativa)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
}
async function preparar(agora=new Date()) {
    if (!email.configuracao()) return 0
    const fim=new Date(agora.getTime()+30*60000)
    const [linhas]=await store.pool.execute(`SELECT conteudo FROM el_lobo_registros WHERE tipo='agendamentos'
        AND JSON_UNQUOTE(JSON_EXTRACT(conteudo,'$.statusAgendamento'))='confirmado'
        AND JSON_UNQUOTE(JSON_EXTRACT(conteudo,'$.data')) BETWEEN ? AND ?`,[horario.dataLocal(agora),horario.dataLocal(fim)])
    let total=0
    for(const linha of linhas) {
        const agendamento=typeof linha.conteudo==='string'?JSON.parse(linha.conteudo):linha.conteudo
        const inicio=horario.elegivel(agendamento,agora)
        if(!inicio) continue
        const [resultado]=await store.pool.execute(`INSERT INTO el_lobo_lembretes (agendamento_id,inicio_utc,proxima_tentativa) VALUES (?,?,UTC_TIMESTAMP())
            ON DUPLICATE KEY UPDATE tentativas=IF(estado='obsoleto',0,tentativas),
            proxima_tentativa=IF(estado='obsoleto',UTC_TIMESTAMP(),proxima_tentativa),estado=IF(estado='obsoleto','pendente',estado)`,[agendamento.id,horario.sqlUTC(inicio)])
        if(resultado.affectedRows) total++
    }
    return total
}
async function processarUm(transporte,repeticao=0) {
    const config=email.configuracao()
    if(!config) return false
    const conexao=await store.pool.getConnection()
    const trava=crypto.randomUUID()
    let item,repetir=false
    try {
        await conexao.beginTransaction()
        await conexao.query("UPDATE el_lobo_lembretes SET estado='expirado',trava=NULL WHERE estado IN ('pendente','processando') AND inicio_utc<=UTC_TIMESTAMP()")
        await conexao.query("UPDATE el_lobo_lembretes SET estado='falhou',trava=NULL WHERE estado='processando' AND proxima_tentativa<=UTC_TIMESTAMP() AND tentativas>=5")
        const [linhas]=await conexao.query(`SELECT *,DATE_FORMAT(inicio_utc,'%Y-%m-%d %H:%i:%s') AS inicio_chave FROM el_lobo_lembretes
            WHERE estado IN ('pendente','processando') AND proxima_tentativa<=UTC_TIMESTAMP() AND tentativas<5
            AND inicio_utc>UTC_TIMESTAMP() AND inicio_utc<=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 30 MINUTE)
            ORDER BY inicio_utc,agendamento_id LIMIT 1 FOR UPDATE`)
        item=linhas[0]
        if(item) await conexao.execute(`UPDATE el_lobo_lembretes SET estado='processando',trava=?,tentativas=tentativas+1,
            proxima_tentativa=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 2 MINUTE) WHERE agendamento_id=? AND inicio_utc=?`,[trava,item.agendamento_id,item.inicio_chave])
        await conexao.commit()
    } catch(erro) {
        await conexao.rollback()
        if(erro.code==='ER_LOCK_DEADLOCK'&&repeticao<2) repetir=true
        else throw erro
    } finally {conexao.release()}
    if(repetir) return processarUm(transporte,repeticao+1)
    if(!item) return false
    const atualizar=(estado,codigo=null)=>store.pool.execute(`UPDATE el_lobo_lembretes SET estado=?,ultimo_erro=?,trava=NULL
        WHERE agendamento_id=? AND inicio_utc=? AND trava=?`,[estado,codigo,item.agendamento_id,item.inicio_chave,trava])
    try {
        // Revalidar na hora do envio: a reserva pode ter sido cancelada, excluída ou remarcada desde a leitura do calendário.
        const agendamento=await store.buscar('agendamentos',Number(item.agendamento_id))
        const inicio=horario.elegivel(agendamento)
        if(!inicio||horario.sqlUTC(inicio)!==item.inicio_chave) {await atualizar('obsoleto');return true}
        const cliente=agendamento.cliente?.id?await store.buscar('clientes',agendamento.cliente.id):null
        const destinatario=cliente?.email || agendamento.cliente?.email
        if(!email.emailValido(destinatario)||destinatario.length>254) {await atualizar('sem_email','EMAIL_INVALIDO');return true}
        const data=agendamento.data.split('-').reverse().join('/')
        const mensagem=`Olá, ${cliente?.nome || agendamento.cliente?.nome || 'cliente'}!\n\nTá chegando a hora de ficar no estilo! 💈\n\nSeu atendimento no EL LOBO é em ${data}, às ${agendamento.horario}.\nServiço: ${agendamento.servico?.nome || 'Atendimento'}\n\nPara consultar ou ajustar seu horário, entre em https://ellobobarbershop.com.\n\nTe esperamos!\nBarbearia EL LOBO`
        const chave=item.inicio_chave.replace(/[^0-9]/g,'')
        const info=await transporte.sendMail({from:{name:'Barbearia EL LOBO',address:config.remetente},to:destinatario,
            subject:'Tá chegando seu horário! — EL LOBO',text:mensagem,
            messageId:`<ellobo-lembrete-${item.agendamento_id}-${chave}@${config.remetente.split('@')[1]}>`})
        if(!info?.accepted?.length || info.rejected?.length) throw Object.assign(new Error('Destinatário recusado'),{code:'RECIPIENT_REJECTED'})
        await atualizar('enviado')
    } catch(erro) {
        const codigo=String(erro.code || 'ENVIO_FALHOU').slice(0,64)
        const tentativas=Number(item.tentativas)+1
        await store.pool.execute(`UPDATE el_lobo_lembretes SET estado=?,ultimo_erro=?,trava=NULL,
            proxima_tentativa=DATE_ADD(UTC_TIMESTAMP(),INTERVAL ? SECOND) WHERE agendamento_id=? AND inicio_utc=? AND trava=?`,
            [tentativas>=5?'falhou':'pendente',codigo,Math.min(3600,60*2**Number(item.tentativas)),item.agendamento_id,item.inicio_chave,trava])
        console.error('Lembrete por email não enviado:',codigo)
    }
    return true
}
function iniciar() {
    const config=email.configuracao()
    if(!config) return
    const {administrador,remetente,...smtp}=config
    const transporte=nodemailer.createTransport(smtp)
    let ocupado=false
    const rodar=async()=>{
        if(ocupado) return
        ocupado=true
        try {await preparar();for(let i=0;i<10&&await processarUm(transporte);i++) {}}
        catch(erro) {console.error('Falha nos lembretes:',erro.code || 'ERRO_INTERNO')}
        finally {ocupado=false}
    }
    const timer=setInterval(rodar,5000)
    timer.unref()
    void rodar()
    console.log('Lembretes por email ativados: 30 minutos antes do atendimento.')
}
module.exports={criarTabela,preparar,processarUm,iniciar}
