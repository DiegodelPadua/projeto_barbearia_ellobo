const botaoAgendar = document.getElementById('btn-agendar')

const areaLogin = document.getElementById('area-login')
const formularioContainer = document.getElementById('formulario')

const formCadastro = document.getElementById('form-cadastro')
const formLogin = document.getElementById('form-login')
const formAgendamento = document.getElementById('form-agendamento')

const mostrarLogin = document.getElementById('mostrar-login')
const mostrarCadastro = document.getElementById('mostrar-cadastro')

const selectServico = document.getElementById('servico')
const inputData = document.getElementById('data')
const selectHorario = document.getElementById('horario')

const areaUsuarioLogado = document.getElementById('usuario-logado')
const nomeUsuario = document.getElementById('nome-usuario')
const btnSairCliente = document.getElementById('btn-sair-cliente')

const areaMeusAgendamentos = document.getElementById('meus-agendamentos')
const listaMeusAgendamentos = document.getElementById('lista-meus-agendamentos')

const areaReagendar = document.getElementById('area-reagendar')
const formReagendar = document.getElementById('form-reagendar')
const inputIdAgendamentoReagendar = document.getElementById('id-agendamento-reagendar')
const inputNovaData = document.getElementById('nova-data')
const selectNovoHorario = document.getElementById('novo-horario')
const btnCancelarReagendamento = document.getElementById('btn-cancelar-reagendamento')


const API_CLIENTES = '/clientes'
const API_SERVICOS = '/servicos'
const API_HORARIOS = '/horarios'
const API_AGENDAMENTOS = '/agendamentos'

let clienteLogado = JSON.parse(localStorage.getItem('clienteLogado'))
let tokenCliente = localStorage.getItem('tokenCliente')
let proximoServico = null
let ultimaReservaConfirmada = null
let consultaHorariosAtual = 0
let confirmandoReserva = false
const conviteOutroServico = document.getElementById('convite-outro-servico')
const avisoProximoServico = document.getElementById('aviso-proximo-servico')
const minutosHorario = valor => Number(valor.slice(0, 2)) * 60 + Number(valor.slice(3))

function mostrarProximoServico(texto) {
    avisoProximoServico.textContent = texto
    avisoProximoServico.hidden = !texto
}
function oferecerOutroServico(reserva) {
    ultimaReservaConfirmada = reserva
    if (!reserva) return
    document.getElementById('resumo-reserva-confirmada').textContent =
        `${reserva.servico.nome} · ${reserva.data.split('-').reverse().join('/')} às ${reserva.horario}`
    if (typeof conviteOutroServico.showModal === 'function') conviteOutroServico.showModal()
    else if (confirm('Bora fechar o visual? Seu horário tá garantido! Quer marcar outro serviço?')) prepararOutroServico()
}
function prepararOutroServico() {
    const reserva = ultimaReservaConfirmada
    if (!reserva) return
    if (conviteOutroServico.open) conviteOutroServico.close()
    const termino = minutosHorario(reserva.horario) + Number(reserva.servico.duracao)
    proximoServico = {data: reserva.data, termino}
    selectServico.value = ''
    selectServico.dispatchEvent(new Event('change'))
    inputData.value = [...inputData.options].some(opcao => opcao.value === reserva.data) ? reserva.data : ''
    selectHorario.innerHTML = '<option value="">Escolha o próximo serviço</option>'
    mostrarProximoServico('Bora escolher mais um cuidado! Mantivemos o dia e vamos sugerir um horário depois do primeiro serviço. Se não encaixar, você pode escolher outra data.')
    formularioContainer.scrollIntoView({behavior: 'smooth', block: 'start'})
    document.getElementById('escolher-servico')?.focus({preventScroll: true})
}
document.getElementById('adicionar-outro-servico').addEventListener('click', prepararOutroServico)
document.getElementById('finalizar-reservas').addEventListener('click', () => {
    conviteOutroServico.close()
    areaMeusAgendamentos.scrollIntoView({behavior: 'smooth', block: 'start'})
})


async function requisicaoAPI(url, opcoes = {}) {
    const resposta = await fetch(url, opcoes)
    if (resposta.status === 401 && new Headers(opcoes.headers).has('Authorization') && tokenCliente) {
        localStorage.removeItem('tokenCliente')
        localStorage.removeItem('clienteLogado')
        tokenCliente = null
        alert('Sua sessão expirou. Entre novamente.')
        location.reload()
    }
    return resposta
}


verificarClienteLogado()

