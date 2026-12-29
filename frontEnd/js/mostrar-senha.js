;(() => {
    document.querySelectorAll('input[type="password"]').forEach(input => {
        const grupo = document.createElement('div')
        grupo.className = 'campo-senha'
        input.before(grupo)
        grupo.append(input)
        if (!input.getAttribute('aria-label') && !document.querySelector(`label[for="${input.id}"]`)) input.setAttribute('aria-label',input.placeholder || 'Senha')
        const botao = document.createElement('button')
        botao.type = 'button'
        botao.setAttribute('aria-controls', input.id)
        const ocultar = () => {input.type='password';botao.textContent='Mostrar';botao.setAttribute('aria-label','Mostrar senha');botao.setAttribute('aria-pressed','false')}
        ocultar()
        botao.addEventListener('click',()=>{
            const mostrar=input.type==='password'
            input.type=mostrar?'text':'password'
            botao.textContent=mostrar?'Ocultar':'Mostrar'
            botao.setAttribute('aria-label',mostrar?'Ocultar senha':'Mostrar senha')
            botao.setAttribute('aria-pressed',String(mostrar))
        })
        grupo.append(botao)
        input.form?.addEventListener('reset',ocultar)
        input.closest('dialog')?.addEventListener('close',ocultar)
    })
})()
