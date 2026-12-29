const nodemailer = require('nodemailer')
const crypto = require('node:crypto')
const pool = require('../config/db')

const emailValido = valor => typeof valor === 'string' && /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(valor) && !/[\r\n]/.test(valor)
function configuracao() {
    if (process.env.EMAIL_ENABLED !== 'true') return null
    const {SMTP_HOST, SMTP_USER, SMTP_PASS} = process.env
    const administrador = process.env.EMAIL_ADMIN_TO || process.env.ADMIN_EMAIL
    const porta = Number(process.env.SMTP_PORT || 465)
    if (!SMTP_HOST || !emailValido(SMTP_USER) || !SMTP_PASS || !emailValido(administrador) || ![465, 587].includes(porta)) return null
    return {host: SMTP_HOST, port: porta, secure: porta === 465, requireTLS: true,
        auth: {user: SMTP_USER, pass: SMTP_PASS}, connectionTimeout: 10000, socketTimeout: 20000,
        administrador, remetente: SMTP_USER}
}

async function criarTabela() {
    await pool.query(`CREATE TABLE IF NOT EXISTS el_lobo_emails (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        agendamento_id BIGINT UNSIGNED NOT NULL,
        destinatario_tipo VARCHAR(16) NOT NULL,
        destinatario VARCHAR(254) NOT NULL,
        assunto VARCHAR(255) NOT NULL,
        mensagem TEXT NOT NULL,
        estado VARCHAR(16) NOT NULL DEFAULT 'pendente',
        tentativas INT NOT NULL DEFAULT 0,
        proxima_tentativa DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        trava VARCHAR(64) NULL,
        ultimo_erro VARCHAR(64) NULL,
        UNIQUE KEY el_lobo_aviso_unico (agendamento_id, destinatario_tipo),
        KEY el_lobo_fila (estado, proxima_tentativa)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
}

// Inserida na MESMA transação da reserva: uma reserva rejeitada nunca gera aviso.
async function enfileirar(conexao, agendamento) {
    const config = configuracao()
    if (!config) return
    const data = agendamento.data.split('-').reverse().join('/')
    const detalhes = `Serviço: ${agendamento.servico.nome}\nData: ${data}\nHorário: ${agendamento.horario}\nValor: ${Number(agendamento.servico.preco).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}\nCódigo: ${agendamento.id}`
    const mensagens = [
        {tipo: 'cliente', para: agendamento.cliente.email, assunto: 'Agendamento confirmado — Barbearia EL LOBO',
            texto: `Olá, ${agendamento.cliente.nome}!\n\nSeu agendamento na Barbearia EL LOBO está confirmado.\n\n${detalhes}\n\nPara consultar, cancelar ou reagendar, entre na sua conta em https://ellobobarbershop.com.\n\nAté breve!\nBarbearia EL LOBO`},
        {tipo: 'admin', para: config.administrador, assunto: 'Novo agendamento — Barbearia EL LOBO',
            texto: `Novo agendamento confirmado.\n\nCliente: ${agendamento.cliente.nome}\nTelefone: ${agendamento.cliente.telefone || 'Não informado'}\n\n${detalhes}\n\nConsulte a agenda em https://ellobobarbershop.com/admin.html.`}
    ]
    for (const mensagem of mensagens) {
        if (!emailValido(mensagem.para)) continue
        await conexao.execute(`INSERT INTO el_lobo_emails
            (agendamento_id, destinatario_tipo, destinatario, assunto, mensagem) VALUES (?, ?, ?, ?, ?)`,
            [agendamento.id, mensagem.tipo, mensagem.para, mensagem.assunto, mensagem.texto])
    }
}