// O destaque do cabeçalho usa o mesmo fluxo de cadastro/login e reserva.
document.getElementById('btn-agendar-topo').addEventListener('click', () => botaoAgendar.click())

botaoAgendar.addEventListener('click', function () {
    if (clienteLogado && tokenCliente) {
        abrirAgendamento()
    } else {
        abrirLogin()
    }
})

function verificarClienteLogado() {
    if (clienteLogado && tokenCliente) {
        nomeUsuario.textContent = `Olá, ${clienteLogado.nome}`
        areaUsuarioLogado.classList.remove('escondido')
        abrirAgendamento()
    } else {
        areaUsuarioLogado.classList.add('escondido')
    }
}

function abrirLogin() {
    areaLogin.style.display = 'flex'
    formularioContainer.style.display = 'none'

    areaLogin.scrollIntoView({
        behavior: 'smooth'
    })
}

function abrirAgendamento() {

    
    areaLogin.style.display = 'none'
    formularioContainer.style.display = 'flex'
    areaMeusAgendamentos.style.display = 'block'

    carregarDatasDisponiveis()
    configurarDataMinima()
    carregarServicos()
    carregarMeusAgendamentos()

    formularioContainer.scrollIntoView({
        behavior: 'smooth'
    })

}

mostrarLogin.addEventListener('click', function () {
    formCadastro.classList.add('escondido')
    formLogin.classList.remove('escondido')
})

mostrarCadastro.addEventListener('click', function () {
    formLogin.classList.add('escondido')
    formCadastro.classList.remove('escondido')
})

formCadastro.addEventListener('submit', async function (event) {

    console.log('BOTÃO CADASTRAR FOI CLICADO')

    event.preventDefault()

   const senha = document.getElementById('cadastro-senha').value.trim()
   const confirmarSenha = document.getElementById('cadastro-confirmar-senha').value.trim()

    if(senha !== confirmarSenha){
        alert('As senhas não conferem.')
        return
    }

    const cliente = {
        nome: document.getElementById('cadastro-nome').value.trim(),
        email: document.getElementById('cadastro-email').value.trim(),
        telefone: document.getElementById('cadastro-telefone').value.trim(),
        senha: senha
    }

    const resposta = await requisicaoAPI(`${API_CLIENTES}/cadastro`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(cliente)
    })

    const dados = await resposta.json()

    if (resposta.ok) {
        tokenCliente = dados.token
        localStorage.setItem('tokenCliente', tokenCliente)
        clienteLogado = dados.cliente

        localStorage.setItem('clienteLogado', JSON.stringify(clienteLogado))
        localStorage.setItem('tokenCliente', dados.token)

        alert('Conta criada com sucesso 💈')
        verificarClienteLogado()

    } else {
        alert(dados.message)
    }
})

formLogin.addEventListener('submit', async function (event) {
    event.preventDefault()

    const login = {
        email: document.getElementById('login-email').value.trim(),
        senha: document.getElementById('login-senha').value.trim()
    }

    const resposta = await requisicaoAPI(`${API_CLIENTES}/login`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(login)
    })

    const dados = await resposta.json()

    if (resposta.ok) {
        tokenCliente = dados.token
        localStorage.setItem('tokenCliente', tokenCliente)
        clienteLogado = dados.cliente

        localStorage.setItem('clienteLogado', JSON.stringify(clienteLogado))

        alert('Bem-Vindo meu Brother! 💈')
        verificarClienteLogado()
    } else {
        alert(dados.message)
    }
})

async function carregarServicos() {
    const resposta = await requisicaoAPI(API_SERVICOS)
    const dados = await resposta.json()

    selectServico.innerHTML = '<option value="">Selecione um serviço</option>'

    dados.servicos.forEach(function (servico) {
        const option = document.createElement('option')

        option.value = servico.id
        option.textContent = `${servico.nome} · ${Number(servico.preco).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}${servico.tipo === 'combo' ? ` · ${servico.duracao} min` : ''}`
        if (servico.tipo === 'combo') option.dataset.comboDuracao = servico.duracao

        selectServico.appendChild(option)
    })
}
async function carregarDatasDisponiveis(){
    const resposta = await requisicaoAPI(API_HORARIOS)
    const dados = await resposta.json()

    const selecionada = inputData.value
    inputData.innerHTML = '<option value="">Selecione uma data disponível</option>'
    for (const valor of dados.datasDisponiveis || []) {
        const opcao = document.createElement('option')
        opcao.value = valor
        opcao.textContent = valor.split('-').reverse().join('/')
        inputData.appendChild(opcao)
    }
    if ([...inputData.options].some(opcao => opcao.value === selecionada)) inputData.value = selecionada
    const dataReagendamento = inputNovaData.value
    inputNovaData.innerHTML = '<option value="">Selecione uma data disponível</option>'
    for (const valor of dados.datasDisponiveis || []) {
        const opcao = document.createElement('option'); opcao.value = valor; opcao.textContent = valor.split('-').reverse().join('/')
        inputNovaData.appendChild(opcao)
    }
    if ([...inputNovaData.options].some(opcao => opcao.value === dataReagendamento)) inputNovaData.value = dataReagendamento

}

