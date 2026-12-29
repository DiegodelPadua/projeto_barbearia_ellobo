const {dataValida}=require('./disponibilidade')
function periodos(agora=new Date()) {
    const hoje=agora.toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
    const semana=new Date(`${hoje}T12:00:00Z`);semana.setUTCDate(semana.getUTCDate()-(semana.getUTCDay()+6)%7)
    const fimSemana=new Date(semana);fimSemana.setUTCDate(fimSemana.getUTCDate()+6)
    const [ano,mes]=hoje.split('-').map(Number)
    const fimMes=new Date(Date.UTC(ano,mes,0,12)).toISOString().slice(0,10)
    return {hoje,dia:{inicio:hoje,fim:hoje},semana:{inicio:semana.toISOString().slice(0,10),fim:fimSemana.toISOString().slice(0,10)},
        mes:{inicio:`${ano}-${String(mes).padStart(2,'0')}-01`,fim:fimMes},ano:{inicio:`${ano}-01-01`,fim:`${ano}-12-31`}}
}
function calcular(registros,inicio,fim) {
    if(!dataValida(inicio)||!dataValida(fim)||inicio>fim) throw Object.assign(new Error('Informe um período válido, com início anterior ou igual ao fim.'),{status:400,publica:true})
    let centavos=0,quantidade=0
    const dias=new Map(),meses=new Map()
    for(const item of registros) {
        const valor=Number(item.servico?.preco)
        if(item.statusAgendamento!=='confirmado'||!dataValida(item.data)||item.data<inicio||item.data>fim||!Number.isFinite(valor)||valor<0) continue
        const cents=Math.round(valor*100)
        if(!Number.isSafeInteger(cents)||!Number.isSafeInteger(centavos+cents)) continue
        centavos+=cents;quantidade++
        for(const [mapa,chave] of [[dias,item.data],[meses,item.data.slice(0,7)]]) {
            const grupo=mapa.get(chave)||{periodo:chave,centavos:0,quantidade:0}
            grupo.centavos+=cents;grupo.quantidade++;mapa.set(chave,grupo)
        }
    }
    const agrupar=mapa=>[...mapa.values()].sort((a,b)=>a.periodo.localeCompare(b.periodo)).map(({periodo,centavos,quantidade})=>({periodo,total:centavos/100,quantidade}))
    return {inicio,fim,total:centavos/100,quantidade,ticketMedio:quantidade?Math.round(centavos/quantidade)/100:0,porDia:agrupar(dias),porMes:agrupar(meses)}
}
function resumo(registros,agora=new Date()) {
    const limites=periodos(agora),resultado={hoje:limites.hoje,periodos:limites}
    for(const tipo of ['dia','semana','mes','ano']) {
        const dados=calcular(registros,limites[tipo].inicio,limites[tipo].fim)
        resultado[tipo]={total:dados.total,quantidade:dados.quantidade}
    }
    return resultado
}
module.exports={calcular,resumo,periodos}
