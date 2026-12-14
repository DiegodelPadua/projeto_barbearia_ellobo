document.addEventListener('DOMContentLoaded', function(){

    const formLoginAdmin = document.getElementById('form-login-admin')
    const areaLoginAdmin = document.getElementById('area-login-admin')
    const painelAdmin = document.getElementById('painel-admin')
    const btnSair = document.getElementById('btn-sair')

    const btnGerenciarServicos = document.getElementById('btn-gerenciar-servicos')
    const secaoServicos = document.getElementById('secao-servicos')
    const formServico = document.getElementById('form-servico')
    const listaServicos = document.getElementById('lista-servicos')

    const btnGerenciarHorarios = document.getElementById('btn-gerenciar-horarios')
    const secaoHorarios = document.getElementById('secao-horarios')
    const listaHorarios = document.getElementById('lista-horarios')

    const btnGerenciarBloqueios = document.getElementById('btn-gerenciar-bloqueios')
    const secaoBloqueios = document.getElementById('secao-bloqueios')
    const formBloqueio = document.getElementById('form-bloqueio')
    const listaBloqueios = document.getElementById('lista-bloqueios')
    const selectDiaInteiro = document.getElementById('bloqueio-dia-inteiro')
    const inputHorarioBloqueioInicio = document.getElementById('bloqueio-horario-inicio')
    const inputHorarioBloqueioFim = document.getElementById('bloqueio-horario-fim')

    const btnClientes = document.getElementById('btn-clientes')
    const secaoClientes = document.getElementById('secao-clientes')
    const listaClientes = document.getElementById('lista-clientes')

    const btnVerAgendamentos = document.getElementById('btn-ver-agendamentos')
    const secaoAgendamentos = document.getElementById('secao-agendamentos')
    const listaAgendamentos = document.getElementById('lista-agendamentos')

    const faturamentoSemana = document.getElementById('faturamento-semana')
    const faturamentoMes = document.getElementById('faturamento-mes')
    const totalConfirmados = document.getElementById('total-confirmados')
    const servicoMaisVendido = document.getElementById('servico-mais-vendido')
    const clienteMaisFrequente = document.getElementById('cliente-mais-frequente')
    
    const btnBuscarAgendamentos = document.getElementById('btn-buscar-agendamentos')
    const inputDataAgendamentoAdmin = document.getElementById('data-agendamento-admin')
    const tabelaAgendamentos = document.getElementById('tabela-agendamentos')

    const totalAgendamentosHoje = document.getElementById('total-agendamentos-hoje')
    const totalClientes = document.getElementById('total-clientes')
    const faturamentoHoje = document.getElementById('faturamento-hoje')
    const proximoAtendimento = document.getElementById('proximo-atendimento')

    const btnAgendaMes = document.getElementById('btn-agenda-mes')
    const secaoAgendaMes = document.getElementById('secao-agenda-mes')
    const calendarioAdmin = document.getElementById('calendario-admin')

    const API_COLABORADORES = '/colaboradores'
    const API_SERVICOS = '/servicos'
    const API_HORARIOS = '/horarios'
    const API_BLOQUEIOS = '/bloqueios'
    const API_AGENDAMENTOS = '/agendamentos'
    const API_CLIENTES = '/clientes'


    let colaboradorLogado = JSON.parse(localStorage.getItem('colaboradorLogado'))
    let tokenAdmin = localStorage.getItem('tokenAdmin')

async function requisicaoAPI(url, opcoes = {}) {
    const resposta = await fetch(url, opcoes)
    if (resposta.status === 401 && new Headers(opcoes.headers).has('Authorization') && tokenAdmin) {
        localStorage.removeItem('tokenAdmin')
        localStorage.removeItem('colaboradorLogado')
        tokenAdmin = null
        alert('Sua sessão expirou. Entre novamente.')
        location.reload()
    }
    return resposta
}

    

    if (colaboradorLogado && tokenAdmin) {
        abrirPainel()
    }

    formLoginAdmin.addEventListener('submit', async function(event){
        event.preventDefault()

        const login = {
            email: document.getElementById('admin-email').value.trim(),
            senha: document.getElementById('admin-senha').value.trim()
        }

        try {
            const resposta = await requisicaoAPI(`${API_COLABORADORES}/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(login)
            })

            const dados = await resposta.json()

            if (resposta.ok) {
                 colaboradorLogado = dados.colaborador
                 tokenAdmin = dados.token
                localStorage.setItem('colaboradorLogado', JSON.stringify(dados.colaborador))
                localStorage.setItem('tokenAdmin', dados.token)
                alert(`Bem-vindo, ${dados.colaborador.nome}`)
                abrirPainel()
            } else {
                alert(dados.message)
            }

        } catch (error) {
            alert('Erro ao conectar com a API de colaboradores.')
            console.log(error)
        }
    })

    btnSair.addEventListener('click', function(){
        localStorage.removeItem('colaboradorLogado')
        localStorage.removeItem('tokenAdmin')
        location.reload()
    })

    const btnCurso = document.getElementById('btn-curso')
    const secaoCurso = document.getElementById('secao-curso')

    // Apenas uma seção aberta por vez; aria-expanded também acompanha o estado visual.
    const secoes = [
        [secaoClientes, btnClientes], [secaoServicos, btnGerenciarServicos],
        [secaoHorarios, btnGerenciarHorarios], [secaoBloqueios, btnGerenciarBloqueios],
        [secaoAgendamentos, btnVerAgendamentos], [secaoAgendaMes, btnAgendaMes], [secaoCurso, btnCurso]
    ]
    secoes.forEach(([secao, botao]) => {
        botao.setAttribute('aria-controls', secao.id)
        botao.setAttribute('aria-expanded', 'false')
    })
    function alternarSecao(secaoAlvo) {
        const abrir = secaoAlvo.classList.contains('escondido')
        secoes.forEach(([secao, botao]) => {
            const ativa = abrir && secao === secaoAlvo
            secao.classList.toggle('escondido', !ativa)
            botao.setAttribute('aria-expanded', String(ativa))
            botao.closest('.admin-card').classList.toggle('is-active', ativa)
        })
        if (abrir) {
            secaoAlvo.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'})
        }
    }

    const buscaClientes = document.getElementById('busca-clientes')
    const limparBuscaClientes = document.getElementById('limpar-busca-clientes')
    const resultadoBuscaClientes = document.getElementById('resultado-busca-clientes')
    let clientesCarregados = []
    let agendamentosClientes = []
    const detalhesExclusao = {servicos: new Map(), bloqueios: new Map(), agendamentos: new Map()}

    buscaClientes.addEventListener('input', renderizarClientes)
    limparBuscaClientes.addEventListener('click', () => {
        buscaClientes.value = ''
        renderizarClientes()
        buscaClientes.focus()
    })

    function confirmarExclusao(tipo, id) {
        const detalhes = detalhesExclusao[tipo].get(String(id))
        const mensagens = {
            servicos: ['Excluir este serviço?', 'O serviço deixará de ser oferecido para novas reservas.'],
            bloqueios: ['Excluir este bloqueio?', 'Os horários bloqueados poderão voltar a ficar disponíveis.'],
            agendamentos: ['Remover este agendamento definitivamente?', 'O registro será apagado do histórico e dos relatórios.']
        }
        const [titulo, aviso] = mensagens[tipo]
        return confirm([titulo, detalhes, aviso, 'Esta ação não pode ser desfeita.'].filter(Boolean).join('\n\n'))
    }

    const formExpediente = document.getElementById('form-expediente')
    const dataExpediente = document.getElementById('expediente-data')
    const inicioExpediente = document.getElementById('expediente-inicio')
    const fimExpediente = document.getElementById('expediente-fim')
    const intervaloExpediente = document.getElementById('expediente-intervalo')
    const listaExpedientes = document.getElementById('lista-expedientes')
    const mensagemExpediente = document.getElementById('mensagem-expediente')
    const mesAgenda = document.getElementById('mes-agenda')
    const API_EXPEDIENTES = '/expedientes'
    let horariosPadrao = []
    let expedientesCarregados = []
    dataExpediente.min = new Date().toLocaleDateString('sv-SE', {timeZone:'America/Sao_Paulo'})
    mesAgenda.value = new Date().toLocaleDateString('sv-SE').slice(0, 7)
    mesAgenda.addEventListener('change', () => {if (/^\d{4}-\d{2}$/.test(mesAgenda.value)) carregarAgendaMes()})

    function preencherExpediente(data) {
        const nomes = ['domingo','segunda','terça','quarta','quinta','sexta','sábado']
        const dia = nomes[new Date(`${data}T12:00:00Z`).getUTCDay()]
        const base = expedientesCarregados.find(item => item.data === data) || horariosPadrao.find(item => item.diaSemana === dia)
        inicioExpediente.value = base?.inicio || '09:00'
        fimExpediente.value = base?.fim || '18:00'
        intervaloExpediente.value = base?.intervalo || 30
        mensagemExpediente.textContent = ''
    }
    dataExpediente.addEventListener('change', () => {if(dataExpediente.value) preencherExpediente(dataExpediente.value)})

    async function carregarExpedientes() {
        const resposta = await requisicaoAPI(API_EXPEDIENTES, {headers:{Authorization:`Bearer ${tokenAdmin}`}})
        if (!resposta.ok) return
        const dados = await resposta.json()
        expedientesCarregados = dados.datasEspecificas
        listaExpedientes.replaceChildren()
        const futuras = expedientesCarregados.filter(item => item.data >= dataExpediente.min)
        if (!futuras.length) {
            const vazio = document.createElement('p')
            vazio.className = 'descricao-expediente'
            vazio.textContent = 'Nenhuma data extra cadastrada. Sua semana padrão continua valendo.'
            listaExpedientes.appendChild(vazio)
        }
        futuras.forEach(item => {
            const card = document.createElement('div')
            card.className = 'item-expediente'
            const info = document.createElement('div')
            const titulo = document.createElement('strong')
            titulo.textContent = item.data.split('-').reverse().join('/')
            const horario = document.createElement('p')
            horario.textContent = `${item.inicio} às ${item.fim} · intervalos de ${item.intervalo} min`
            info.append(titulo, horario)
            const acoes = document.createElement('div')
            acoes.className = 'acoes-expediente'
            const editar = document.createElement('button')
            editar.type = 'button'; editar.textContent = 'Editar'
            editar.addEventListener('click', () => {dataExpediente.value = item.data; preencherExpediente(item.data); formExpediente.scrollIntoView({behavior:'smooth', block:'center'})})
            const remover = document.createElement('button')
            remover.type = 'button'; remover.className = 'btn-deletar'; remover.textContent = 'Voltar ao padrão'
            remover.addEventListener('click', async () => {
                if (!confirm(`Voltar à semana padrão em ${item.data.split('-').reverse().join('/')}? A abertura específica será removida. Nenhum agendamento será cancelado.`)) return
                try {
                    const resposta = await requisicaoAPI(`${API_EXPEDIENTES}/${item.data}`, {method:'DELETE', headers:{Authorization:`Bearer ${tokenAdmin}`}})
                    const dados = await resposta.json()
                    mensagemExpediente.textContent = dados.message
                    if (resposta.ok) await carregarExpedientes()
                    else alert(dados.message)
                } catch (erro) {alert('Não foi possível remover a data. Tente novamente.')}
            })
            acoes.append(editar, remover); card.append(info, acoes); listaExpedientes.appendChild(card)
        })
    }
    formExpediente.addEventListener('submit', async evento => {
        evento.preventDefault()
        const botao = formExpediente.querySelector('button[type="submit"]')
        if (botao.disabled) return
        botao.disabled = true
        try {
            const resposta = await requisicaoAPI(`${API_EXPEDIENTES}/${dataExpediente.value}`, {method:'PUT',
                headers:{Authorization:`Bearer ${tokenAdmin}`, 'Content-Type':'application/json'},
                body:JSON.stringify({inicio:inicioExpediente.value, fim:fimExpediente.value, intervalo:Number(intervaloExpediente.value)})})
            const dados = await resposta.json()
            mensagemExpediente.textContent = dados.message
            if (resposta.ok) await carregarExpedientes()
            else alert(dados.message)
        } catch (erro) {alert('Não foi possível salvar a data. Tente novamente.')}
        finally {botao.disabled = false}
    })
    async function abrirExpediente(data) {
        dataExpediente.value = data
        if (secaoHorarios.classList.contains('escondido')) alternarSecao(secaoHorarios)
        await Promise.all([carregarHorariosAdmin(), carregarExpedientes(), carregarPrazoAgenda()])
        if (dataExpediente.value !== data) return
        preencherExpediente(data)
        document.getElementById('config-data-especifica').scrollIntoView({behavior:'smooth', block:'start'})
        inicioExpediente.focus({preventScroll:true})
    }

    const semanasAgenda = document.getElementById('semanas-agenda')
    const resumoPrazoAgenda = document.getElementById('resumo-prazo-agenda')
    function exibirPrazo(janela) {
        semanasAgenda.value = janela.semanas
        resumoPrazoAgenda.textContent = `Agenda comum aberta até ${janela.ultimaData.split('-').reverse().join('/')}. Datas específicas continuam disponíveis e reservas anteriores são preservadas.`
    }
    async function carregarPrazoAgenda() {
        const resposta = await requisicaoAPI('/configuracao-agenda', {headers:{Authorization:`Bearer ${tokenAdmin}`}})
        if (!resposta.ok) return
        exibirPrazo((await resposta.json()).janelaAgendamento)
    }
    document.getElementById('form-prazo-agenda').addEventListener('submit', async evento => {
        evento.preventDefault()
        const botao = evento.currentTarget.querySelector('button')
        if (botao.disabled) return
        botao.disabled = true
        try {
            const resposta = await requisicaoAPI('/configuracao-agenda', {method:'PUT',
                headers:{Authorization:`Bearer ${tokenAdmin}`, 'Content-Type':'application/json'},
                body:JSON.stringify({semanas:Number(semanasAgenda.value)})})
            const dados = await resposta.json()
            if (resposta.ok) exibirPrazo(dados.janelaAgendamento)
            else alert(dados.message)
        } catch (erro) {alert('Não foi possível salvar o prazo da agenda.')}
        finally {botao.disabled = false}
    })

    const listaCurso = document.getElementById('lista-interessados-curso')
    const configurarCurso = document.getElementById('form-config-curso')
    btnCurso.addEventListener('click', () => {alternarSecao(secaoCurso); carregarCurso().catch(() => alert('Não foi possível carregar os interessados.'))})
    async function carregarCurso() {
        const resposta = await requisicaoAPI('/curso/admin', {headers:{Authorization:`Bearer ${tokenAdmin}`}})
        if (!resposta.ok) return
        const dados = await resposta.json()
        for (const campo of ['visitas','cadastros','whatsapp','downloads']) document.getElementById(`curso-total-${campo}`).textContent = dados.resumo[campo]
        document.getElementById('curso-whatsapp').value = dados.configuracao.whatsapp
        document.getElementById('curso-publicado').checked = dados.configuracao.publicado
        listaCurso.replaceChildren()
        if (!dados.interessados.length) {
            const vazio = document.createElement('p'); vazio.textContent = 'Nenhum interessado cadastrado ainda.'; listaCurso.appendChild(vazio)
        }
        dados.interessados.forEach(pessoa => {
            const card = document.createElement('article'); card.className = 'card-cliente interessado-curso'
            const nome = document.createElement('h3'); nome.textContent = pessoa.nome; card.appendChild(nome)
            const linhas = [
                `WhatsApp: ${pessoa.telefone}`, `Email: ${pessoa.email || 'Não informado'}`,
                `Momento: ${{iniciante:'Quer começar do zero','ja-corto':'Já corta e quer evoluir','quero-conhecer':'Quer conhecer a profissão'}[pessoa.experiencia] || pessoa.experiencia}`,
                `Cadastro: ${new Date(pessoa.criadoEm).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}`,
                `Situação: ${pessoa.status === 'contatado' ? 'Contatado' : 'Novo interessado'}`,
                pessoa.whatsappAbertoEm ? `✓ WhatsApp aberto em ${new Date(pessoa.whatsappAbertoEm).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}` : 'Ainda não registrou abertura do WhatsApp'
            ]
            if (pessoa.mensagem) linhas.push(`Mensagem: ${pessoa.mensagem}`)
            linhas.forEach(texto => {const p = document.createElement('p'); p.textContent = texto; card.appendChild(p)})
            const acoes = document.createElement('div'); acoes.className = 'acoes-curso'
            const numero = telefoneParaWhatsApp(pessoa.telefone)
            if (numero) {
                const contato = document.createElement('a'); contato.className = 'btn-whatsapp'; contato.textContent = 'Conversar no WhatsApp'
                const url = new URL(`https://wa.me/${numero}`); url.searchParams.set('text',`Olá, ${pessoa.nome}! Aqui é o Diego, da EL LOBO. Vi seu interesse no curso de barbearia. Vamos conversar?`)
                contato.href = url.href; contato.target = '_blank'; contato.rel = 'noopener noreferrer'; acoes.appendChild(contato)
            }
            const status = document.createElement('button'); status.type = 'button'; status.textContent = pessoa.status === 'contatado' ? 'Marcar como novo' : 'Marcar contatado'
            status.addEventListener('click', async () => {
                status.disabled = true
                try {
                    const resposta = await requisicaoAPI(`/curso/admin/interesses/${pessoa.id}`, {method:'PUT',headers:{Authorization:`Bearer ${tokenAdmin}`,'Content-Type':'application/json'},body:JSON.stringify({status:pessoa.status === 'contatado' ? 'novo' : 'contatado'})})
                    if (resposta.ok) await carregarCurso(); else alert('Não foi possível atualizar o cadastro.')
                } catch {alert('Não foi possível atualizar o cadastro.')} finally {status.disabled = false}
            })
            const remover = document.createElement('button'); remover.type = 'button'; remover.className = 'btn-deletar'; remover.textContent = 'Excluir cadastro'
            remover.addEventListener('click', async () => {
                if (!confirm(`Excluir o interesse de ${pessoa.nome}? Os dados de contato serão removidos e a ação não pode ser desfeita.`)) return
                try {
                    const resposta = await requisicaoAPI(`/curso/admin/interesses/${pessoa.id}`, {method:'DELETE',headers:{Authorization:`Bearer ${tokenAdmin}`}})
                    if (resposta.ok) await carregarCurso(); else alert('Não foi possível excluir o cadastro.')
                } catch {alert('Não foi possível excluir o cadastro.')}
            })
            acoes.append(status,remover);card.appendChild(acoes);listaCurso.appendChild(card)
        })
    }
    configurarCurso.addEventListener('submit', async evento => {
        evento.preventDefault()
        const botao = configurarCurso.querySelector('button'); botao.disabled = true
        try {
            const resposta = await requisicaoAPI('/curso/admin/configuracao', {method:'PUT',headers:{Authorization:`Bearer ${tokenAdmin}`,'Content-Type':'application/json'},
                body:JSON.stringify({publicado:document.getElementById('curso-publicado').checked,whatsapp:document.getElementById('curso-whatsapp').value})})
            if (resposta.ok) {await carregarCurso();alert('Configuração do curso salva.')}
            else alert((await resposta.json()).message)
        } catch {alert('Não foi possível salvar a configuração.')} finally {botao.disabled = false}
    })

    function abrirPainel(){
        areaLoginAdmin.classList.add('escondido')
        painelAdmin.classList.remove('escondido')
    
        carregarDashboard()
    }

    btnGerenciarServicos.addEventListener('click', function(){

    alternarSecao(secaoServicos)

    carregarServicosAdmin()

    })

    async function carregarServicosAdmin(){
        try {
            const resposta = await requisicaoAPI(API_SERVICOS)
            const dados = await resposta.json()

            listaServicos.innerHTML = ''

            dados.servicos.forEach(function(servico){
                detalhesExclusao.servicos.set(String(servico.id), servico.nome)

                const item = document.createElement('div')
                item.classList.add('item-servico')

                item.innerHTML = `
                    <div>
                        <strong>${escaparHTML(servico.nome)}</strong>
                        <span>Preço: R$ ${escaparHTML(servico.preco)}</span>
                        <span>Duração: ${escaparHTML(servico.duracao)} minutos</span>
                    </div>

                    <div class="acoes-servico">
                        ${servico.tipo === 'combo' ? '<span>Combo automático<br>Preço: soma dos serviços</span>' : `
                        <button class="btn-editar" onclick="editarServico(${servico.id})">
                            Editar
                        </button>

                        <button class="btn-deletar" onclick="deletarServico(${servico.id})">
                            Excluir
                        </button>`}
                    </div>
                `

                listaServicos.appendChild(item)
            })

        } catch (error) {
            alert('Erro ao carregar serviços.')
            console.log(error)
        }
    }

    formServico.addEventListener('submit', async function(event){
        event.preventDefault()

        const novoServico = {
            nome: document.getElementById('servico-nome').value.trim(),
            preco: Number(document.getElementById('servico-preco').value),
            duracao: Number(document.getElementById('servico-duracao').value)
        }

        if (!novoServico.nome || !novoServico.preco || !novoServico.duracao) {
            alert('Preencha todos os campos do serviço.')
            return
        }

        try {
            const resposta = await requisicaoAPI(API_SERVICOS, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${tokenAdmin}`
            },
            body: JSON.stringify(novoServico)
        })

            const dados = await resposta.json()

            if (resposta.ok) {
                alert('Serviço cadastrado com sucesso.')
                formServico.reset()
                carregarServicosAdmin()
            } else {
                alert(dados.message)
            }

        } catch (error) {
            alert('Erro ao cadastrar serviço.')
            console.log(error)
        }
    })

    window.deletarServico = async function(id){
        const confirmar = confirmarExclusao('servicos', id)

        if (!confirmar) {
            return
        }

        try {
            const resposta = await requisicaoAPI(`${API_SERVICOS}/${id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${tokenAdmin}`
            }
        })

            const dados = await resposta.json()

            if (resposta.ok) {
                alert('Serviço excluído com sucesso.')
                carregarServicosAdmin()
            } else {
                alert(dados.message)
            }

        } catch (error) {
            alert('Erro ao excluir serviço.')
            console.log(error)
        }
    }

    window.editarServico = async function(id){
        const novoNome = prompt('Digite o novo nome do serviço:')
        const novoPreco = prompt('Digite o novo preço:')
        const novaDuracao = prompt('Digite a nova duração em minutos:')

        const servicoAtualizado = {}

        if (novoNome) servicoAtualizado.nome = novoNome
        if (novoPreco) servicoAtualizado.preco = Number(novoPreco)
        if (novaDuracao) servicoAtualizado.duracao = Number(novaDuracao)

        if (
            !servicoAtualizado.nome &&
            !servicoAtualizado.preco &&
            !servicoAtualizado.duracao
        ) {
            alert('Nenhum dado foi alterado.')
            return
        }

        try {
           const resposta = await requisicaoAPI(`${API_SERVICOS}/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${tokenAdmin}`
            },
            body: JSON.stringify(servicoAtualizado)
        })

            const dados = await resposta.json()

            if (resposta.ok) {
                alert('Serviço atualizado com sucesso.')
                carregarServicosAdmin()
            } else {
                alert(dados.message)
            }

        } catch (error) {
            alert('Erro ao editar serviço.')
            console.log(error)
        }
    }

    btnGerenciarHorarios.addEventListener('click', function(){
        alternarSecao(secaoHorarios)
        carregarHorariosAdmin()
        carregarExpedientes().catch(() => alert('Não foi possível carregar as datas específicas.'))
        carregarPrazoAgenda().catch(() => alert('Não foi possível carregar o prazo da agenda.'))
    })

    async function carregarHorariosAdmin(){
        try {
            const resposta = await requisicaoAPI(API_HORARIOS)
            const dados = await resposta.json()

            horariosPadrao = dados.horarios
            listaHorarios.innerHTML = ''

            dados.horarios.forEach(function(horario){

                const item = document.createElement('div')
                item.classList.add('item-horario')

                item.innerHTML = `
                    <strong>${escaparHTML(horario.diaSemana)}</strong>

                    <label class="campo-horario">Início
                    <input 
                        type="time"
                        id="inicio-${horario.id}"
                        value="${escaparHTML(horario.inicio || '')}"
                        ${!horario.trabalha ? 'disabled' : ''}
                    >

                    </label>
                    <label class="campo-horario">Fim
                    <input 
                        type="time"
                        id="fim-${horario.id}"
                        value="${escaparHTML(horario.fim || '')}"
                        ${!horario.trabalha ? 'disabled' : ''}
                    >

                    </label>
                    <label class="campo-horario">Intervalo
                    <select id="intervalo-${horario.id}">
                        <option value="15" ${horario.intervalo == 15 ? 'selected' : ''}>15 min</option>
                        <option value="30" ${horario.intervalo == 30 ? 'selected' : ''}>30 min</option>
                        <option value="45" ${horario.intervalo == 45 ? 'selected' : ''}>45 min</option>
                        <option value="60" ${horario.intervalo == 60 ? 'selected' : ''}>60 min</option>
                    </select>

                    </label>
                    <label class="campo-horario">Atendimento
                    <select 
                        id="trabalha-${horario.id}"
                        onchange="toggleHorario(${horario.id})"
                    >
                        <option value="true" ${horario.trabalha ? 'selected' : ''}>
                            Trabalha
                        </option>

                        <option value="false" ${!horario.trabalha ? 'selected' : ''}>
                            Não trabalha
                        </option>
                    </select>

                    </label>
                    <button onclick="salvarHorario(${horario.id})">
                        Salvar
                    </button>
                `

                listaHorarios.appendChild(item)
            })

        } catch (error) {
            alert('Erro ao carregar horários.')
            console.log(error)
        }
    }

    window.toggleHorario = function(id){
        const trabalha = document.getElementById(`trabalha-${id}`).value === 'true'

        const inputInicio = document.getElementById(`inicio-${id}`)
        const inputFim = document.getElementById(`fim-${id}`)

        inputInicio.disabled = !trabalha
        inputFim.disabled = !trabalha

        if (!trabalha) {
            inputInicio.value = ''
            inputFim.value = ''
        }
    }

    window.salvarHorario = async function(id){
        const trabalha = document.getElementById(`trabalha-${id}`).value === 'true'

        const horarioAtualizado = {
            inicio: trabalha ? document.getElementById(`inicio-${id}`).value : null,
            fim: trabalha ? document.getElementById(`fim-${id}`).value : null,
            intervalo: Number(document.getElementById(`intervalo-${id}`).value),
            trabalha
        }

        try {
            const resposta = await requisicaoAPI(`${API_HORARIOS}/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${tokenAdmin}`
            },
            body: JSON.stringify(horarioAtualizado)
        })

            const dados = await resposta.json()

            if (resposta.ok) {
                alert('Horário atualizado com sucesso.')
                carregarHorariosAdmin()
            } else {
                alert(dados.message)
            }

        } catch (error) {
            alert('Erro ao salvar horário.')
            console.log(error)
        }
    }

    btnGerenciarBloqueios.addEventListener('click', function(){
        alternarSecao(secaoBloqueios)
        carregarBloqueiosAdmin()
    })
    
    selectDiaInteiro.addEventListener('change', function(){
        const diaInteiro = selectDiaInteiro.value === 'true'
    
        inputHorarioBloqueioInicio.disabled = diaInteiro
        inputHorarioBloqueioFim.disabled = diaInteiro

        if (diaInteiro) {
            inputHorarioBloqueioInicio.value = ''
            inputHorarioBloqueioFim.value = ''
        }
    })
    
    formBloqueio.addEventListener('submit', async function(event){
        event.preventDefault()
    
        const diaInteiro = selectDiaInteiro.value === 'true'
    
        const novoBloqueio = {
            data: document.getElementById('bloqueio-data').value,
            horarioInicio: diaInteiro ? null : inputHorarioBloqueioInicio.value,
            horarioFim: diaInteiro ? null : inputHorarioBloqueioFim.value,
            diaInteiro,
            motivo: document.getElementById('bloqueio-motivo').value.trim()
        }
    
        if (!novoBloqueio.data) {
            alert('Informe a data do bloqueio.')
            return
        }
    
        if (!diaInteiro && (!novoBloqueio.horarioInicio || !novoBloqueio.horarioFim)) {
            alert('Informe o horário inicial e o horário final do bloqueio.')
            return
        }

        if (!diaInteiro && novoBloqueio.horarioInicio >= novoBloqueio.horarioFim) {
            alert('O horário inicial deve ser menor que o horário final.')
            return
        }
    
        try {
           const resposta = await requisicaoAPI(API_BLOQUEIOS, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${tokenAdmin}`
            },
            body: JSON.stringify(novoBloqueio)
        })
    
            const dados = await resposta.json()
    
            if (resposta.ok) {
                alert('Bloqueio cadastrado com sucesso.')

                formBloqueio.reset()

                inputHorarioBloqueioInicio.disabled = false
                inputHorarioBloqueioFim.disabled = false

                carregarBloqueiosAdmin()
            } else {
                alert(dados.message)
            }
    
        } catch (error) {
            alert('Erro ao cadastrar bloqueio.')
            console.log(error)
        }
    })
    
    async function carregarBloqueiosAdmin(){
        try {
            const resposta = await requisicaoAPI(API_BLOQUEIOS, {headers: {Authorization: `Bearer ${tokenAdmin}`}})
            const dados = await resposta.json()
    
            listaBloqueios.innerHTML = ''
    
            if (dados.bloqueios.length === 0) {
                listaBloqueios.innerHTML = '<p class="descricao-secao">Nenhum bloqueio cadastrado.</p>'
                return
            }
    
            dados.bloqueios.forEach(function(bloqueio){
                detalhesExclusao.bloqueios.set(String(bloqueio.id), `${bloqueio.data.split('-').reverse().join('/')} — ${bloqueio.diaInteiro ? 'Dia inteiro' : bloqueio.horarioInicio + ' às ' + bloqueio.horarioFim}`)
    
                const item = document.createElement('div')
                item.classList.add('item-bloqueio')
    
                item.innerHTML = `
                    <div>
                        <strong>${bloqueio.diaInteiro ? 'Dia inteiro bloqueado' : 'Horário bloqueado'}</strong>
                        <span>Data: ${escaparHTML(bloqueio.data)}</span>
                        <span>
                        Horário: ${
                            bloqueio.diaInteiro 
                            ? 'Dia inteiro' 
                            : `${escaparHTML(bloqueio.horarioInicio)} até ${escaparHTML(bloqueio.horarioFim)}`
                        }
                    </span>
                        <span>Motivo: ${escaparHTML(bloqueio.motivo)}</span>
                    </div>
    
                    <button class="btn-deletar" onclick="deletarBloqueio(${bloqueio.id})">
                        Excluir
                    </button>
                `
    
                listaBloqueios.appendChild(item)
            })
    
        } catch (error) {
            alert('Erro ao carregar bloqueios.')
            console.log(error)
        }
    }
    
    window.deletarBloqueio = async function(id){
        const confirmar = confirmarExclusao('bloqueios', id)
    
        if (!confirmar) {
            return
        }
    
        try {
            const resposta = await requisicaoAPI(`${API_BLOQUEIOS}/${id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${tokenAdmin}`
            }
        })
    
            const dados = await resposta.json()
    
            if (resposta.ok) {
                alert('Bloqueio excluído com sucesso.')
                carregarBloqueiosAdmin()
            } else {
                alert(dados.message)
            }
    
        } catch (error) {
            alert('Erro ao excluir bloqueio.')
            console.log(error)
        }
    }
    btnVerAgendamentos.addEventListener('click', function(){
        alternarSecao(secaoAgendamentos)
    })

    btnClientes.addEventListener('click', function(){

        alternarSecao(secaoClientes)

        carregarClientes()

    })
    
    btnBuscarAgendamentos.addEventListener('click', async function(){
        const data = inputDataAgendamentoAdmin.value
    
        if (!data) {
            alert('Escolha uma data para consultar.')
            return
        }
    
        await carregarTabelaAgendamentos(data)
    })

    btnAgendaMes.addEventListener('click', function(){

        alternarSecao(secaoAgendaMes)

        carregarAgendaMes()

    })
    
    async function carregarTabelaAgendamentos(data){
        try {
            const respostaHorarios = await requisicaoAPI(`${API_HORARIOS}/disponiveis?data=${data}`, {headers:{Authorization:`Bearer ${tokenAdmin}`}})
            const dadosHorarios = await respostaHorarios.json()
    
            const respostaAgendamentos = await requisicaoAPI(API_AGENDAMENTOS, {headers: {Authorization: `Bearer ${tokenAdmin}`}})
            const dadosAgendamentos = await respostaAgendamentos.json()
    
            const agendamentosDoDia = dadosAgendamentos.agendamentos.filter(function(agendamento){
                return agendamento.data === data &&
                       agendamento.statusAgendamento === 'confirmado'
            })
    
            const horariosDisponiveis = dadosHorarios.horariosDisponiveis
    
            const horariosOcupados = [...new Set(agendamentosDoDia.map(function(agendamento){
                return agendamento.horario
            }))]
    
            const todosHorarios = [
                ...horariosDisponiveis,
                ...horariosOcupados
            ].sort()
    
            tabelaAgendamentos.innerHTML = ''
    
            if (todosHorarios.length === 0) {
                tabelaAgendamentos.innerHTML = '<p class="descricao-secao">Nenhum horário encontrado para esta data.</p>'
                return
            }
    
            todosHorarios.forEach(function(horario){
    
                const agendamentoEncontrado = agendamentosDoDia.find(function(agendamento){
                    return agendamento.horario === horario
                })
    
                const linha = document.createElement('div')
                linha.classList.add('linha-agendamento')
    
                if (agendamentoEncontrado) {
                    detalhesExclusao.agendamentos.set(String(agendamentoEncontrado.id), `${agendamentoEncontrado.cliente.nome} — ${agendamentoEncontrado.data.split('-').reverse().join('/')} às ${agendamentoEncontrado.horario}`)
                    linha.innerHTML = `
                        <strong>${horario}</strong>
                
                        <span class="status-ocupado">
                            Ocupado
                        </span>
                
                        <span>
                            Cliente: ${escaparHTML(agendamentoEncontrado.cliente.nome)}
                        </span>
                
                        <span>
                            Serviço: ${escaparHTML(agendamentoEncontrado.servico.nome)}
                        </span>
                
                        <div class="acoes-agendamento">
                            <button
                                class="btn-deletar"
                                onclick="cancelarAgendamentoAdmin(${agendamentoEncontrado.id})"
                            >
                                Remover
                            </button>
                        </div>
                    `
                    const acoes = linha.querySelector('.acoes-agendamento')
                    const urlContato = urlWhatsAppAgendamento(agendamentoEncontrado)
                    if (urlContato) {
                        const contato = document.createElement('a')
                        contato.href = urlContato
                        contato.target = '_blank'
                        contato.rel = 'noopener noreferrer'
                        contato.className = 'btn-whatsapp'
                        contato.textContent = 'WhatsApp'
                        contato.setAttribute('aria-label', `Abrir WhatsApp de ${agendamentoEncontrado.cliente.nome} em nova aba`)
                        acoes.prepend(contato)
                    } else {
                        const aviso = document.createElement('span')
                        aviso.className = 'contato-indisponivel'
                        aviso.textContent = 'Telefone indisponível'
                        aviso.title = 'Cadastre um telefone válido com DDD para abrir o WhatsApp.'
                        acoes.prepend(aviso)
                    }
                } else {
                    linha.innerHTML = `
                        <strong>${horario}</strong>
                
                        <span class="status-livre">
                            Disponível
                        </span>
                
                        <span>
                            Cliente: -
                        </span>
                
                        <span>
                            Serviço: -
                        </span>
                
                        <span>-</span>
                    `
                }
                tabelaAgendamentos.appendChild(linha)
            })
    
        } catch (error) {
            alert('Erro ao carregar tabela de horários.')
            console.log(error)
        }
    }

    async function carregarDashboard(){
        try {
            const respostaAgendamentos = await requisicaoAPI(API_AGENDAMENTOS, {headers: {Authorization: `Bearer ${tokenAdmin}`}})
            const dadosAgendamentos = await respostaAgendamentos.json()

            const respostaClientes = await requisicaoAPI(API_CLIENTES, {
                headers: {
                    'Authorization': `Bearer ${tokenAdmin}`
                }
            })
            const dadosClientes = await respostaClientes.json()

            const hoje = new Date()
            const hojeFormatado = hoje.toLocaleDateString('sv-SE')

            const inicioSemana = new Date(hoje)
            inicioSemana.setDate(hoje.getDate() - hoje.getDay())

            const anoAtual = hoje.getFullYear()
            const mesAtual = hoje.getMonth()

            const agendamentosConfirmados = dadosAgendamentos.agendamentos.filter(function(agendamento){
                return agendamento.statusAgendamento === 'confirmado'
            })

            const agendamentosHoje = agendamentosConfirmados.filter(function(agendamento){
                return agendamento.data === hojeFormatado
            })

            const agendamentosSemana = agendamentosConfirmados.filter(function(agendamento){
                const dataAgendamento = new Date(agendamento.data + 'T00:00:00')
                return dataAgendamento >= inicioSemana && dataAgendamento <= hoje
            })

            const agendamentosMes = agendamentosConfirmados.filter(function(agendamento){
                const dataAgendamento = new Date(agendamento.data + 'T00:00:00')
                return dataAgendamento.getFullYear() === anoAtual &&
                    dataAgendamento.getMonth() === mesAtual
            })

            totalAgendamentosHoje.textContent = agendamentosHoje.length
            totalClientes.textContent = dadosClientes.clientes.length
            totalConfirmados.textContent = agendamentosConfirmados.length

            const totalHoje = calcularFaturamento(agendamentosHoje)
            const totalSemana = calcularFaturamento(agendamentosSemana)
            const totalMes = calcularFaturamento(agendamentosMes)

            faturamentoHoje.textContent = formatarMoeda(totalHoje)
            faturamentoSemana.textContent = formatarMoeda(totalSemana)
            faturamentoMes.textContent = formatarMoeda(totalMes)

            servicoMaisVendido.textContent = encontrarMaisFrequente(
                agendamentosConfirmados,
                function(agendamento){
                    return agendamento.servico?.nome
                }
            )

            clienteMaisFrequente.textContent = encontrarMaisFrequente(
                agendamentosConfirmados,
                function(agendamento){
                    return agendamento.cliente?.nome
                }
            )

            const agora = new Date()

            const proximos = agendamentosHoje.filter(function(agendamento){
                const dataHora = new Date(`${agendamento.data}T${agendamento.horario}:00`)
                return dataHora >= agora
            })

            proximos.sort(function(a, b){
                return a.horario.localeCompare(b.horario)
            })

            if(proximos.length > 0){
                proximoAtendimento.textContent = `${proximos[0].horario} - ${proximos[0].cliente.nome}`
            }else{
                proximoAtendimento.textContent = '-'
            }

        } catch(error) {
            console.log(error)
            alert('Erro ao carregar dashboard financeiro.')
        }
    }

    window.cancelarAgendamentoAdmin = async function(id){
        const confirmar = confirmarExclusao('agendamentos', id)

        if(!confirmar){
            return
        }

        try {
            const resposta = await requisicaoAPI(`${API_AGENDAMENTOS}/${id}/remover-admin`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${tokenAdmin}`
                }
            })

            const dados = await resposta.json()

            if(resposta.ok){
                alert('Agendamento removido definitivamente.')

                if(inputDataAgendamentoAdmin.value){
                    carregarTabelaAgendamentos(inputDataAgendamentoAdmin.value)
                }

                carregarDashboard()

            }else{
                alert(dados.message)
            }

        } catch(error){
            alert('Erro ao remover agendamento.')
            console.log(error)
        }
    }

   async function carregarClientes(){

    try{

        const respostaClientes = await requisicaoAPI(API_CLIENTES, {
        headers: {
            'Authorization': `Bearer ${tokenAdmin}`
        }
    })
        const dadosClientes = await respostaClientes.json()

        const respostaAgendamentos = await requisicaoAPI(API_AGENDAMENTOS, {headers: {Authorization: `Bearer ${tokenAdmin}`}})
        const dadosAgendamentos = await respostaAgendamentos.json()

        clientesCarregados = dadosClientes.clientes
        agendamentosClientes = dadosAgendamentos.agendamentos
        renderizarClientes()
    } catch (error) {
        alert('Erro ao carregar clientes.')
        console.log(error)
    }
    }

    function renderizarClientes() {
        const filtrados = clientesCarregados.filter(cliente => clienteCorrespondeBusca(cliente, buscaClientes.value))
        limparBuscaClientes.disabled = !buscaClientes.value
        resultadoBuscaClientes.textContent = `${filtrados.length} de ${clientesCarregados.length} clientes`
        listaClientes.innerHTML = ''

        filtrados.forEach(function(cliente){

            const agendamentosCliente = agendamentosClientes.filter(function(agendamento){
                return agendamento.cliente &&
                       agendamento.cliente.id == cliente.id
            })

            const agendamentosConfirmados = agendamentosCliente.filter(function(agendamento){
                return agendamento.statusAgendamento === 'confirmado'
            })

            const agendamentosCancelados = agendamentosCliente.filter(function(agendamento){
                return agendamento.statusAgendamento === 'cancelado'
            })

            const totalGasto = agendamentosConfirmados.reduce(function(total, agendamento){
                return total + Number(agendamento.servico?.preco || 0)
            }, 0)

            const ultimaVisita = agendamentosConfirmados.length > 0
                ? agendamentosConfirmados[agendamentosConfirmados.length - 1].data
                : 'Nenhuma'

            const servicosRealizados = agendamentosConfirmados.map(function(agendamento){
                return agendamento.servico?.nome || 'Serviço não informado'
            })

            const listaServicos = servicosRealizados.length > 0
                ? servicosRealizados.map(function(servico){
                    return `<li>${escaparHTML(servico)}</li>`
                }).join('')
                : '<li>Nenhum serviço confirmado</li>'

            const card = document.createElement('div')
            card.classList.add('card-cliente')

            card.innerHTML = `
                <h3>${escaparHTML(cliente.nome)}</h3>

                <p><strong>Email:</strong> ${escaparHTML(cliente.email)}</p>
                <p><strong>Telefone:</strong> ${escaparHTML(cliente.telefone || 'Não informado')}</p>

                <hr>

                <p><strong>Agendamentos confirmados:</strong> ${agendamentosConfirmados.length}</p>
                <p><strong>Cancelamentos:</strong> ${agendamentosCancelados.length}</p>
                <p><strong>Última visita:</strong> ${escaparHTML(ultimaVisita)}</p>

                <p>
                    <strong>Total gasto:</strong>
                    ${totalGasto.toLocaleString('pt-BR', {
                        style: 'currency',
                        currency: 'BRL'
                    })}
                </p>

                <div class="historico-servicos">
                    <strong>Serviços realizados:</strong>

                    <ul>
                        ${listaServicos}
                    </ul>
                </div>
            `

            listaClientes.appendChild(card)

        })

        if (!filtrados.length) {
            const vazio = document.createElement('p')
            vazio.className = 'estado-vazio'
            vazio.textContent = clientesCarregados.length ? 'Nenhum cliente encontrado. Tente outro nome ou telefone.' : 'Nenhum cliente cadastrado.'
            listaClientes.appendChild(vazio)
        }
    }

    async function carregarDashboard(){
    try {
        const respostaAgendamentos = await requisicaoAPI(API_AGENDAMENTOS, {headers: {Authorization: `Bearer ${tokenAdmin}`}})
        const dadosAgendamentos = await respostaAgendamentos.json()

        const respostaClientes = await requisicaoAPI(API_CLIENTES, {
            headers: {
                'Authorization': `Bearer ${tokenAdmin}`
            }
        })
        const dadosClientes = await respostaClientes.json()

        const hoje = new Date()
        const hojeFormatado = hoje.toLocaleDateString('sv-SE')

        const inicioSemana = new Date(hoje)
        inicioSemana.setDate(hoje.getDate() - hoje.getDay())

        const anoAtual = hoje.getFullYear()
        const mesAtual = hoje.getMonth()

        const agendamentosConfirmados = dadosAgendamentos.agendamentos.filter(function(agendamento){
            return agendamento.statusAgendamento === 'confirmado'
        })

        const agendamentosHoje = agendamentosConfirmados.filter(function(agendamento){
            return agendamento.data === hojeFormatado
        })

        const agendamentosSemana = agendamentosConfirmados.filter(function(agendamento){
            const dataAgendamento = new Date(agendamento.data + 'T00:00:00')
            return dataAgendamento >= inicioSemana && dataAgendamento <= hoje
        })

        const agendamentosMes = agendamentosConfirmados.filter(function(agendamento){
            const dataAgendamento = new Date(agendamento.data + 'T00:00:00')
            return dataAgendamento.getFullYear() === anoAtual &&
                   dataAgendamento.getMonth() === mesAtual
        })

        totalAgendamentosHoje.textContent = agendamentosHoje.length
        totalClientes.textContent = dadosClientes.clientes.length
        totalConfirmados.textContent = agendamentosConfirmados.length

        const totalHoje = calcularFaturamento(agendamentosHoje)
        const totalSemana = calcularFaturamento(agendamentosSemana)
        const totalMes = calcularFaturamento(agendamentosMes)

        faturamentoHoje.textContent = formatarMoeda(totalHoje)
        faturamentoSemana.textContent = formatarMoeda(totalSemana)
        faturamentoMes.textContent = formatarMoeda(totalMes)

        servicoMaisVendido.textContent = encontrarMaisFrequente(
            agendamentosConfirmados,
            function(agendamento){
                return agendamento.servico?.nome
            }
        )

        clienteMaisFrequente.textContent = encontrarMaisFrequente(
            agendamentosConfirmados,
            function(agendamento){
                return agendamento.cliente?.nome
            }
        )

        const agora = new Date()

        const proximos = agendamentosHoje.filter(function(agendamento){
            const dataHora = new Date(`${agendamento.data}T${agendamento.horario}:00`)
            return dataHora >= agora
        })

        proximos.sort(function(a, b){
            return a.horario.localeCompare(b.horario)
        })

        if(proximos.length > 0){
            proximoAtendimento.textContent = `${proximos[0].horario} - ${proximos[0].cliente.nome}`
        }else{
            proximoAtendimento.textContent = '-'
        }

    } catch(error) {
        console.log(error)
        alert('Erro ao carregar dashboard financeiro.')
    }
    }
    function calcularFaturamento(listaAgendamentos){
    return listaAgendamentos.reduce(function(total, agendamento){
        return total + Number(agendamento.servico?.preco || 0)
    }, 0)
}

function formatarMoeda(valor){
    return valor.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    })
}

function encontrarMaisFrequente(listaAgendamentos, pegarValor){
    const contador = {}

    listaAgendamentos.forEach(function(agendamento){
        const valor = pegarValor(agendamento)

        if(valor){
            contador[valor] = (contador[valor] || 0) + 1
        }
    })

    let maisFrequente = '-'
    let maiorQuantidade = 0

    Object.keys(contador).forEach(function(valor){
        if(contador[valor] > maiorQuantidade){
            maiorQuantidade = contador[valor]
            maisFrequente = valor
        }
    })

    return maisFrequente
    }

    async function carregarAgendaMes(){
        calendarioAdmin.textContent = 'Carregando agenda…'
        try{
            const respostaAgendamentos = await requisicaoAPI(API_AGENDAMENTOS, {headers: {Authorization: `Bearer ${tokenAdmin}`}})
            const dadosAgendamentos = await respostaAgendamentos.json()
            const respostaHorarios = await requisicaoAPI(API_HORARIOS)
            const dadosHorarios = await respostaHorarios.json()
            const datasExtras = dadosHorarios.datasEspecificas || []

            calendarioAdmin.innerHTML = ''

            const hoje = new Date()
            const [ano, numeroMes] = mesAgenda.value.split('-').map(Number)
            const mes = numeroMes - 1

            const quantidadeDias = new Date(ano, mes + 1, 0).getDate()

            const agendamentosConfirmados = dadosAgendamentos.agendamentos.filter(function(agendamento){
                return agendamento.statusAgendamento === 'confirmado'
            })

            for(let dia = 1; dia <= quantidadeDias; dia++){

                const dataFormatada = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`

                const agendamentosDoDia = agendamentosConfirmados.filter(function(agendamento){
                    return agendamento.data === dataFormatada
                })

                const temAgendamentos = agendamentosDoDia.length > 0
                const podeConfigurar = dataFormatada >= dataExpediente.min
                const extra = datasExtras.find(item => item.data === dataFormatada)
                const cardDia = document.createElement(temAgendamentos || podeConfigurar ? 'button' : 'div')
                cardDia.dataset.data = dataFormatada
                cardDia.classList.add('dia-calendario')

                if(agendamentosDoDia.length > 0){
                    cardDia.classList.add('dia-com-agendamento')
                    cardDia.type = 'button'
                    const dataLegivel = dataFormatada.split('-').reverse().join('/')
                    cardDia.setAttribute('aria-label', `Ver ${agendamentosDoDia.length} agendamento(s) de ${dataLegivel}`)
                    cardDia.title = `Ver agendamentos de ${dataLegivel}`
                    cardDia.addEventListener('click', async () => {
                        tabelaAgendamentos.textContent = 'Carregando agendamentos…'
                        inputDataAgendamentoAdmin.value = dataFormatada
                        if (secaoAgendamentos.classList.contains('escondido')) alternarSecao(secaoAgendamentos)
                        inputDataAgendamentoAdmin.focus({preventScroll: true})
                        await carregarTabelaAgendamentos(dataFormatada)
                    })
                }

                if (!temAgendamentos && podeConfigurar) {
                    cardDia.type = 'button'
                    cardDia.setAttribute('aria-label', `Definir atendimento em ${dataFormatada.split('-').reverse().join('/')}`)
                    cardDia.addEventListener('click', () => {abrirExpediente(dataFormatada).catch(() => alert('Não foi possível abrir a configuração desta data.'))})
                }
                if (extra) cardDia.classList.add('dia-extra')

                if(dataFormatada === hoje.toLocaleDateString('sv-SE')){
                    cardDia.classList.add('dia-hoje')
                }

                cardDia.innerHTML = `
                    <strong>${dia}</strong>

                    <span>
                        ${dataFormatada}
                    </span>

                    ${
                        agendamentosDoDia.length > 0
                        ? `<span class="badge-agendamento">${agendamentosDoDia.length} agendamento(s)</span>`
                        : `<span>${podeConfigurar ? 'Definir atendimento' : 'Livre'}</span>`
                    }
                `

                if (extra) {
                    const legenda = document.createElement('span')
                    legenda.className = 'legenda-data-extra'
                    legenda.textContent = 'Atendimento extra'
                    cardDia.appendChild(legenda)
                }
                calendarioAdmin.appendChild(cardDia)
            }

        }catch(error){
            alert('Erro ao carregar agenda do mês.')
            console.log(error)
        }
    }

})