async function atualizarHorariosCliente() {
    const consulta = ++consultaHorariosAtual
    const data = inputData.value
    const idServico = selectServico.value
    if (!data || !idServico) {
        selectHorario.disabled = false
        selectHorario.innerHTML = '<option value="">Escolha o serviço e a data primeiro</option>'
        return
    }
    if (data < new Date().toLocaleDateString('sv-SE', {timeZone:'America/Sao_Paulo'})) {
        inputData.value = ''
        selectHorario.innerHTML = '<option value="">Escolha uma data a partir de hoje</option>'
        return
    }
    selectHorario.disabled = true
    selectHorario.innerHTML = '<option value="">Buscando horários…</option>'
    try {
        const resposta = await requisicaoAPI(`${API_HORARIOS}/disponiveis?${new URLSearchParams({data, idServico})}`)
        if (!resposta.ok) throw new Error('Não foi possível consultar horários.')
        const dados = await resposta.json()
        if (consulta !== consultaHorariosAtual) return
        const horarios = dados.horariosDisponiveis.filter(horario => !proximoServico || data !== proximoServico.data || minutosHorario(horario) >= proximoServico.termino)
        selectHorario.innerHTML = '<option value="">Selecione um horário</option>'
        if (!horarios.length) {
            selectHorario.innerHTML = '<option value="">Nenhum horário disponível</option>'
            if (proximoServico) mostrarProximoServico('Não rolou encaixe nesse dia. Escolha outra data — seu primeiro horário continua garantido!')
            return
        }
        horarios.forEach(horario => {
            const opcao = document.createElement('option')
            opcao.value = horario
            opcao.textContent = horario
            selectHorario.appendChild(opcao)
        })
        if (proximoServico) {
            selectHorario.value = horarios[0]
            mostrarProximoServico(`Sugestão: ${horarios[0]} em ${data.split('-').reverse().join('/')}. Confira o serviço e confirme só se quiser — a primeira reserva já está garantida.`)
        }
        selectHorario.dispatchEvent(new Event('change'))
    } catch (erro) {
        if (consulta !== consultaHorariosAtual) return
        selectHorario.innerHTML = '<option value="">Não foi possível buscar. Tente novamente.</option>'
    } finally {
        if (consulta === consultaHorariosAtual) selectHorario.disabled = false
    }
}
inputData.addEventListener('change', atualizarHorariosCliente)
formAgendamento.addEventListener('reset', () => {
    const aviso = document.getElementById('aviso-combo')
    if (aviso) aviso.hidden = true
})
selectServico.addEventListener('change', () => {
    const aviso = document.getElementById('aviso-combo')
    const duracao = selectServico.selectedOptions[0]?.dataset.comboDuracao
    if (aviso) {
        aviso.hidden = !duracao
        aviso.textContent = duracao ? `Bora fechar o visual! São ${duracao} minutos seguidos. O valor é a soma dos serviços e só mostramos horários em que o combo inteiro cabe.` : ''
    }
    atualizarHorariosCliente()
})

