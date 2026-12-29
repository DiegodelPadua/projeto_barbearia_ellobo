;(() => {
    const limparSessao = () => {localStorage.removeItem('tokenCliente');localStorage.removeItem('clienteLogado')}
    const senhaValida = senha => senha.trim().length >= 8 && new TextEncoder().encode(senha).length <= 72
    function conferir(nova,confirmacao,aviso) {
        if (!senhaValida(nova.value)) {aviso.textContent='Use pelo menos 8 caracteres e até 72 bytes na nova senha.';nova.focus();return false}
        if (nova.value!==confirmacao.value) {aviso.textContent='As senhas não conferem. Dá mais uma olhada!';confirmacao.focus();return false}
        return true
    }
    async function enviar(form,aviso,url,body,metodo='POST',token) {
        if (form.getAttribute('aria-busy')==='true') return null
        form.setAttribute('aria-busy','true');form.inert=true;aviso.textContent='Só um instante…'
        try {
            const resposta=await fetch(url,{method:metodo,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)})
            const dados=await resposta.json()
            aviso.textContent=dados.message || 'Não foi possível concluir. Tente novamente.'
            return resposta.ok ? dados : null
        } catch {aviso.textContent='Não foi possível conectar. Confira sua conexão e tente novamente.';return null}
        finally {form.inert=false;form.removeAttribute('aria-busy')}
    }
    const recuperar=document.getElementById('dialog-recuperar-senha')
    const alterar=document.getElementById('dialog-alterar-senha')
    function abrirRecuperacao() {
        if (alterar?.open) alterar.close()
        document.getElementById('aviso-recuperar-senha').textContent=''
        document.getElementById('email-recuperar').value=document.getElementById('login-email')?.value || ''
        recuperar.showModal()
    }
    document.getElementById('esqueci-senha')?.addEventListener('click',abrirRecuperacao)
    document.getElementById('recuperar-pela-conta')?.addEventListener('click',abrirRecuperacao)
    document.getElementById('btn-alterar-senha')?.addEventListener('click',()=>{
        document.getElementById('form-alterar-senha').reset()
        document.getElementById('aviso-alterar-senha').textContent=''
        alterar.showModal()
    })
    document.querySelectorAll('[data-fechar-senha]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()))
    for (const dialogo of [recuperar,alterar]) if(dialogo) {
        dialogo.addEventListener('cancel',e=>{if(dialogo.querySelector('form').getAttribute('aria-busy')==='true')e.preventDefault()})
        dialogo.addEventListener('close',()=>dialogo.querySelector('form').reset())
    }
    document.getElementById('form-recuperar-senha')?.addEventListener('submit',async e=>{
        e.preventDefault()
        await enviar(e.currentTarget,document.getElementById('aviso-recuperar-senha'),'/clientes/recuperar-senha',{email:document.getElementById('email-recuperar').value.trim()})
    })
    document.getElementById('form-alterar-senha')?.addEventListener('submit',async e=>{
        e.preventDefault()
        const aviso=document.getElementById('aviso-alterar-senha')
        const nova=document.getElementById('nova-senha-conta'),confirmacao=document.getElementById('confirmar-senha-conta')
        if (!conferir(nova,confirmacao,aviso)) return
        const resultado=await enviar(e.currentTarget,aviso,'/clientes/senha',{senhaAtual:document.getElementById('senha-atual').value,novaSenha:nova.value},'PUT',localStorage.getItem('tokenCliente'))
        if (resultado) {limparSessao();sessionStorage.setItem('aviso-senha',resultado.message);location.reload()}
    })
    const formNova=document.getElementById('form-nova-senha')
    if (formNova) {
        let token=new URLSearchParams(location.hash.slice(1)).get('token') || ''
        history.replaceState(null,'',location.pathname)
        const aviso=document.getElementById('aviso-nova-senha')
        if (!/^[a-f0-9]{64}$/.test(token)) {aviso.textContent='Link inválido ou incompleto. Peça outro link para recuperar seu acesso.';formNova.querySelector('button[type=submit]').disabled=true}
        formNova.addEventListener('submit',async e=>{
            e.preventDefault()
            const nova=document.getElementById('senha-recuperada'),confirmacao=document.getElementById('confirmar-recuperada')
            if (!conferir(nova,confirmacao,aviso)) return
            const resultado=await enviar(formNova,aviso,'/clientes/redefinir-senha',{token,novaSenha:nova.value})
            if (resultado) {
                token='';limparSessao();formNova.reset()
                formNova.querySelectorAll('input,button').forEach(c=>c.disabled=true)
                aviso.textContent=resultado.message
            }
        })
    }
    const mensagem=sessionStorage.getItem('aviso-senha')
    if (document.getElementById('form-login') && (mensagem || location.hash==='#entrar' || location.hash==='#recuperar')) {
        document.getElementById('btn-agendar').click()
        document.getElementById('mostrar-login').click()
        if (mensagem) {document.getElementById('login-aviso-senha').textContent=mensagem;sessionStorage.removeItem('aviso-senha')}
        if (location.hash==='#recuperar') abrirRecuperacao()
    }
})()
