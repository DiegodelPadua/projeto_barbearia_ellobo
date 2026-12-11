const store = require('./registroStore')

module.exports = {
    selectServicos: () => store.listar('servicos'),
    insertServico: servico => store.inserir('servicos', servico),
    updateServico: (id, alteracoes) => store.atualizar('servicos', id, alteracoes),
    deleteServico: id => store.remover('servicos', id)
}
