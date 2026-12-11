const store = require('./registroStore')
const idData = data => Number(data.replaceAll('-', ''))
const dias = ['domingo','segunda','terça','quarta','quinta','sexta','sábado']
const minutos = hora => Number(hora.slice(0,2)) * 60 + Number(hora.slice(3))

async function protegerReservas(data, trabalho, conexao) {
    const reservas = (await store.listar('agendamentos', conexao)).filter(item => item.data === data && item.statusAgendamento === 'confirmado')
    if (!reservas.length) return
    const fora = !trabalho?.trabalha || !trabalho.inicio || !trabalho.fim || reservas.some(item => {
        const duracao = Number(item.servico?.duracao) || Number(trabalho.intervalo) || 30
        return minutos(item.horario) < minutos(trabalho.inicio) || minutos(item.horario) + duracao > minutos(trabalho.fim)
    })
    if (fora) throw Object.assign(new Error('Há agendamentos confirmados fora desse expediente. Preserve os horários ou reagende os clientes primeiro.'), {status: 409})
}

async function salvar(data, campos) {
    return store.transacao(async conexao => {
        await store.travarAgenda(conexao)
        await protegerReservas(data, {...campos, trabalha:true}, conexao)
        const id = idData(data)
        const atual = await store.buscar('expedientes', id, conexao)
        if (atual) await store.atualizar('expedientes', id, campos, conexao)
        else await store.inserir('expedientes', {id, data, trabalha:true, ...campos}, conexao)
        return {id, data, trabalha:true, ...campos}
    })
}

async function remover(data) {
    return store.transacao(async conexao => {
        await store.travarAgenda(conexao)
        const id = idData(data)
        if (!await store.buscar('expedientes', id, conexao)) return false
        const diaSemana = dias[new Date(`${data}T12:00:00Z`).getUTCDay()]
        const padrao = (await store.listar('horarios', conexao)).find(item => item.diaSemana === diaSemana)
        await protegerReservas(data, padrao, conexao)
        await conexao.execute("DELETE FROM el_lobo_registros WHERE tipo = 'expedientes' AND id = ?", [id])
        return true
    })
}
module.exports = {listar: () => store.listar('expedientes'), salvar, remover}
