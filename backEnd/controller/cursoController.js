const dao=require('../model/cursoDAO')
const store=require('../model/registroStore')
const chaveValida=valor=>typeof valor==='string'&&/^[a-f0-9]{32,64}$/.test(valor)
const telefone=valor=>{
    if (typeof valor!=='string'||!/^[+\d\s().-]+$/.test(valor.trim())) return null
    const digitos=valor.replace(/\D/g,'')
    if (valor.trim().startsWith('+')) return /^[1-9]\d{7,14}$/.test(digitos)?digitos:null
    if (/^55[1-9]\d{9,10}$/.test(digitos)) return digitos
    return /^[1-9]\d{9,10}$/.test(digitos)?`55${digitos}`:null
}
const publico=async(request,response)=>response.json(await dao.config())
const registrarEvento=async(request,response)=>{
    if (!['pagina','pdf'].includes(request.body.tipo)||!chaveValida(request.body.chave)) return response.status(400).json({message:'Evento inválido.'})
    await dao.evento(request.body.tipo,request.body.chave)
    return response.sendStatus(204)
}
const cadastrar=async(request,response)=>{
    const {nome,email='',experiencia,mensagem='',consentimento,chave}=request.body
    const numero=telefone(request.body.telefone)
    if (typeof nome!=='string'||nome.trim().length<2||nome.length>100||!numero||typeof email!=='string'||email.length>254||
        (email&&!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email))||!['iniciante','ja-corto','quero-conhecer'].includes(experiencia)||
        typeof mensagem!=='string'||mensagem.length>1000||consentimento!==true||!chaveValida(chave)) {
        return response.status(400).json({message:'Confira nome, WhatsApp com DDD e autorização para contato.'})
    }
    try {
        return response.status(201).json(await dao.cadastrar({nome:nome.trim(),telefone:numero,email:email.trim(),experiencia,mensagem:mensagem.trim()},chave))
    } catch(erro){if(erro.status===409)return response.status(409).json({message:erro.message});throw erro}
}
const whatsapp=async(request,response)=>{
    if (!chaveValida(request.body.chave)||!/^\d+$/.test(request.params.id)) return response.sendStatus(400)
    await dao.abriuWhatsApp(request.params.id,request.body.chave)
    return response.sendStatus(204)
}
const painel=async(request,response)=>response.json(await dao.listar())
const configurar=async(request,response)=>{
    const whatsapp=telefone(request.body.whatsapp)
    if(typeof request.body.publicado!=='boolean'||!whatsapp)return response.status(400).json({message:'Informe um WhatsApp válido com DDD.'})
    return response.json(await dao.salvarConfig({publicado:request.body.publicado,whatsapp}))
}
const status=async(request,response)=>{
    if(!['novo','contatado'].includes(request.body.status))return response.status(400).json({message:'Situação inválida.'})
    const ok=await store.atualizar('curso_interesses',request.params.id,{status:request.body.status})
    return response.status(ok?200:404).json({message:ok?'Situação atualizada.':'Interessado não encontrado.'})
}
const remover=async(request,response)=>{
    const ok=await store.remover('curso_interesses',request.params.id)
    return response.status(ok?200:404).json({message:ok?'Cadastro removido.':'Interessado não encontrado.'})
}
module.exports=require('../middlewares/assincrono')({publico,registrarEvento,cadastrar,whatsapp,painel,configurar,status,remover})
