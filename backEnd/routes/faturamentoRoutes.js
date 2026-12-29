const router=require('express').Router()
const {validarTokenAdmin}=require('../middlewares/autenticacao')
const store=require('../model/registroStore')
const financeiro=require('../model/faturamento')
router.use(validarTokenAdmin)
router.get('/resumo',async(request,response,next)=>{
    try {response.json(financeiro.resumo(await store.listar('agendamentos')))} catch(erro) {next(erro)}
})
router.get('/',async(request,response,next)=>{
    try {response.json(financeiro.calcular(await store.listar('agendamentos'),request.query.inicio,request.query.fim))}
    catch(erro) {if(erro.publica)return response.status(erro.status).json({message:erro.message});next(erro)}
})
module.exports=router
