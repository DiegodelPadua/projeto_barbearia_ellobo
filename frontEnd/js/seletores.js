// A seleção nativa continua como fonte do formulário e fallback sem JavaScript.
(() => {
    if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return
    const dialogo = document.createElement('dialog')
    dialogo.className = 'janela-escolha'
    dialogo.setAttribute('aria-labelledby', 'titulo-escolha')
    dialogo.innerHTML = `<div class="cabecalho-escolha"><div><span class="etiqueta-escolha">SEU HORÁRIO, DO SEU JEITO</span><h2 id="titulo-escolha"></h2></div><button type="button" class="fechar-escolha" aria-label="Fechar opções">✕</button></div><label class="busca-escolha">Buscar opção<input type="search" autocomplete="off" placeholder="Digite para encontrar…"></label><div class="opcoes-escolha"></div><p class="ajuda-escolha" role="status" aria-live="polite"></p>`
    document.body.appendChild(dialogo)
    const titulo = dialogo.querySelector('h2')
    const busca = dialogo.querySelector('input')
    const campoBusca = dialogo.querySelector('.busca-escolha')
    const lista = dialogo.querySelector('.opcoes-escolha')
    const ajuda = dialogo.querySelector('.ajuda-escolha')
    let origem, overflowAnterior = ''
    const normalizar = texto => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

    function renderizar() {
        lista.replaceChildren()
        const opcoes = [...origem.options].filter(opcao => opcao.value && !opcao.disabled)
        const filtradas = opcoes.filter(opcao => normalizar(opcao.textContent).includes(normalizar(busca.value)))
        lista.classList.toggle('opcoes-horarios', ['horario', 'novo-horario'].includes(origem.id))
        filtradas.forEach(opcao => {
            const botao = document.createElement('button')
            botao.type = 'button'
            botao.className = 'opcao-escolha'
            botao.classList.toggle('selecionada', opcao.value === origem.value)
            botao.setAttribute('aria-pressed', String(opcao.value === origem.value))
            const texto = document.createElement('span')
            texto.textContent = opcao.textContent
            const marca = document.createElement('span')
            marca.textContent = opcao.value === origem.value ? '✓' : '→'
            marca.setAttribute('aria-hidden', 'true')
            botao.append(texto, marca)
            botao.addEventListener('click', () => {
                origem.value = opcao.value
                origem.dispatchEvent(new Event('change', {bubbles: true}))
                dialogo.close()
            })
            lista.appendChild(botao)
        })
        ajuda.textContent = !opcoes.length ? (origem.options[0]?.textContent || 'Nenhuma opção disponível.')
            : !filtradas.length ? 'Não encontramos essa opção. Tente outra busca.'
            : 'Toque em uma opção para escolher.'
    }

    function abrir(select, texto) {
        origem = select
        titulo.textContent = texto
        busca.value = ''
        campoBusca.hidden = [...select.options].filter(opcao => opcao.value).length <= 8
        renderizar()
        overflowAnterior = document.documentElement.style.overflow
        document.documentElement.style.overflow = 'hidden'
        dialogo.showModal()
        // Não abrir o teclado do celular automaticamente ao mostrar as opções.
        ;(lista.querySelector('.selecionada') || lista.querySelector('button') || dialogo.querySelector('.fechar-escolha')).focus()
    }
    dialogo.querySelector('.fechar-escolha').addEventListener('click', () => dialogo.close())
    dialogo.addEventListener('click', evento => {
        if (evento.target !== dialogo) return
        const r = dialogo.getBoundingClientRect()
        if (evento.clientX < r.left || evento.clientX > r.right || evento.clientY < r.top || evento.clientY > r.bottom) dialogo.close()
    })
    dialogo.addEventListener('close', () => {document.documentElement.style.overflow = overflowAnterior})
    busca.addEventListener('input', renderizar)
    lista.addEventListener('keydown', evento => {
        const botoes = [...lista.querySelectorAll('button')]
        const indice = botoes.indexOf(document.activeElement)
        if (indice < 0 || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(evento.key)) return
        evento.preventDefault()
        const alvo = evento.key === 'Home' ? 0 : evento.key === 'End' ? botoes.length - 1
            : (indice + (evento.key === 'ArrowDown' ? 1 : -1) + botoes.length) % botoes.length
        botoes[alvo].focus()
    })

    const campos = {servico: 'Escolha seu serviço', data: 'Escolha seu dia', horario: 'Escolha seu horário', 'nova-data': 'Escolha outro dia', 'novo-horario': 'Escolha outro horário'}
    Object.entries(campos).forEach(([id, texto]) => {
        const select = document.getElementById(id)
        if (!select) return
        const gatilho = document.createElement('button')
        gatilho.type = 'button'
        gatilho.id = `escolher-${id}`
        gatilho.className = 'abrir-escolha'
        gatilho.setAttribute('aria-haspopup', 'dialog')
        gatilho.setAttribute('aria-label', texto)
        const valor = document.createElement('span')
        const seta = document.createElement('span')
        seta.textContent = '⌄'
        seta.setAttribute('aria-hidden', 'true')
        gatilho.append(valor, seta)
        const atualizar = () => {
            valor.textContent = select.selectedOptions[0]?.textContent || texto
            gatilho.setAttribute('aria-label', `${texto}: ${valor.textContent}`)
            gatilho.disabled = select.disabled
            gatilho.classList.toggle('com-escolha', Boolean(select.value))
            if (dialogo.open && origem === select) renderizar()
        }
        select.classList.add('selecao-nativa')
        select.tabIndex = -1
        select.setAttribute('aria-hidden', 'true')
        select.after(gatilho)
        const rotulo = document.querySelector(`label[for="${id}"]`)
        if (rotulo) rotulo.htmlFor = gatilho.id
        gatilho.addEventListener('click', () => abrir(select, texto))
        select.addEventListener('change', atualizar)
        select.addEventListener('invalid', evento => {
            evento.preventDefault()
            if (!dialogo.open) abrir(select, texto)
        })
        select.form?.addEventListener('reset', () => queueMicrotask(atualizar))
        new MutationObserver(atualizar).observe(select, {childList: true, subtree: true, attributes: true})
        atualizar()
    })
})()
