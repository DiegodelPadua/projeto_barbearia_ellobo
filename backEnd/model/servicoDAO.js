const store = require('./registroStore')
const combos = require('./combos')
async function selectServicos(conexao = store.pool) {
    const servicos = await store.listar('servicos', conexao)
    return [...servicos, ...combos.montar(servicos)]
}
async function buscarServico(id, conexao = store.pool) {
    if (!combos.ehCombo(id)) return store.buscar('servicos', id, conexao)
    return (await selectServicos(conexao)).find(s => s.id === Number(id))
}
module.exports = {
    selectServicos,
    buscarServico,
    insertServico: servico => store.inserir('servicos', servico),
    updateServico: (id, alteracoes) => store.atualizar('servicos', id, alteracoes),
    deleteServico: id => store.remover('servicos', id)
}
