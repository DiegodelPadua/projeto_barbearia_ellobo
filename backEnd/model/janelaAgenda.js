const dias = ['domingo','segunda','terça','quarta','quinta','sexta','sábado']
function calcular(semanas = 1, agora = new Date()) {
    const hoje = agora.toLocaleDateString('sv-SE', {timeZone:'America/Sao_Paulo'})
    const inicio = new Date(`${hoje}T12:00:00Z`)
    inicio.setUTCDate(inicio.getUTCDate() - (inicio.getUTCDay() + 6) % 7)
    const fim = new Date(inicio)
    fim.setUTCDate(fim.getUTCDate() + semanas * 7 - 1)
    return {semanas, hoje, inicioSemana:inicio.toISOString().slice(0,10), ultimaData:fim.toISOString().slice(0,10), fusoHorario:'America/Sao_Paulo'}
}
function permite(data, janela, datasEspecificas, ignorar = false) {
    if (ignorar) return true // Exclusivamente para contexto administrativo já autenticado.
    return data >= janela.hoje && (data <= janela.ultimaData || datasEspecificas.some(item => item.data === data && item.trabalha === true))
}
function listarDatas(horarios, datasEspecificas, janela) {
    const datas = new Set()
    const atual = new Date(`${janela.hoje}T12:00:00Z`)
    while (atual.toISOString().slice(0,10) <= janela.ultimaData) {
        const data = atual.toISOString().slice(0,10)
        const trabalho = datasEspecificas.find(item => item.data === data) || horarios.find(item => item.diaSemana === dias[atual.getUTCDay()])
        if (trabalho?.trabalha === true) datas.add(data)
        atual.setUTCDate(atual.getUTCDate() + 1)
    }
    datasEspecificas.forEach(item => {if (item.trabalha === true && item.data >= janela.hoje) datas.add(item.data)})
    return [...datas].sort()
}
async function obter(conexao) {
    const store = require('./registroStore')
    const [linhas] = await (conexao || store.pool).execute("SELECT valor FROM el_lobo_meta WHERE chave = 'janela-semanas'")
    const valor = Number(linhas[0]?.valor || 1)
    return calcular(Number.isInteger(valor) && valor >= 1 && valor <= 12 ? valor : 1)
}
async function salvar(semanas) {
    const store = require('./registroStore')
    await store.transacao(async conexao => {
        await store.travarAgenda(conexao)
        await conexao.execute("INSERT INTO el_lobo_meta (chave, valor) VALUES ('janela-semanas', ?) ON DUPLICATE KEY UPDATE valor = ?", [String(semanas),String(semanas)])
    })
    return obter()
}
module.exports = {calcular, permite, listarDatas, obter, salvar}
