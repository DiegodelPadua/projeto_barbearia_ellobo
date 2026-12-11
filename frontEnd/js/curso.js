(() => {
    const form=document.getElementById('form-interesse-curso'),feedback=document.getElementById('curso-feedback')
    const aleatoria=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('')
    const guardar=(nome)=>{try {let chave=sessionStorage.getItem(nome);if(!chave){chave=aleatoria();sessionStorage.setItem(nome,chave)}return chave}catch{return aleatoria()}}
    const visita=guardar('ellobo-curso-visita'),chave=guardar('ellobo-curso-form')
    const evento=tipo=>fetch('/curso/eventos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tipo,chave:visita}),keepalive:true}).catch(()=>{})
    void evento('pagina')
    document.getElementById('baixar-guia').addEventListener('click',()=>{void evento('pdf')})
    fetch('/curso').then(r=>r.json()).then(config=>{
        if(!config.publicado){form.hidden=true;feedback.textContent='Os cadastros estão pausados. Volte em breve para conhecer as próximas novidades.'}
    }).catch(()=>{feedback.textContent='Não foi possível consultar o curso agora. Tente atualizar a página.'})
    let cadastroId=null,enviando=false
    form.addEventListener('submit',async e=>{
        e.preventDefault();if(enviando)return
        const dados=Object.fromEntries(new FormData(form));dados.consentimento=form.elements.consentimento.checked;dados.chave=chave
        const botao=form.querySelector('button');enviando=true;botao.disabled=true;botao.textContent='Registrando…';feedback.textContent=''
        try{
            const resposta=await fetch('/curso/interesses',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(dados)})
            const resultado=await resposta.json();if(!resposta.ok)throw new Error(resultado.message)
            const destino=new URL(resultado.urlWhatsApp)
            if(destino.origin!=='https://wa.me')throw new Error('Não foi possível abrir o contato. Tente novamente.')
            cadastroId=resultado.id
            const contato=document.getElementById('conversar-curso');contato.href=destino.href
            form.hidden=true;document.getElementById('curso-confirmacao').hidden=false
            contato.focus()
        }catch(erro){feedback.textContent=erro.message||'Não foi possível registrar. Tente novamente.'}
        finally{enviando=false;botao.disabled=false;botao.textContent='Quero falar do curso'}
    })
    document.getElementById('conversar-curso').addEventListener('click',()=>{
        if(cadastroId)void fetch(`/curso/interesses/${cadastroId}/whatsapp`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chave}),keepalive:true}).catch(()=>{})
    })
})()
