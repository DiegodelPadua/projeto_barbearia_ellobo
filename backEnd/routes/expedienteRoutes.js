const router = require('express').Router()
const controller = require('../controller/expedienteController')
router.use(require('../middlewares/autenticacao').validarTokenAdmin)
router.get('/', controller.listar)
router.put('/:data', controller.salvar)
router.delete('/:data', controller.remover)
module.exports = router
