const store = require('./registroStore')
const clientes = require('./clienteDAO')
const bcrypt = require('bcrypt')

async function inicializar() {
    await store.pool.query(`CREATE TABLE IF NOT EXISTS el_lobo_google (
        google_sub VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
        cliente_id BIGINT UNSIGNED NOT NULL UNIQUE
    ) ENGINE=InnoDB`)
    await store.pool.execute("INSERT IGNORE INTO el_lobo_meta (chave, valor) VALUES ('google-login-v1', 'trava')")
}

async function entrar(identidade, dados) {
    return store.transacao(async conexao => {
        // Serializa a vinculação entre instâncias e preserva a mesma conta em logins simultâneos.
        await conexao.execute("SELECT valor FROM el_lobo_meta WHERE chave = 'google-login-v1' FOR UPDATE")
        const [vinculos] = await conexao.execute('SELECT cliente_id FROM el_lobo_google WHERE google_sub = ?', [identidade.sub])
        if (vinculos.length) {
            const cliente = await store.buscar('clientes', Number(vinculos[0].cliente_id), conexao)
            if (!cliente) throw new Error('Vínculo Google sem cliente.')
            return {cliente}
        }
        let cliente = await clientes.buscarClientePorEmail(identidade.email, conexao)
        if (cliente) {
            const [existente] = await conexao.execute('SELECT google_sub FROM el_lobo_google WHERE cliente_id = ?', [cliente.id])
            if (existente.length) return {etapa: 'outra-conta', message: 'Este cadastro já está vinculado a outra conta Google. Entre com a conta original ou com sua senha.'}
            // Email de cadastro antigo não era verificado: exigir a senha evita vinculação automática insegura.
            if (typeof dados.senha !== 'string' || !dados.senha) return {etapa: 'vincular', message: cliente.senha ? 'Você já tem cadastro! Confirme sua senha do EL LOBO uma vez para conectar o Google.' : 'Seu cadastro foi feito pela equipe. Use Esqueci minha senha para definir sua senha pelo email antes de conectar o Google.'}
            if (dados.senha.length > 72 || !cliente.senha || !await bcrypt.compare(dados.senha, cliente.senha)) {
                return {etapa: 'vincular', senhaInvalida: true, message: 'Senha do EL LOBO incorreta. Tente novamente ou use o login com email.'}
            }
        } else {
            if (!dados.telefone) return {etapa: 'telefone', message: 'Falta só seu WhatsApp! Usaremos para falar sobre seus horários.'}
            cliente = {id: require('../config/id')(), nome: identidade.nome || identidade.email.split('@')[0],
                email: identidade.email, telefone: dados.telefone, dataCadastro: new Date().toISOString()}
            // Conta Google não recebe senha fictícia e não permite login com senha ausente.
            await store.inserir('clientes', cliente, conexao)
        }
        await conexao.execute('INSERT INTO el_lobo_google (google_sub, cliente_id) VALUES (?, ?)', [identidade.sub, cliente.id])
        return {cliente}
    })
}
module.exports = {inicializar, entrar}
