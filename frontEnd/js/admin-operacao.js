document.addEventListener('DOMContentLoaded',()=>{
    const $=id=>document.getElementById(id)
    const moeda=valor=>Number(valor).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
    async function api(url,opcoes={}) {
        const resposta=await fetch(url,{...opcoes,headers:{'Content-Type':'application/json',Authorization:`Bearer ${localStorage.getItem('tokenAdmin')}`,...opcoes.headers}})
        if(resposta.status===401){localStorage.removeItem('tokenAdmin');localStorage.removeItem('colaboradorLogado');location.reload();throw new Error('Entre novamente.')}
        const dados=await resposta.json()
        if(!resposta.ok) throw Object.assign(new Error(dados.message || 'Não foi possível concluir.'),{status:resposta.status})
        return dados
    }
    const dialogo=$('dialog-agendar-cliente'),form=$('form-agendar-cliente'),modo=$('presencial-modo'),cliente=$('presencial-cliente')
    const servico=$('presencial-servico'),data=$('presencial-data'),hora=$('presencial-horario'),status=$('presencial-status'),confirmar=$('presencial-confirmar')
    let clientes=[],preferido='',consulta=0,consultando=false,salvando=false,abertura=0
    function alternarCliente(){
        const novo=modo.value==='novo'
        $('presencial-novo').hidden=!novo;$('presencial-existente').hidden=novo
        $('presencial-nome').required=novo;cliente.required=!novo
    }
    function renderizarClientes(selecionado=cliente.value){
        const encontrados=clientes.filter(c=>clienteCorrespondeBusca(c,$('presencial-busca').value))
        cliente.replaceChildren(new Option(encontrados.length?'Escolha o cliente':'Nenhum cliente encontrado',''))
        for(const c of encontrados) cliente.add(new Option(`${c.nome}${c.telefone?' · '+c.telefone:''}`,String(c.id)))
        if(encontrados.some(c=>String(c.id)===String(selecionado))) cliente.value=String(selecionado)
    }
    async function consultarHorarios(){
        const atual=++consulta
        const desejado=hora.value || preferido
        consultando=true;confirmar.disabled=true;hora.disabled=true
        hora.replaceChildren(new Option('Buscando horários…',''))
        try {
            if(!servico.value||!data.value){hora.replaceChildren(new Option('Escolha serviço e data',''));return}
            const dados=await api(`/horarios/disponiveis?${new URLSearchParams({data:data.value,idServico:servico.value})}`)
            if(atual!==consulta)return
            hora.replaceChildren(new Option(dados.horariosDisponiveis.length?'Escolha o horário':'Sem horário que comporte o serviço',''))
            for(const h of dados.horariosDisponiveis) hora.add(new Option(h,h))
            if(dados.horariosDisponiveis.includes(desejado)) hora.value=desejado
            else if(desejado) status.textContent='Esse horário não comporta o serviço escolhido. Selecione outro horário disponível.'
            preferido=''
        } catch(erro){if(atual===consulta){status.textContent=erro.message;hora.replaceChildren(new Option('Não foi possível consultar',''))}}
        finally {if(atual===consulta){consultando=false;hora.disabled=false;confirmar.disabled=salvando}}
    }
    window.abrirAgendamentoPresencial=async(dia,horario='')=>{
        const atual=++abertura
        form.reset();status.textContent='Carregando clientes e serviços…'
        preferido=horario;data.value=dia || new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
        clientes=[];renderizarClientes();servico.replaceChildren(new Option('Escolha o serviço',''));hora.replaceChildren(new Option('Escolha serviço e data',''))
        form.inert=true;alternarCliente()
        if(!dialogo.open)dialogo.showModal()
        try {
            const [cadastro,catalogo]=await Promise.all([api('/clientes'),api('/servicos')])
            if(atual!==abertura)return
            clientes=cadastro.clientes;renderizarClientes()
            modo.value=clientes.length?'existente':'novo';alternarCliente()
            for(const s of catalogo.servicos)servico.add(new Option(`${s.nome} · ${moeda(s.preco)} · ${s.duracao} min`,String(s.id)))
            status.textContent=''
        }catch(erro){status.textContent=erro.message}
        finally {if(atual===abertura)form.inert=false}
    }
    document.querySelectorAll('[data-agendar-cliente]').forEach(b=>b.addEventListener('click',()=>window.abrirAgendamentoPresencial($('data-agendamento-admin').value)))
    $('presencial-fechar').addEventListener('click',()=>dialogo.close())
    dialogo.addEventListener('cancel',e=>{if(salvando)e.preventDefault()})
    dialogo.addEventListener('close',()=>{abertura++;consulta++;consultando=false;form.reset();form.inert=false;confirmar.disabled=false})
    modo.addEventListener('change',alternarCliente)
    $('presencial-busca').addEventListener('input',()=>renderizarClientes())
    servico.addEventListener('change',consultarHorarios);data.addEventListener('change',consultarHorarios)
    form.addEventListener('submit',async e=>{
        e.preventDefault()
        if(salvando||consultando)return
        if(!hora.value||!servico.value){status.textContent='Escolha serviço, data e um horário disponível.';return}
        salvando=true;form.inert=true;confirmar.disabled=true;status.textContent='Confirmando agendamento…'
        try {
            let idCliente=Number(cliente.value)
            if(modo.value==='novo') {
                const dados=await api('/clientes/presencial',{method:'POST',body:JSON.stringify({nome:$('presencial-nome').value.trim(),telefone:$('presencial-telefone').value.trim(),email:$('presencial-email').value.trim()})})
                if(!clientes.some(c=>c.id===dados.cliente.id))clientes.push(dados.cliente)
                idCliente=dados.cliente.id;modo.value='existente';$('presencial-busca').value='';renderizarClientes(idCliente);alternarCliente()
                if(dados.existente){status.textContent=`Este email já pertence a ${dados.cliente.nome}. Confira o cliente selecionado e confirme novamente.`;return}
            }
            if(!Number.isSafeInteger(idCliente)||idCliente<1)throw new Error('Escolha um cliente para confirmar.')
            const registro=await api('/agendamentos',{method:'POST',body:JSON.stringify({idCliente,idServico:Number(servico.value),data:data.value,horario:hora.value})})
            const dia=registro.agendamento.data
            dialogo.close()
            window.dispatchEvent(new CustomEvent('admin-agendamento-criado',{detail:{data:dia}}))
        } catch(erro){status.textContent=erro.message;if(erro.status===409)await consultarHorarios()}
        finally {salvando=false;form.inert=false;confirmar.disabled=consultando}
    })

    let resumo=null,relatorio=null,numeroConsulta=0
    window.addEventListener('admin-resumo-financeiro',e=>{resumo=e.detail})
    const inicio=$('financeiro-inicio'),fim=$('financeiro-fim'),aviso=$('financeiro-status')
    async function limites(){if(!resumo||resumo.hoje!==new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}))resumo=await api('/faturamento/resumo');return resumo.periodos}
    function renderizarRelatorio(){
        const lista=$('financeiro-resultados');lista.replaceChildren()
        if(!relatorio)return
        const grupos=$('financeiro-grupo').value==='dia'?relatorio.porDia:relatorio.porMes
        if(!grupos.length){const p=document.createElement('p');p.className='estado-vazio';p.textContent='Nenhum agendamento confirmado neste período.';lista.append(p);return}
        for(const grupo of grupos){
            const linha=document.createElement('div');linha.className='financeiro-linha'
            const periodo=document.createElement('strong');periodo.textContent=grupo.periodo.length===7?grupo.periodo.split('-').reverse().join('/'):grupo.periodo.split('-').reverse().join('/')
            const quantidade=document.createElement('span');quantidade.textContent=`${grupo.quantidade} agendamento(s)`
            const valor=document.createElement('strong');valor.textContent=moeda(grupo.total)
            linha.append(periodo,quantidade,valor);lista.append(linha)
        }
    }
    async function carregarRelatorio(){
        const numero=++numeroConsulta
        aviso.textContent='Consultando faturamento…'
        try {
            if(!inicio.value||!fim.value){const periodo=(await limites()).mes;if(numero!==numeroConsulta)return;inicio.value=periodo.inicio;fim.value=periodo.fim}
            if(inicio.value>fim.value)throw new Error('A data inicial precisa ser anterior ou igual à final.')
            const dados=await api(`/faturamento?${new URLSearchParams({inicio:inicio.value,fim:fim.value})}`)
            if(numero!==numeroConsulta)return
            relatorio=dados
            $('financeiro-total').textContent=moeda(dados.total);$('financeiro-quantidade').textContent=dados.quantidade;$('financeiro-ticket').textContent=moeda(dados.ticketMedio)
            aviso.textContent=`Período: ${dados.inicio.split('-').reverse().join('/')} a ${dados.fim.split('-').reverse().join('/')}.`
            renderizarRelatorio()
        }catch(erro){if(numero===numeroConsulta){relatorio=null;$('financeiro-resultados').replaceChildren();for(const id of ['financeiro-total','financeiro-ticket'])$(id).textContent='—';$('financeiro-quantidade').textContent='—';aviso.textContent=erro.message}}
    }
    $('financeiro-ano').value=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}).slice(0,4)
    $('form-faturamento').addEventListener('submit',e=>{e.preventDefault();carregarRelatorio()})
    $('financeiro-grupo').addEventListener('change',renderizarRelatorio)
    document.querySelectorAll('[data-periodo-financeiro]').forEach(b=>b.addEventListener('click',async()=>{
        const numero=++numeroConsulta
        try{const periodo=(await limites())[b.dataset.periodoFinanceiro];if(numero!==numeroConsulta)return;inicio.value=periodo.inicio;fim.value=periodo.fim;carregarRelatorio()}catch(erro){if(numero===numeroConsulta)aviso.textContent=erro.message}
    }))
    $('financeiro-ver-ano').addEventListener('click',()=>{
        const ano=Number($('financeiro-ano').value)
        if(!Number.isInteger(ano)||ano<1900||ano>9999){aviso.textContent='Informe um ano válido entre 1900 e 9999.';return}
        inicio.value=`${ano}-01-01`;fim.value=`${ano}-12-31`;carregarRelatorio()
    })
    window.addEventListener('admin-financeiro-abrir',carregarRelatorio)
})
