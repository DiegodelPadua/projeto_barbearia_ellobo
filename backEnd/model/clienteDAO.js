const store = require('./registroStore')

const buscarClientePorEmail = async (email, conexao = store.pool) => {
    const [linhas] = await conexao.execute(
        'SELECT conteudo FROM el_lobo_registros WHERE tipo = ? AND email_cliente = ?',
        ['clientes', email.trim().toLowerCase()]
    )
    if (!linhas[0]) return undefined
    return typeof linhas[0].conteudo === 'string' ? JSON.parse(linhas[0].conteudo) : linhas[0].conteudo
}

const insertCliente = async cliente => {
    try {
        return await store.inserir('clientes', cliente)
    } catch (erro) {
        if (erro.code === 'ER_DUP_ENTRY') return 'duplicado'
        throw erro
    }
}

module.exports = {selectClientes: () => store.listar('clientes'), insertCliente, buscarClientePorEmail}
