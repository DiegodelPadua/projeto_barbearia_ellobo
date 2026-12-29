const crypto = require('node:crypto')
const bcrypt = require('bcrypt')
const store = require('../model/registroStore')
const email = require('./avisosEmail')
const falha = (status, message) => Object.assign(new Error(message), {status, publica: true})
const senhaValida = senha => typeof senha === 'string' && senha.trim().length >= 8 && Buffer.byteLength(senha, 'utf8') <= 72
const hashToken = token => crypto.createHash('sha256').update(token).digest('hex')
async function inicializar() {
    await store.pool.query(`CREATE TABLE IF NOT EXISTS el_lobo_recuperacao (
        cliente_id BIGINT UNSIGNED PRIMARY KEY,
        token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
        pedido_id BIGINT UNSIGNED NOT NULL,
        expira_em DATETIME NOT NULL,
        solicitado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`)
}
async function bloquearCliente(conexao, id) {
    const [linhas] = await conexao.execute("SELECT conteudo FROM el_lobo_registros WHERE tipo='clientes' AND id=? FOR UPDATE", [id])
    return linhas[0] ? (typeof linhas[0].conteudo === 'string' ? JSON.parse(linhas[0].conteudo) : linhas[0].conteudo) : null
}
async function solicitar(endereco) {
    if (!email.configuracao()) throw falha(503, 'A recuperação por email está indisponível no momento. Tente entrar com Google ou fale com a barbearia.')
    if (typeof endereco !== 'string' || endereco.length > 254 || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(endereco)) throw falha(400, 'Informe um email válido.')
    const cliente = await require('../model/clienteDAO').buscarClientePorEmail(endereco)
    if (!cliente) return
    await store.transacao(async conexao => {
        if (!await bloquearCliente(conexao, cliente.id)) return
        const [recentes] = await conexao.execute('SELECT cliente_id FROM el_lobo_recuperacao WHERE cliente_id=? AND solicitado_em>DATE_SUB(NOW(), INTERVAL 3 MINUTE) FOR UPDATE', [cliente.id])
        if (recentes.length) return
        const token = crypto.randomBytes(32).toString('hex')
        const pedido = require('../config/id')()
        await conexao.execute(`INSERT INTO el_lobo_recuperacao (cliente_id,token_hash,pedido_id,expira_em) VALUES (?,?,?,DATE_ADD(NOW(),INTERVAL 30 MINUTE))
            ON DUPLICATE KEY UPDATE token_hash=VALUES(token_hash),pedido_id=VALUES(pedido_id),expira_em=VALUES(expira_em),solicitado_em=NOW()`, [cliente.id,hashToken(token),pedido])
        const link = `https://ellobobarbershop.com/recuperar-senha.html#token=${token}`
        await conexao.execute(`INSERT INTO el_lobo_emails (agendamento_id,destinatario_tipo,destinatario,assunto,mensagem) VALUES (?,'senha',?,?,?)`,
            [pedido,cliente.email,'Bora recuperar seu acesso? — EL LOBO',`Olá!\n\nRecebemos um pedido para criar uma nova senha do EL LOBO. Abra o link abaixo:\n\n${link}\n\nO link vale por 30 minutos e pode ser usado uma única vez. Se você não pediu, ignore este email: sua senha continua a mesma. Nunca envie sua senha a outras pessoas.\n\nBarbearia EL LOBO`])
    })
}
async function salvar(conexao, cliente, senha) {
    await store.atualizar('clientes',cliente.id,{senha:await bcrypt.hash(senha,10),versaoSenha:(cliente.versaoSenha || 0)+1},conexao)
    await conexao.execute('DELETE FROM el_lobo_recuperacao WHERE cliente_id=?',[cliente.id])
}
async function redefinir(token, novaSenha) {
    if (!senhaValida(novaSenha)) throw falha(400,'A nova senha deve ter pelo menos 8 caracteres e até 72 bytes.')
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw falha(400,'Link inválido ou expirado. Solicite um novo email.')
    const hash = hashToken(token)
    await store.transacao(async conexao => {
        const [pedidos] = await conexao.execute('SELECT cliente_id FROM el_lobo_recuperacao WHERE token_hash=? AND expira_em>NOW()',[hash])
        if (!pedidos.length) throw falha(400,'Link inválido ou expirado. Solicite um novo email.')
        const cliente = await bloquearCliente(conexao,Number(pedidos[0].cliente_id))
        const [validos] = await conexao.execute('SELECT cliente_id FROM el_lobo_recuperacao WHERE token_hash=? AND expira_em>NOW() FOR UPDATE',[hash])
        if (!cliente || !validos.length) throw falha(400,'Link inválido ou expirado. Solicite um novo email.')
        await salvar(conexao,cliente,novaSenha)
    })
}
async function alterar(id, senhaAtual, novaSenha) {
    if (!senhaValida(novaSenha)) throw falha(400,'A nova senha deve ter pelo menos 8 caracteres e até 72 bytes.')
    await store.transacao(async conexao => {
        const cliente = await bloquearCliente(conexao,id)
        if (!cliente?.senha) throw falha(400,'Sua conta usa Google. Use “Esqueci minha senha” para criar uma senha pelo email.')
        if (typeof senhaAtual !== 'string' || Buffer.byteLength(senhaAtual,'utf8')>72 || !await bcrypt.compare(senhaAtual,cliente.senha)) throw falha(400,'A senha atual não confere.')
        await salvar(conexao,cliente,novaSenha)
    })
}
module.exports = {inicializar,solicitar,redefinir,alterar,senhaValida,hashToken}
