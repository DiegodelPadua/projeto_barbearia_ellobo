// Utilitários do painel sem acesso à rede ou a dados de sessão.
function textoParaBusca(valor) {
    return String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ')
}

function clienteCorrespondeBusca(cliente, busca) {
    const termo = textoParaBusca(busca)
    if (!termo) return true
    if (textoParaBusca(cliente.nome).includes(termo)) return true
    const numeros = termo.replace(/\D/g, '')
    return /^[\d\s()+.-]+$/.test(termo) && numeros.length > 0 &&
        String(cliente.telefone ?? '').replace(/\D/g, '').includes(numeros)
}

function telefoneParaWhatsApp(valor) {
    const texto = String(valor ?? '').trim()
    if (!/^[+\d\s().-]+$/.test(texto)) return null
    const numeros = texto.replace(/\D/g, '')
    // Números nacionais com DDD recebem +55; internacionais precisam indicar o +.
    if (texto.startsWith('+')) return /^[1-9]\d{7,14}$/.test(numeros) ? numeros : null
    if (/^55[1-9]\d{9,10}$/.test(numeros)) return numeros
    if (/^[1-9]\d{9,10}$/.test(numeros)) return `55${numeros}`
    return null
}

function urlWhatsAppAgendamento(agendamento) {
    const numero = telefoneParaWhatsApp(agendamento.cliente?.telefone)
    if (!numero) return null
    const data = /^\d{4}-\d{2}-\d{2}$/.test(agendamento.data) ? agendamento.data.split('-').reverse().join('/') : agendamento.data
    const mensagem = `Olá, ${agendamento.cliente.nome}! Aqui é da Barbearia EL LOBO. Sobre seu agendamento de ${agendamento.servico?.nome || 'serviço'} em ${data} às ${agendamento.horario}.`
    const url = new URL(`https://wa.me/${numero}`)
    url.searchParams.set('text', mensagem)
    return url.href
}
