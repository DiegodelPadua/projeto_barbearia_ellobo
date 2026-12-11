const dao = require('../model/expedienteDAO')
const {dataValida, horaValida} = require('../model/disponibilidade')

const listar = async (request, response) => response.json({datasEspecificas: await dao.listar()})
const salvar = async (request, response) => {
    const data = request.params.data
    const {inicio, fim, intervalo} = request.body
    const hoje = new Date().toLocaleDateString('sv-SE', {timeZone:'America/Sao_Paulo'})
    if (!dataValida(data) || data < hoje || !horaValida(inicio) || !horaValida(fim) || inicio >= fim ||
        !['number','string'].includes(typeof intervalo) || !Number.isInteger(Number(intervalo)) || Number(intervalo) < 1 || Number(intervalo) > 1440 ||
        (request.body.trabalha !== undefined && request.body.trabalha !== true)) {
        return response.status(400).json({message:'Informe uma data a partir de hoje, início menor que fim e intervalo válido em minutos.'})
    }
    try {
        const expediente = await dao.salvar(data, {inicio, fim, intervalo:Number(intervalo)})
        return response.json({message:'Atendimento liberado somente para esta data.', expediente})
    } catch (erro) {
        if (erro.status === 409) return response.status(409).json({message:erro.message})
        throw erro
    }
}
const remover = async (request, response) => {
    if (!dataValida(request.params.data)) return response.status(400).json({message:'Data inválida.'})
    try {
        const removido = await dao.remover(request.params.data)
        return response.status(removido ? 200 : 404).json({message:removido ? 'A data voltou à configuração semanal. Os bloqueios continuam valendo.' : 'Data específica não encontrada.'})
    } catch (erro) {
        if (erro.status === 409) return response.status(409).json({message:erro.message})
        throw erro
    }
}
module.exports = require('../middlewares/assincrono')({listar, salvar, remover})
