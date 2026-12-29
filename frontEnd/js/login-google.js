// Google Identity Services. Credencial fica apenas em memória até concluir o acesso.
;(() => {
    const painel = document.getElementById('acesso-google')
    const aviso = document.getElementById('aviso-google')
    const dialogo = document.getElementById('completar-google')
    const form = document.getElementById('form-completar-google')
    const telefone = document.getElementById('telefone-google')
    const senha = document.getElementById('senha-google')
    const erro = document.getElementById('erro-google')
    let credential = null
    let etapa = null
    let ocupado = false

    function limpar() {credential = null; etapa = null; form.reset(); erro.textContent = ''}
    dialogo.addEventListener('close', limpar)
    document.getElementById('cancelar-google').addEventListener('click', () => dialogo.close())
    dialogo.addEventListener('cancel', event => {if (ocupado) event.preventDefault()})

    async function entrar(dados = {}) {
        if (ocupado || !credential) return
        ocupado = true
        painel.inert = true
        form.inert = true
        form.setAttribute('aria-busy', 'true')
        aviso.textContent = 'Confirmando sua conta…'
        erro.textContent = ''
        try {
            const resposta = await fetch('/clientes/google', {method: 'POST',
                headers: {'Content-Type': 'application/json'}, body: JSON.stringify({credential, ...dados})})
            const resultado = await resposta.json()
            if (resultado.token && resposta.ok) {
                if (dialogo.open) dialogo.close()
                limpar()
                aviso.textContent = ''
                window.dispatchEvent(new CustomEvent('cliente-autenticado-google', {detail: resultado}))
                return
            }
            if (['telefone', 'vincular'].includes(resultado.etapa)) {
                etapa = resultado.etapa
                const pedirTelefone = etapa === 'telefone'
                document.getElementById('campo-telefone-google').hidden = !pedirTelefone
                document.getElementById('campo-senha-google').hidden = pedirTelefone
                telefone.required = pedirTelefone
                senha.required = !pedirTelefone
                document.getElementById('titulo-google').textContent = pedirTelefone ? 'Falta só seu WhatsApp!' : 'Bora conectar sua conta!'
                document.getElementById('instrucao-google').textContent = resultado.message
                if (!dialogo.open) dialogo.showModal()
                aviso.textContent = ''
            } else {
                throw new Error(resultado.message || 'Não foi possível entrar. Tente novamente.')
            }
        } catch (falha) {
            const mensagem = falha instanceof TypeError ? 'Sem conexão agora. Tente novamente ou use email e senha.' : falha.message
            aviso.textContent = mensagem
            if (dialogo.open) erro.textContent = mensagem
        } finally {
            ocupado = false
            painel.inert = false
            form.inert = false
            form.removeAttribute('aria-busy')
            if (dialogo.open) (etapa === 'telefone' ? telefone : senha).focus()
        }
    }
    form.addEventListener('submit', event => {
        event.preventDefault()
        if (etapa === 'telefone') {
            const digitos = telefone.value.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')
            if (!/^[1-9]{2}[2-9]\d{7,8}$/.test(digitos)) {
                erro.textContent = 'Confira o WhatsApp com DDD, por exemplo (11) 98765-4321.'
                telefone.focus()
                return
            }
            entrar({telefone: telefone.value})
        } else entrar({senha: senha.value})
    })

    async function iniciar() {
        try {
            const resposta = await fetch('/clientes/google/configuracao', {cache: 'no-store'})
            if (!resposta.ok) return
            const config = await resposta.json()
            if (!config.clientId) return // Mantém o acesso tradicional quando não ativado.
            painel.hidden = false
            const script = document.createElement('script')
            script.src = 'https://accounts.google.com/gsi/client'
            script.async = true
            script.onerror = () => {aviso.textContent = 'Google indisponível agora. Use email e senha.'}
            script.onload = () => {
                window.google.accounts.id.initialize({client_id: config.clientId, auto_select: false,
                    callback: respostaGoogle => {
                        if (ocupado) return
                        limpar()
                        credential = respostaGoogle.credential
                        // Não decodificar nem confiar no perfil no navegador. O servidor verifica o token.
                        document.getElementById('conta-google').textContent = 'Conta Google confirmada.'
                        entrar()
                    }})
                window.google.accounts.id.renderButton(document.getElementById('botao-google'), {
                    type: 'standard', theme: 'filled_black', size: 'large', text: 'continue_with',
                    shape: 'pill', locale: 'pt-BR', width: Math.max(200, Math.min(350, Math.floor(painel.clientWidth ? painel.clientWidth - 40 : 240)))
                })
            }
            document.head.appendChild(script)
        } catch { /* Email e senha continuam disponíveis mesmo sem rede com o Google. */ }
    }
    iniciar()
})()