formAgendamento.addEventListener('submit', async function (event) {
    event.preventDefault()
    if (confirmandoReserva) return
    const agendamento = {idCliente: clienteLogado.id, idServico: Number(selectServico.value), data: inputData.value, horario: selectHorario.value}
    if (!agendamento.idServico || !agendamento.data || !agendamento.horario) {
        alert('Preencha serviço, data e horário.')
        return
    }
    const botao = formAgendamento.querySelector('button[type="submit"]')
    const textoBotao = botao.textContent
    confirmandoReserva = true
    formAgendamento.inert = true
    formAgendamento.setAttribute('aria-busy', 'true')
    botao.disabled = true
    botao.textContent = 'Confirmando…'
    try {
        const resposta = await requisicaoAPI(API_AGENDAMENTOS, {method: 'POST',
            headers: {'Content-Type': 'application/json', Authorization: `Bearer ${tokenCliente}`}, body: JSON.stringify(agendamento)})
        const dados = await resposta.json()
        if (!resposta.ok) {
            alert(dados.message)
            await atualizarHorariosCliente()
            return
        }
        // Cada confirmação é independente: nenhuma reserva extra é criada sem novo envio.
        proximoServico = null
        mostrarProximoServico('')
        ++consultaHorariosAtual
        formAgendamento.reset()
        selectHorario.disabled = false
        selectHorario.innerHTML = '<option value="">Escolha uma data primeiro</option>'
        await carregarMeusAgendamentos()
        oferecerOutroServico(dados.agendamento)
    } catch (erro) {
        alert('Não deu para confirmar agora. Confira Meus Agendamentos antes de tentar novamente.')
    } finally {
        confirmandoReserva = false
        formAgendamento.inert = false
        formAgendamento.removeAttribute('aria-busy')
        botao.disabled = false
        botao.textContent = textoBotao
    }
})

async function carregarMeusAgendamentos(){
    try {
        const resposta = await requisicaoAPI(API_AGENDAMENTOS, {headers: {Authorization: `Bearer ${tokenCliente}`}})
        const dados = await resposta.json()

        listaMeusAgendamentos.innerHTML = ''

        const meusAgendamentos = dados.agendamentos.filter(function(agendamento){
            return agendamento.cliente && agendamento.cliente.id == clienteLogado.id
        })

        if(meusAgendamentos.length === 0){
            listaMeusAgendamentos.innerHTML = '<p>Você ainda não possui agendamentos.</p>'
            return
        }

        meusAgendamentos.forEach(function(agendamento){

            const item = document.createElement('div')
            item.classList.add('item-meu-agendamento')

            const nomeServico = agendamento.servico?.nome || 'Serviço não informado'
            const dataAgendamento = agendamento.data || 'Data não informada'
            const horarioAgendamento = agendamento.horario || 'Horário não informado'
            const statusAgendamento = agendamento.statusAgendamento || 'sem status'

            const confirmado = statusAgendamento === 'confirmado'
            const dataLegivel = /^\d{4}-\d{2}-\d{2}$/.test(dataAgendamento)
                ? new Date(`${dataAgendamento}T12:00:00`).toLocaleDateString('pt-BR', {day: '2-digit', month: 'short', weekday: 'short'})
                : dataAgendamento
            item.classList.toggle('agendamento-cancelado', statusAgendamento === 'cancelado')
            item.innerHTML = `
                <div class="reserva-detalhes">
                    <span class="status-agendamento ${confirmado ? 'reserva-confirmada' : 'reserva-inativa'}">
                        ${confirmado ? 'Tá marcado!' : statusAgendamento === 'cancelado' ? 'Foi cancelado' : 'Em análise'}
                    </span>
                    <strong>${escaparHTML(nomeServico)}</strong>
                    <div class="reserva-quando">
                        <span>📅 ${escaparHTML(dataLegivel)}</span>
                        <span>🕒 ${escaparHTML(horarioAgendamento)}</span>
                    </div>
                    <p class="reserva-recado">${confirmado ? 'Seu estilo já tem hora marcada. Te esperamos!' : 'Quando quiser, é só marcar de novo.'}</p>
                </div>
                ${confirmado ? `
                    <div class="reserva-acoes">
                        <button class="btn-remarcar" aria-label="Reagendar ${escaparHTML(nomeServico)}" onclick="abrirReagendamento(${agendamento.id})">
                            <span>Bora remarcar?</span><small>Trocar data/horário</small>
                        </button>
                        <button class="btn-cancelar-reserva" aria-label="Cancelar ${escaparHTML(nomeServico)}" onclick="cancelarMeuAgendamento(${agendamento.id})">
                            <span>Vai Ramelar?</span><small>Cancelar agendamento</small>
                        </button>
                    </div>` : ''}
            `

            listaMeusAgendamentos.appendChild(item)
        })

    } catch(error){
        console.log(error)
        alert('Erro ao carregar seus agendamentos.')
    }
}

// Mesmo fluxo de sessão e agenda para login tradicional e Google.
window.addEventListener('cliente-autenticado-google', event => {
    tokenCliente = event.detail.token
    clienteLogado = event.detail.cliente
    localStorage.setItem('tokenCliente', tokenCliente)
    localStorage.setItem('clienteLogado', JSON.stringify(clienteLogado))
    verificarClienteLogado()
})

