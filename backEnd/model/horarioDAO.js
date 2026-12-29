const store = require('./registroStore')

module.exports = {
    selectHorarios: () => store.listar('horarios'),
    buscarHorarioPorId: id => store.buscar('horarios', id),
    updateHorario: (id, alteracoes) => store.atualizar('horarios', id, alteracoes)
}
