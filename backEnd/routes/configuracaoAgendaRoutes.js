const router = require('express').Router()
const janela = require('../model/janelaAgenda')
router.use(require('../middlewares/autenticacao').validarTokenAdmin)
router.get('/', (request, response, next) => janela.obter().then(janelaAgendamento => response.json({janelaAgendamento})).catch(next))
router.put('/', async (request, response, next) => {
    const semanas = request.body.semanas
    if (!Number.isInteger(semanas) || semanas < 1 || semanas > 12) return response.status(400).json({message:'Escolha de 1 a 12 semanas, contando a semana atual.'})
    try {
        return response.json({message:'Prazo atualizado. Datas específicas continuam liberadas e reservas existentes foram mantidas.', janelaAgendamento:await janela.salvar(semanas)})
    } catch (erro) {next(erro)}
})
module.exports = router
