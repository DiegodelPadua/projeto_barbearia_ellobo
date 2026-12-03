require('dotenv').config()
const path = require('path')
require('./config/jwt')
const express = require('express')
const cors = require('cors')

const servicoRoutes = require('./routes/servicoRoutes')
const colaboradorRoutes = require('./routes/colaboradorRoutes')
const horarioRoutes = require('./routes/horarioRoutes')
const bloqueioRoutes = require('./routes/bloqueioRoutes')
const clienteRoutes = require('./routes/clienteRoutes')
const agendamentoRoutes = require('./routes/agendamentoRoutes')

const app = express()

app.use(cors())
app.use(express.json({limit: '16kb'}))

app.use('/servicos', servicoRoutes)
app.use('/colaboradores', colaboradorRoutes)
app.use('/horarios', horarioRoutes)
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
    app.listen(porta, '0.0.0.0', function () {
        console.log(`EL LOBO iniciado na porta ${porta} com persistência MySQL`)
    })
}).catch(async erro => {
    console.error('Não foi possível iniciar o MySQL:', erro.code || 'CONFIGURACAO_INVALIDA')
    await store.pool.end()
    process.exitCode = 1
})
