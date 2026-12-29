require('dotenv').config()
const path = require('path')
require('./config/jwt')
const express = require('express')

const servicoRoutes = require('./routes/servicoRoutes')
const colaboradorRoutes = require('./routes/colaboradorRoutes')
const horarioRoutes = require('./routes/horarioRoutes')
const bloqueioRoutes = require('./routes/bloqueioRoutes')
const clienteRoutes = require('./routes/clienteRoutes')
const agendamentoRoutes = require('./routes/agendamentoRoutes')

const app = express()

app.disable('x-powered-by')
// Páginas e API são da mesma origem; não liberar leitura de dados por sites externos.
app.use((request, response, next) => {
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('X-Frame-Options', 'DENY')
    next()
})
app.use(['/clientes', '/colaboradores', '/agendamentos', '/bloqueios', '/expedientes', '/configuracao-agenda', '/curso', '/faturamento'], (request, response, next) => {
    response.setHeader('Cache-Control', 'no-store')
    next()
})
app.use(express.json({limit: '16kb'}))

app.use(require('./middlewares/autenticacao').validarSessaoCliente)
app.use('/recuperar-senha.html', (request,response,next)=>{response.setHeader('Cache-Control','no-store');response.setHeader('Referrer-Policy','no-referrer');next()})

app.use('/faturamento',require('./routes/faturamentoRoutes'))
app.use('/curso', require('./routes/cursoRoutes'))
app.use('/servicos', servicoRoutes)
app.use('/colaboradores', colaboradorRoutes)
app.use('/horarios', horarioRoutes)
app.use('/expedientes', require('./routes/expedienteRoutes'))
app.use('/configuracao-agenda', require('./routes/configuracaoAgendaRoutes'))
app.use('/bloqueios', bloqueioRoutes)
app.use('/clientes', clienteRoutes)
app.use('/agendamentos', agendamentoRoutes)

// Serve somente o front-end, sem expor código ou arquivos de dados.
app.use(express.static(path.join(__dirname, '../frontEnd')))

// Mensagens de erro não expõem SQL, registros pessoais ou credenciais.
app.use((erro, request, response, next) => {
    const codigo = erro.status >= 400 && erro.status < 500 ? erro.status : 503
    console.error('Falha na requisição:', erro.code || erro.type || 'ERRO_INTERNO')
    response.status(codigo).json({status: false, message: codigo < 500 ? 'Requisição inválida.' : 'Serviço temporariamente indisponível. Tente novamente.'})
})

const store = require('./model/registroStore')
const porta = process.env.PORT || 8080
// Só aceitar pedidos depois de conectar, criar as tabelas e concluir a inicialização.
store.inicializar().then(() => {
    require('./services/avisosEmail').iniciar()
    require('./services/lembretesEmail').iniciar()
    app.listen(porta, '0.0.0.0', function () {
        console.log(`EL LOBO iniciado na porta ${porta} com persistência MySQL`)
    })
}).catch(async erro => {
    console.error('Não foi possível iniciar o MySQL:', erro.code || 'CONFIGURACAO_INVALIDA')
    await store.pool.end()
    process.exitCode = 1
})
