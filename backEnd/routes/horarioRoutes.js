const express = require('express')
const router = express.Router()

const autenticacao = require('../middlewares/autenticacao')

const horarioController = require('../controller/horarioController')

router.get('/', horarioController.listarHorarios)

router.get(
    '/disponiveis',
    (request, response, next) => (request.query.idAgendamento || request.headers.authorization) ? autenticacao.validarToken(request, response, next) : next(),
    horarioController.listarHorariosDisponiveis
)

router.put(
    '/:id',
    autenticacao.validarTokenAdmin,
    horarioController.atualizarHorario
)

module.exports = router