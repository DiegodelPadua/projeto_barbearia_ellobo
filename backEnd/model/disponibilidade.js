const dias = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const horaValida = valor => typeof valor === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor)
const duracaoValida = valor => Number.isInteger(Number(valor)) && Number(valor) > 0 && Number(valor) <= 1440
function dataValida(valor) {
    if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
    const data = new Date(`${valor}T12:00:00Z`)
    return Number.isFinite(data.getTime()) && data.toISOString().slice(0, 10) === valor
}
const minutos = hora => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3))
const formatarHora = valor => `${String(Math.floor(valor / 60)).padStart(2, '0')}:${String(valor % 60).padStart(2, '0')}`
const sobrepoe = (inicio, fim, outroInicio, outroFim) => inicio < outroFim && outroInicio < fim

function calcular(data, horarios, bloqueios, agendamentos, duracao, ignorarId, datasEspecificas = []) {
    const diaSemana = dias[new Date(`${data}T12:00:00Z`).getUTCDay()]
    const trabalho = datasEspecificas.find(item => item.data === data) || horarios.find(item => item.diaSemana === diaSemana)
    const resultado = {status: true, data, diaSemana, horariosDisponiveis: []}
    if (!trabalho || trabalho.trabalha !== true) return resultado
    const intervalo = Number(trabalho.intervalo)
    if (!horaValida(trabalho.inicio) || !horaValida(trabalho.fim) || !duracaoValida(intervalo)) return resultado
    const tempo = duracao === undefined ? intervalo : Number(duracao)
    if (!duracaoValida(tempo)) return resultado
    const inicio = minutos(trabalho.inicio), fim = minutos(trabalho.fim)
    const reservas = agendamentos.filter(item => String(item.id) !== String(ignorarId) && item.data === data &&
        item.statusAgendamento === 'confirmado' && horaValida(item.horario))
        .map(item => ({inicio: minutos(item.horario), fim: minutos(item.horario) +
            (duracaoValida(item.servico?.duracao) ? Number(item.servico.duracao) : intervalo)}))
    const bloqueiosDia = bloqueios.filter(item => item.data === data)
    if (bloqueiosDia.some(item => item.diaInteiro === true)) return resultado
    const candidatos = new Set()
    for (let atual = inicio; atual < fim; atual += intervalo) candidatos.add(atual)
    // Encaixes também podem começar exatamente quando termina um serviço de 35/45 min.
    reservas.forEach(item => {if (item.fim >= inicio && item.fim < fim) candidatos.add(item.fim)})
    for (const atual of [...candidatos].sort((a, b) => a - b)) {
        const termina = atual + tempo
        if (termina > fim) continue
        const bloqueado = bloqueiosDia.some(item => horaValida(item.horarioInicio) && horaValida(item.horarioFim) &&
            sobrepoe(atual, termina, minutos(item.horarioInicio), minutos(item.horarioFim)))
        const reservado = reservas.some(item => sobrepoe(atual, termina, item.inicio, item.fim))
        if (!bloqueado && !reservado) resultado.horariosDisponiveis.push(formatarHora(atual))
    }
    return resultado
}

async function consultar(data, ignorarId, opcoes = {}) {
    const store = require('./registroStore')
    if (!dataValida(data)) throw Object.assign(new Error('Data inválida.'), {status: 400})
    const conexao = opcoes.conexao || store.pool
    let duracao = opcoes.duracao
    if (opcoes.idServico !== undefined) {
        if (!Number.isSafeInteger(Number(opcoes.idServico)) || Number(opcoes.idServico) < 1) throw Object.assign(new Error('Serviço inválido.'), {status: 400})
        const servico = await require('./servicoDAO').buscarServico(opcoes.idServico, conexao)
        if (!servico) throw Object.assign(new Error('Serviço não encontrado.'), {status: 404})
        if (!duracaoValida(servico.duracao)) throw Object.assign(new Error('Duração inválida.'), {status: 400})
        duracao = servico.duracao
    }
    const [horarios, bloqueios, agendamentos, datasEspecificas] = await Promise.all([
        store.listar('horarios', conexao), store.listar('bloqueios', conexao), store.listar('agendamentos', conexao), store.listar('expedientes', conexao)
    ])
    const janela = require('./janelaAgenda')
    if (!janela.permite(data, await janela.obter(conexao), datasEspecificas, opcoes.ignorarJanela === true)) {
        return {status:true, data, diaSemana:dias[new Date(`${data}T12:00:00Z`).getUTCDay()], horariosDisponiveis:[]}
    }
    return calcular(data, horarios, bloqueios, agendamentos, duracao, ignorarId, datasEspecificas)
}
module.exports = {consultar, calcular, dataValida, horaValida, duracaoValida}