async function processarUm(transporte, repeticaoTrava = 0) {
    const config = configuracao()
    if (!config) return false
    const conexao = await pool.getConnection()
    let item
    let repetirTrava = false
    const trava = crypto.randomUUID()
    try {
        await conexao.beginTransaction()
        await conexao.query("UPDATE el_lobo_emails SET estado = 'falhou', trava = NULL, mensagem=IF(destinatario_tipo='senha','',mensagem) WHERE estado = 'processando' AND proxima_tentativa <= NOW() AND tentativas >= 5")
        // Uma concessão de dois minutos permite recuperar trabalho após reinício/deploy.
        const [linhas] = await conexao.query(`SELECT * FROM el_lobo_emails WHERE
            ((estado = 'pendente' AND proxima_tentativa <= NOW()) OR
             (estado = 'processando' AND proxima_tentativa <= NOW())) AND tentativas < 5
            ORDER BY id LIMIT 1 FOR UPDATE`)
        item = linhas[0]
        if (item) await conexao.execute(`UPDATE el_lobo_emails SET estado = 'processando', trava = ?,
            tentativas = tentativas + 1, proxima_tentativa = DATE_ADD(NOW(), INTERVAL 2 MINUTE) WHERE id = ?`, [trava, item.id])
        await conexao.commit()
    } catch (erro) {
        await conexao.rollback()
        // O retry ocorre só antes do SMTP, após rollback: não repete um envio já realizado.
        if (erro.code === 'ER_LOCK_DEADLOCK' && repeticaoTrava < 2) repetirTrava = true
        else throw erro
    } finally {conexao.release()}
    if (repetirTrava) return processarUm(transporte, repeticaoTrava + 1)
    if (!item) return false
    try {
        if (item.destinatario_tipo === 'senha') {
            const [validos] = await pool.execute('SELECT cliente_id FROM el_lobo_recuperacao WHERE pedido_id=? AND expira_em>NOW()',[item.agendamento_id])
            if (!validos.length) {
                await pool.execute("UPDATE el_lobo_emails SET estado='expirado',mensagem='',trava=NULL WHERE id=? AND trava=?",[item.id,trava])
                return true
            }
        }
        const info = await transporte.sendMail({
            from: {name: 'Barbearia EL LOBO', address: config.remetente},
            to: item.destinatario, subject: item.assunto, text: item.mensagem,
            messageId: `<ellobo-${item.agendamento_id}-${item.destinatario_tipo}@${config.remetente.split('@')[1]}>`
        })
        if (!info?.accepted?.length || info.rejected?.length) throw Object.assign(new Error('Destinatário recusado'), {code: 'RECIPIENT_REJECTED'})
        await pool.execute(`UPDATE el_lobo_emails SET estado = 'enviado', trava = NULL, ultimo_erro = NULL, mensagem = IF(destinatario_tipo='senha','',mensagem)
            WHERE id = ? AND trava = ?`, [item.id, trava])
    } catch (erro) {
        const codigo = String(erro.code || 'ENVIO_FALHOU').slice(0, 64)
        const tentativas = item.tentativas + 1
        await pool.execute(`UPDATE el_lobo_emails SET estado = ?, trava = NULL, ultimo_erro = ?,
            proxima_tentativa = DATE_ADD(NOW(), INTERVAL ? SECOND), mensagem=IF(destinatario_tipo='senha' AND tentativas>=5,'',mensagem) WHERE id = ? AND trava = ?`,
            [tentativas >= 5 ? 'falhou' : 'pendente', codigo, Math.min(3600, 60 * 2 ** item.tentativas), item.id, trava])
        console.error('Aviso por email não enviado:', codigo)
    }
    return true
}

function iniciar() {
    const config = configuracao()
    if (!config) {
        console.log('Confirmações por email desativadas; configure SMTP e EMAIL_ENABLED para ativar.')
        return
    }
    const {administrador, remetente, ...smtp} = config
    const transporte = nodemailer.createTransport(smtp)
    let ocupado = false
    const rodar = async () => {
        if (ocupado) return
        ocupado = true
        try {for (let i = 0; i < 10 && await processarUm(transporte); i++) { /* esvaziar lote limitado */ }}
        catch (erro) {console.error('Falha na fila de emails:', erro.code || 'ERRO_INTERNO')}
        finally {ocupado = false}
    }
    const timer = setInterval(rodar, 5000)
    timer.unref()
    void rodar()
    console.log('Confirmações por email ativadas.')
}

module.exports = {criarTabela, enfileirar, processarUm, iniciar, configuracao, emailValido}
