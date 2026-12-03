const store = require('./registroStore')

// O índice único no MySQL é a autoridade final contra dupla reserva.
async function gravar(acao) {
    try { return await acao() }
    catch (erro) {
        if (erro.code === 'ER_DUP_ENTRY') return 'conflito'
        throw erro
    }
}

module.exports = {
    selectAgendamentos: () => store.listar('agendamentos'),
    insertAgendamento: registro => gravar(() => store.transacao(async conexao => {
        await store.inserir('agendamentos', registro, conexao)
        await require('../services/avisosEmail').enfileirar(conexao, registro)
        return true
    })),
    buscarAgendamentoPorDataHorario: async (data, horario) => {
        const [linhas] = await store.pool.execute(
            'SELECT conteudo FROM el_lobo_registros WHERE tipo = ? AND reserva_confirmada = ?',
            ['agendamentos', `${data} ${horario}`]
        )
        if (!linhas[0]) return undefined
        return typeof linhas[0].conteudo === 'string' ? JSON.parse(linhas[0].conteudo) : linhas[0].conteudo
    },
    cancelarAgendamento: id => store.atualizar('agendamentos', id, {statusAgendamento: 'cancelado'}),
    reagendarAgendamento: (id, data, horario) => gravar(() => store.atualizar('agendamentos', id,
        {data, horario, statusAgendamento: 'confirmado'})),
    deletarAgendamento: id => store.remover('agendamentos', id)
}
