const store = require('./registroStore')

module.exports = {
    selectBloqueios: () => store.listar('bloqueios'),
    insertBloqueio: bloqueio => store.inserir('bloqueios', bloqueio),
    deleteBloqueio: id => store.remover('bloqueios', id)
}
