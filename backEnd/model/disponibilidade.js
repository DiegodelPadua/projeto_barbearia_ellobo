const horarioDAO = require('./horarioDAO')
const bloqueioDAO = require('./bloqueioDAO')
const agendamentoDAO = require('./agendamentoDAO')

const dias = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const horaValida = valor => typeof valor === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor)
function dataValida(valor) {
    if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
    const data = new Date(`${valor}T12:00:00Z`)
    return Number.isFinite(data.getTime()) && data.toISOString().slice(0, 10) === valor
}
const minutos = hora => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3))

async function consultar(data, ignorarId) {
    if (!dataValida(data)) {
        const erro = new Error('Data inválida.')
        erro.status = 400
        throw erro
    }
    const diaSemana = dias[new Date(`${data}T12:00:00Z`).getUTCDay()]
    const [horarios, bloqueios, agendamentos] = await Promise.all([
        horarioDAO.selectHorarios(), bloqueioDAO.selectBloqueios(), agendamentoDAO.selectAgendamentos()
    ])
    const trabalho = horarios.find(item => item.diaSemana === diaSemana)
    const resultado = {status: true, data, diaSemana, horariosDisponiveis: []}
    if (!trabalho || trabalho.trabalha !== true) return resultado
    const intervalo = Number(trabalho.intervalo)
    if (!horaValida(trabalho.inicio) || !horaValida(trabalho.fim) || !Number.isInteger(intervalo) || intervalo < 1) return resultado

    for (let atual = minutos(trabalho.inicio); atual < minutos(trabalho.fim); atual += intervalo) {
        const horario = `${String(Math.floor(atual / 60)).padStart(2, '0')}:${String(atual % 60).padStart(2, '0')}`
        const bloqueado = bloqueios.some(item => item.data === data &&
            (item.diaInteiro === true || (horario >= item.horarioInicio && horario < item.horarioFim)))
        const reservado = agendamentos.some(item => String(item.id) !== String(ignorarId) && item.data === data &&
            item.horario === horario && item.statusAgendamento === 'confirmado')
        if (!bloqueado && !reservado) resultado.horariosDisponiveis.push(horario)
    }
    return resultado
}

module.exports = {consultar, dataValida, horaValida}
