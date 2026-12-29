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
    insertAgendamento: (registro, opcoes = {}) => gravar(() => store.transacao(async conexao => {
        await store.travarAgenda(conexao)
        const servico = await require('./servicoDAO').buscarServico(registro.servico.id, conexao)
        if (!servico || !require('./disponibilidade').duracaoValida(servico.duracao)) return 'conflito'
        const livre = await require('./disponibilidade').consultar(registro.data, undefined, {duracao: servico.duracao, conexao, ignorarJanela:opcoes.ignorarJanela === true})
        if (!livre.horariosDisponiveis.includes(registro.horario)) return 'conflito'
        registro.servico = {id: servico.id, nome: servico.nome, preco: servico.preco, duracao: Number(servico.duracao)}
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
    reagendarAgendamento: (id, data, horario, opcoes = {}) => gravar(() => store.transacao(async conexao => {
        await store.travarAgenda(conexao)
        const registro = await store.buscar('agendamentos', id, conexao)
        if (!registro) return false
        const livre = await require('./disponibilidade').consultar(data, id, {duracao: registro.servico?.duracao, conexao, ignorarJanela:opcoes.ignorarJanela === true})
        if (!livre.horariosDisponiveis.includes(horario)) return 'conflito'
        return store.atualizar('agendamentos', id, {data, horario, statusAgendamento: 'confirmado'}, conexao)
    })),
    deletarAgendamento: id => store.remover('agendamentos', id)
}
