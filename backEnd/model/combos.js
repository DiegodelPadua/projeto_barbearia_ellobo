// IDs fora da faixa dos serviços comuns (gerados com menos de 2^48).
const definicoes = [
    {id: Number.MAX_SAFE_INTEGER - 1, nome: 'Combo Corte Simples + Barba', duracao: 40, itens: ['corte simples', 'barba']},
    {id: Number.MAX_SAFE_INTEGER - 2, nome: 'Combo Cabelo + Barba + Sobrancelha', duracao: 45, itens: ['corte simples', 'barba', 'sobrancelha']}
]
const normalizar = nome => String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase()
function montar(servicos) {
    return definicoes.flatMap(definicao => {
        const partes = definicao.itens.map(nome => servicos.find(s => normalizar(s.nome) === nome && s.tipo !== 'combo'))
        if (partes.some(s => !s || !['number','string'].includes(typeof s.preco) || String(s.preco).trim() === '' || !Number.isFinite(Number(s.preco)) || Number(s.preco) < 0)) return []
        const centavos = partes.reduce((total, s) => total + Math.round(Number(s.preco) * 100), 0)
        if (!Number.isSafeInteger(centavos)) return []
        return [{id: definicao.id, nome: definicao.nome, duracao: definicao.duracao, tipo: 'combo', preco: centavos / 100,
            componentes: partes.map(({id, nome, preco}) => ({id, nome, preco: Number(preco)}))}]
    })
}
module.exports = {montar, ehCombo: id => definicoes.some(item => item.id === Number(id))}
