const store = require('./registroStore')

module.exports = {
    selectColaboradores: () => store.listar('colaboradores'),
    buscarColaboradorPorEmail: async email => (await store.listar('colaboradores'))
        .find(item => item.email.toLowerCase() === email.toLowerCase())
}
