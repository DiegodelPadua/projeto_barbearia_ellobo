const horarioDAO = require('../model/horarioDAO')
const bloqueioDAO = require('../model/bloqueioDAO')
const agendamentoDAO = require('../model/agendamentoDAO')

const listarHorarios = async function (request, response) {
    const horarios = await horarioDAO.selectHorarios()

    return response.status(200).json({
        status: true,
        quantidade: horarios.length,
        horarios,
        datasEspecificas: (await require('../model/registroStore').listar('expedientes'))
            .filter(item => item.data >= new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Sao_Paulo'}))
            .map(({data, inicio, fim, intervalo, trabalha}) => ({data, inicio, fim, intervalo, trabalha}))
    })
}

const atualizarHorario = async function (request, response) {
    const id = request.params.id
    const { inicio, fim, intervalo, trabalha } = request.body

    if (
        inicio === undefined &&
        fim === undefined &&
        intervalo === undefined &&
        trabalha === undefined
    ) {
        return response.status(400).json({
            status: false,
            message: 'Informe ao menos um campo para atualizar.'
        })
    }

    const {horaValida} = require('../model/disponibilidade')
    if ((inicio !== undefined && !(trabalha === false && inicio === null) && !horaValida(inicio)) || (fim !== undefined && !(trabalha === false && fim === null) && !horaValida(fim)) ||
        (intervalo !== undefined && (!Number.isInteger(Number(intervalo)) || Number(intervalo) < 1 || Number(intervalo) > 1440)) ||
        (trabalha !== undefined && typeof trabalha !== 'boolean')) {
        return response.status(400).json({message: 'Configuração de horário inválida.'})
    }

    const horarioAtualizado = {}

    if (inicio !== undefined) horarioAtualizado.inicio = inicio
    if (fim !== undefined) horarioAtualizado.fim = fim
    if (intervalo !== undefined) horarioAtualizado.intervalo = intervalo
    if (trabalha !== undefined) horarioAtualizado.trabalha = trabalha

    const resultado = await horarioDAO.updateHorario(id, horarioAtualizado)

    if (resultado) {
        return response.status(200).json({
            status: true,
            message: 'Horário atualizado com sucesso.'
        })
    }

    return response.status(404).json({
        status: false,
        message: 'Horário não encontrado.'
    })
}

const listarHorariosDisponiveis = async function (request, response) {
    const opcoes = {idServico: request.query.idServico}
    let ignorarId
    if (request.query.idAgendamento) {
        const registro = await require('../model/registroStore').buscar('agendamentos', request.query.idAgendamento)
        if (!registro || (request.usuario.tipo !== 'admin' && String(registro.cliente.id) !== String(request.usuario.id))) {
            return response.status(404).json({message: 'Agendamento não encontrado.'})
        }
        ignorarId = registro.id
        opcoes.idServico = undefined
        opcoes.duracao = registro.servico?.duracao
    }
    return response.status(200).json(await require('../model/disponibilidade').consultar(request.query.data, ignorarId, opcoes))
}

module.exports = require('../middlewares/assincrono')({
    listarHorarios,
    atualizarHorario,
    listarHorariosDisponiveis
})