btnSairCliente.addEventListener('click', function () {
    window.google?.accounts?.id?.disableAutoSelect()

    localStorage.removeItem('clienteLogado')
    localStorage.removeItem('tokenCliente')

    clienteLogado = null
    tokenCliente = null

    location.reload()
})
window.cancelarMeuAgendamento = async function(id){
    const confirmar = confirm('Vai ramelar mesmo? Seu agendamento será cancelado e o horário ficará livre para outra pessoa.')

    if(!confirmar){
        return
    }

    try {
        const resposta = await requisicaoAPI(`${API_AGENDAMENTOS}/${id}/cancelar`, {
            method: 'PUT',
            headers: {Authorization: `Bearer ${tokenCliente}`}
        })

        const dados = await resposta.json()

        if(resposta.ok){
            alert('Agendamento cancelado com sucesso.')
            carregarMeusAgendamentos()

            if(inputData.value){
                inputData.dispatchEvent(new Event('change'))
            }

        }else{
            alert(dados.message)
        }

    } catch(error){
        alert('Erro ao cancelar agendamento.')
        console.log(error)
    }
}
window.abrirReagendamento = function(id){
    carregarDatasDisponiveis()
    inputIdAgendamentoReagendar.value = id

    areaReagendar.style.display = 'flex'

    areaReagendar.scrollIntoView({
        behavior: 'smooth'
    })
}

btnCancelarReagendamento.addEventListener('click', function(){
    areaReagendar.style.display = 'none'
    formReagendar.reset()
    selectNovoHorario.innerHTML = '<option value="">Escolha uma nova data primeiro</option>'
})

inputNovaData.addEventListener('change', async function(){
    const dataSelecionada = inputNovaData.value
    const hoje = new Date().toLocaleDateString('sv-SE')

    if(dataSelecionada < hoje){
        alert('Não é possível reagendar para uma data anterior ao dia atual.')
        inputNovaData.value = ''
        selectNovoHorario.innerHTML = '<option value="">Escolha uma nova data primeiro</option>'
        return
    }

    if(!dataSelecionada){
        return
    }

    const resposta = await requisicaoAPI(`${API_HORARIOS}/disponiveis?${new URLSearchParams({data: dataSelecionada, idAgendamento: inputIdAgendamentoReagendar.value})}`, {headers: {Authorization: `Bearer ${tokenCliente}`}})
    const dados = await resposta.json()

    selectNovoHorario.innerHTML = ''

    if(dados.horariosDisponiveis.length === 0){
        selectNovoHorario.innerHTML = '<option value="">Nenhum horário disponível</option>'
        return
    }

    selectNovoHorario.innerHTML = '<option value="">Selecione um horário</option>'

    dados.horariosDisponiveis.forEach(function(horario){
        const option = document.createElement('option')

        option.value = horario
        option.textContent = horario

        selectNovoHorario.appendChild(option)
    })
})

formReagendar.addEventListener('submit', async function(event){
    event.preventDefault()

    const idAgendamento = inputIdAgendamentoReagendar.value

    const dadosReagendamento = {
        data: inputNovaData.value,
        horario: selectNovoHorario.value
    }

    if(!idAgendamento){
        alert('Agendamento não encontrado para reagendar.')
        return
    }

    if(!dadosReagendamento.data || !dadosReagendamento.horario){
        alert('Escolha a nova data e o novo horário.')
        return
    }

    try{
        const resposta = await requisicaoAPI(`${API_AGENDAMENTOS}/${idAgendamento}/reagendar`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${tokenCliente}`
            },
            body: JSON.stringify(dadosReagendamento)
        })

        const dados = await resposta.json()

        if(resposta.ok){
            alert('Agendamento reagendado com sucesso.')

            areaReagendar.style.display = 'none'
            formReagendar.reset()

            selectNovoHorario.innerHTML = `
                <option value="">
                    Escolha uma nova data primeiro
                </option>
            `

            await carregarMeusAgendamentos()

            if(inputData.value){
                inputData.dispatchEvent(new Event('change'))
            }

        }else{
            alert(dados.message)
        }

    }catch(error){
        alert('Erro ao confirmar reagendamento.')
        console.log(error)
    }

})
function configurarDataMinima(){
    const hoje = new Date().toLocaleDateString('sv-SE')

    inputData.min = hoje
    if (inputNovaData.tagName === 'INPUT') inputNovaData.min = hoje
}
