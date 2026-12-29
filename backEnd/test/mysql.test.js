const test = require('node:test')
const assert = require('node:assert/strict')
const mysql = require('mysql2/promise')
const {spawn} = require('node:child_process')
const net = require('node:net')
const path = require('node:path')

// Requer servidor de testes explicitamente configurado; nunca usa DB_NAME de produção.
test('MySQL: fluxos HTTP, concorrência e persistência entre processos', {skip: !process.env.TEST_DB_HOST}, async t => {
    const chavePublica = process.env.TEST_DB_SERVER_PUBLIC_KEY_FILE ? require('node:fs').readFileSync(process.env.TEST_DB_SERVER_PUBLIC_KEY_FILE, 'utf8') : undefined
    const conexao = await mysql.createConnection({serverPublicKey: chavePublica, host: process.env.TEST_DB_HOST,
        port: Number(process.env.TEST_DB_PORT || 3306), user: process.env.TEST_DB_USER,
        password: process.env.TEST_DB_PASSWORD})
    const banco = `ellobo_test_${Date.now()}`
    await conexao.query(`CREATE DATABASE \`${banco}\` CHARACTER SET utf8mb4`)
    const processos = []
    const ambiente = {...process.env, GOOGLE_CLIENT_ID: '', EMAIL_ENABLED: 'false', NODE_ENV: 'production', JWT_SECRET: 'test-only-key-000000000000000000000000000000000',
        ADMIN_EMAIL: 'admin@example.test', ADMIN_PASSWORD: 'test-only-admin-password-123456',
        DB_HOST: process.env.TEST_DB_HOST, DB_PORT: process.env.TEST_DB_PORT || '3306',
        DB_SERVER_PUBLIC_KEY: chavePublica || '', DB_USER: process.env.TEST_DB_USER, DB_PASSWORD: process.env.TEST_DB_PASSWORD, DB_NAME: banco}
    t.after(async () => {
        for (const processo of processos) {
            if (processo.exitCode === null && processo.signalCode === null) {
                const saiu = new Promise(resolve => processo.once('exit', resolve))
                processo.kill(); await saiu
            }
        }
        await conexao.query(`DROP DATABASE \`${banco}\``)
        await conexao.end()
    })
    async function iniciar() {
        const porta = await new Promise(resolve => {
            const servidor = net.createServer()
            servidor.listen(0, '127.0.0.1', () => {const porta = servidor.address().port; servidor.close(() => resolve(porta))})
        })
        const processo = spawn(process.execPath, ['app.js'], {cwd: path.join(__dirname, '..'), env: {...ambiente, PORT: String(porta)}, stdio: ['ignore', 'pipe', 'pipe']})
        processos.push(processo)
        await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('Servidor não iniciou')), 20000)
            processo.stdout.on('data', dados => {
                if (dados.toString().includes('persistência MySQL')) {clearTimeout(timer); resolve()}
            })
            processo.once('exit', codigo => {clearTimeout(timer); reject(new Error(`Servidor encerrou: ${codigo}`))})
        })
        return {processo, url: `http://127.0.0.1:${porta}`}
    }
    let a = await iniciar()
    const b = await iniciar()
    async function req(servidor, rota, metodo = 'GET', dados, token) {
        const resposta = await fetch(servidor.url + rota, {method: metodo,
            headers: {'Content-Type': 'application/json', ...(token ? {Authorization: `Bearer ${token}`} : {})},
            ...(dados === undefined ? {} : {body: JSON.stringify(dados)})})
        const texto = await resposta.text()
        let body; try {body = JSON.parse(texto)} catch {body = texto}
        return {code: resposta.status, body, headers: resposta.headers}
    }
    const adminLogin = await req(a, '/colaboradores/login', 'POST', {email: ambiente.ADMIN_EMAIL, senha: ambiente.ADMIN_PASSWORD})
    assert.equal(adminLogin.code, 200)
    const admin = adminLogin.body.token
    // Cenários legados usam datas de janeiro/fevereiro; abrir o horizonte explicitamente no banco isolado.
    assert.equal((await req(a, '/configuracao-agenda', 'PUT', {semanas:12}, admin)).code,200)
    const usuarios = []
    for (let i = 0; i < 2; i++) {
        const res = await req(a, '/clientes/cadastro', 'POST', {nome: `Teste ${i}`, email: `${i}@example.test`, telefone: '000000000', senha: 'senha-teste-12345'})
        assert.equal(res.code, 201)
        usuarios.push(res.body)
    }
    const [clienteA, clienteB] = usuarios
    const token = clienteA.token
    await t.test('páginas, autenticação e ausência de arquivos de dados públicos', async () => {
        assert.equal((await req(a, '/')).code, 200)
        assert.equal((await req(a, '/admin.html')).code, 200)
        for (const rota of ['/agendamentos', '/clientes', '/colaboradores']) assert.equal((await req(a, rota)).code, 401)
        assert.equal((await req(a, '/database/clientes.json')).code, 404)
        assert.equal((await req(a, '/clientes/login', 'POST', {email: '0@EXAMPLE.TEST', senha: 'senha-teste-12345'})).code, 200)
    })
    await t.test('parser rejeita JSON inválido, excesso de tamanho e gzip corrompido sem derrubar a aplicação', async () => {
        const {gzipSync} = require('node:zlib')
        const grande = JSON.stringify({nome:'x'.repeat(20000)})
        for (const [body, headers, status] of [
            ['{invalido', {}, 400],
            [grande, {}, 413],
            [gzipSync(grande), {'Content-Encoding':'gzip'}, 413],
            [Buffer.from('gzip-invalido'), {'Content-Encoding':'gzip'}, 400]
        ]) {
            const resposta = await fetch(a.url+'/clientes/login', {method:'POST',
                headers:{'Content-Type':'application/json',...headers}, body, signal:AbortSignal.timeout(5000)})
            assert.equal(resposta.status,status)
            await resposta.text()
            assert.equal((await req(a,'/')).code,200)
        }
    })
    await t.test('todas as rotas administrativas recusam visitantes e clientes', async () => {
        const rotas = [
            ['POST','/clientes/presencial'],['GET','/faturamento'],['GET','/faturamento/resumo'],['GET', '/clientes'], ['GET', '/colaboradores'], ['GET', '/bloqueios'],
            ['GET', '/expedientes'], ['PUT', '/expedientes/2027-02-07'], ['DELETE', '/expedientes/2027-02-07'],
            ['GET', '/configuracao-agenda'], ['PUT', '/configuracao-agenda'],
            ['GET', '/curso/admin'], ['PUT', '/curso/admin/configuracao'], ['PUT', '/curso/admin/interesses/1'], ['DELETE', '/curso/admin/interesses/1'],
            ['POST', '/servicos'], ['PUT', '/servicos/1'], ['DELETE', '/servicos/1'],
            ['PUT', '/horarios/1'], ['POST', '/bloqueios'], ['DELETE', '/bloqueios/1'],
            ['PUT', '/agendamentos/1/remover-admin'], ['DELETE', '/agendamentos/1/remover-admin']
        ]
        for (const [metodo, rota] of rotas) {
            assert.equal((await req(a, rota, metodo)).code, 401, `${metodo} ${rota} sem sessão`)
            assert.equal((await req(a, rota, metodo, undefined, token)).code, 403, `${metodo} ${rota} com cliente`)
        }
        for (const rota of ['/clientes', '/colaboradores', '/bloqueios', '/agendamentos']) {
            assert.equal((await req(a, rota, 'HEAD')).code, 401)
        }
        for (const [metodo, rota] of [['POST', '/agendamentos'], ['PUT', '/agendamentos/1/cancelar'], ['PUT', '/agendamentos/1/reagendar']]) {
            assert.equal((await req(a, rota, metodo)).code, 401)
        }
        const protegida = await req(a, '/bloqueios', 'GET', undefined, admin)
        assert.equal(protegida.code, 200)
        assert.equal(protegida.headers.get('cache-control'), 'no-store')
        assert.equal(protegida.headers.get('access-control-allow-origin'), null)
        for (const rota of ['/servicos', '/horarios', '/horarios/disponiveis?data=2027-01-04']) {
            assert.equal((await req(a, rota)).code, 200, `consulta pública ${rota}`)
        }
    })
    await t.test('emails concorrentes são únicos no banco', async () => {
        const resultados = await Promise.all([a, b].map(s => req(s, '/clientes/cadastro', 'POST',
            {nome: 'Concorrente', email: 'concorrente@example.test', telefone: '000', senha: 'senha-teste-12345'})))
        assert.deepEqual(resultados.map(r => r.code).sort(), [201, 409])
    })
    const servicos = (await req(a, '/servicos')).body.servicos
    const idServico = servicos[0].id
    // Configura um dia conhecido para não depender do horário comercial dos dados iniciais.
    const horarios = (await req(a, '/horarios')).body.horarios
    const segunda = horarios.find(h => h.diaSemana === 'segunda')
    assert.equal((await req(a, `/horarios/${segunda.id}`, 'PUT', {trabalha: true, inicio: '09:00', fim: '18:00', intervalo: 30}, admin)).code, 200)
    const data = '2027-01-04'
    const reserva = horario => ({idCliente: clienteB.cliente.id, idServico, data, horario})
    let idReserva
    await t.test('duas instâncias disputam a mesma reserva: só uma confirma', async () => {
        const resultados = await Promise.all(Array.from({length: 12}, (_, i) => req(i % 2 ? a : b, '/agendamentos', 'POST', reserva('10:00'), token)))
        assert.equal(resultados.filter(r => r.code === 201).length, 1)
        assert.equal(resultados.filter(r => r.code === 409).length, 11)
        const registro = resultados.find(r => r.code === 201).body.agendamento
        idReserva = registro.id
        assert.equal(registro.cliente.id, clienteA.cliente.id)
    })
    await t.test('isolamento entre clientes e reserva fora da grade rejeitada', async () => {
        assert.deepEqual((await req(a, '/agendamentos', 'GET', undefined, clienteB.token)).body.agendamentos, [])
        assert.equal((await req(a, `/agendamentos/${idReserva}/cancelar`, 'PUT', undefined, clienteB.token)).code, 404)
        assert.equal((await req(a, `/agendamentos/${idReserva}/reagendar`, 'PUT', {data, horario: '11:00'}, clienteB.token)).code, 404)
        assert.equal((await req(a, '/agendamentos', 'POST', reserva('03:00'), token)).code, 409)
        assert.equal((await req(a, '/horarios/disponiveis?data=2027-02-31')).code, 400)
        assert.equal((await req(a, `/horarios/${segunda.id}`, 'PUT', {intervalo: 0}, admin)).code, 400)
    })
    await t.test('CRUD de serviços e bloqueios, horários e reagendamento preservam contratos', async () => {
        assert.equal((await req(a, `/horarios/${segunda.id}`, 'PUT', {trabalha: false, inicio: null, fim: null, intervalo: 30}, admin)).code, 200)
        assert.equal((await req(a, `/horarios/${segunda.id}`, 'PUT', {trabalha: true, inicio: '09:00', fim: '18:00', intervalo: 30}, admin)).code, 200)
        const novo = await req(a, '/servicos', 'POST', {nome: 'Serviço teste', preco: 50, duracao: 30}, admin)
        assert.equal(novo.code, 201)
        assert.equal((await req(b, `/servicos/${novo.body.servico.id}`, 'PUT', {preco: 55}, admin)).code, 200)
        const bloqueio = await req(a, '/bloqueios', 'POST', {data, horarioInicio: '12:00', horarioFim: '13:00', diaInteiro: false}, admin)
        assert.equal(bloqueio.code, 201)
        assert.equal((await req(b, '/agendamentos', 'POST', reserva('12:00'), token)).code, 409)
        assert.equal((await req(b, `/bloqueios/${bloqueio.body.bloqueio.id}`, 'DELETE', undefined, admin)).code, 200)
        assert.equal((await req(a, `/agendamentos/${idReserva}/reagendar`, 'PUT', {data, horario: '11:00'}, token)).code, 200)
        assert.equal((await req(a, `/agendamentos/${idReserva}/cancelar`, 'PUT', undefined, token)).code, 200)
        assert.equal((await req(b, '/agendamentos', 'POST', reserva('11:00'), token)).code, 201)
        assert.equal((await req(a, `/servicos/${novo.body.servico.id}`, 'DELETE', undefined, admin)).code, 200)
    })
    await t.test('reinício preserva clientes, reservas e alterações; seed não restaura serviços apagados', async () => {
        const servicoApagado = servicos.at(-1).id
        assert.equal((await req(a, `/servicos/${servicoApagado}`, 'DELETE', undefined, admin)).code, 200)
        const saiu = new Promise(resolve => a.processo.once('exit', resolve)); a.processo.kill(); await saiu
        a = await iniciar()
        assert.equal((await req(a, '/agendamentos', 'GET', undefined, token)).body.quantidade, 2)
        const clientes = (await req(a, '/clientes', 'GET', undefined, admin)).body.clientes
        assert.equal(clientes.length, 3)
        assert.ok(clientes.every(c => !('senha' in c)))
        assert.ok(!(await req(a, '/servicos')).body.servicos.some(s => s.id === servicoApagado))
        assert.equal((await req(a, '/horarios')).body.horarios.find(h => h.id === segunda.id).intervalo, 30)
    })
    await t.test('importação JSON é validada, transacional e não sobrescreve destino existente', async () => {
        const fs = require('node:fs')
        const diretorio = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'ellobo-import-'))
        const bancoImportacao = `${banco}_import`
        await conexao.query(`CREATE DATABASE \`${bancoImportacao}\` CHARACTER SET utf8mb4`)
        const importar = confirmar => new Promise(resolve => {
            const processo = spawn(process.execPath, ['scripts/importar-json.js', '--dir', diretorio, ...(confirmar ? ['--confirmar'] : [])],
                {cwd: path.join(__dirname, '..'), env: {...ambiente, DB_NAME: bancoImportacao}, stdio: 'ignore'})
            processo.once('exit', resolve)
        })
        try {
            for (const tipo of ['clientes', 'colaboradores', 'servicos', 'horarios', 'bloqueios', 'agendamentos']) {
                fs.writeFileSync(path.join(diretorio, `${tipo}.json`), JSON.stringify(tipo === 'servicos'
                    ? [{id: 1, nome: 'Serviço importado', preco: 50, duracao: 30}] : []))
            }
            const arquivoAgendamentos = path.join(diretorio, 'agendamentos.json')
            fs.writeFileSync(arquivoAgendamentos, JSON.stringify([1, 2].map(id => ({id, data: '2027-01-04', horario: '09:00', statusAgendamento: 'confirmado'}))))
            assert.equal(await importar(false), 0)
            assert.equal(await importar(true), 1) // Duplicidade de reserva reverte toda a importação.
            const [vazios] = await conexao.query(`SELECT COUNT(*) AS total FROM \`${bancoImportacao}\`.el_lobo_registros`)
            assert.equal(Number(vazios[0].total), 0)
            fs.writeFileSync(arquivoAgendamentos, '[]')
            assert.equal(await importar(true), 0)
            assert.equal(await importar(true), 1)
            const [linhas] = await conexao.query(`SELECT COUNT(*) AS total FROM \`${bancoImportacao}\`.el_lobo_registros`)
            assert.equal(Number(linhas[0].total), 1)
        } finally {
            await conexao.query(`DROP DATABASE \`${bancoImportacao}\``)
            fs.rmSync(diretorio, {recursive: true})
        }
    })

    await t.test('fila de email: cliente e admin, rollback e nova tentativa sem perder reserva', async () => {
        const codigo = await new Promise(resolve => {
            const processo = spawn(process.execPath, ['test/email-fila-helper.cjs'], {
                cwd: path.join(__dirname, '..'),
                env: {...ambiente, EMAIL_ENABLED: 'true', SMTP_HOST: 'localhost', SMTP_PORT: '465',
                    SMTP_USER: 'remetente@example.test', SMTP_PASS: 'somente-teste', EMAIL_ADMIN_TO: 'admin@example.test'},
                stdio: ['ignore', 'ignore', 'pipe']
            })
            let erros = ''
            processo.stderr.on('data', dados => {erros += dados.toString()})
            processo.once('exit', codigo => resolve({codigo, erros}))
        })
        assert.equal(codigo.codigo, 0, codigo.erros)
    })

    await t.test('renomeia Pezinho existente preservando ID, preço, duração e histórico', async () => {
        const antigo = (await req(a, '/servicos')).body.servicos[0]
        await conexao.execute(`UPDATE \`${banco}\`.el_lobo_registros SET conteudo = JSON_SET(conteudo, '$.nome', 'Pezinho') WHERE tipo = 'servicos' AND id = ?`, [antigo.id])
        await conexao.query(`DELETE FROM \`${banco}\`.el_lobo_meta WHERE chave = 'nome-acabamento-v1'`)
        const antes = (await req(a, '/agendamentos', 'GET', undefined, admin)).body.agendamentos
        const saiu = new Promise(resolve => a.processo.once('exit', resolve)); a.processo.kill(); await saiu
        a = await iniciar()
        const atualizado = (await req(a, '/servicos')).body.servicos.find(item => item.id === antigo.id)
        assert.equal(atualizado.nome, 'Acabamento')
        assert.equal(atualizado.preco, antigo.preco)
        assert.equal(atualizado.duracao, antigo.duracao)
        assert.deepEqual((await req(a, '/agendamentos', 'GET', undefined, admin)).body.agendamentos, antes)
    })

    await t.test('reservas consecutivas respeitam duração, bloqueios e concorrência de horários diferentes', async () => {
        const curto = (await req(a, '/servicos')).body.servicos[0]
        const longo = (await req(a, '/servicos', 'POST', {nome: 'Teste 60 minutos', preco: 80, duracao: 60}, admin)).body.servico
        const medio = (await req(a, '/servicos', 'POST', {nome: 'Teste 35 minutos', preco: 50, duracao: 35}, admin)).body.servico
        const marcar = (servidor, data, horario, idServico) => req(servidor, '/agendamentos', 'POST', {data, horario, idServico}, token)
        const primeira = await marcar(a, '2027-01-11', '10:00', longo.id)
        assert.equal(primeira.code, 201)
        const disponiveis = await req(a, `/horarios/disponiveis?data=2027-01-11&idServico=${curto.id}`)
        assert.ok(!disponiveis.body.horariosDisponiveis.includes('10:30'))
        assert.equal((await marcar(b, '2027-01-11', '10:30', curto.id)).code, 409)
        assert.equal((await marcar(b, '2027-01-11', '11:00', curto.id)).code, 201)
        assert.equal((await req(a, `/agendamentos/${primeira.body.agendamento.id}/reagendar`, 'PUT', {data:'2027-01-11', horario:'10:30'}, token)).code, 409)
        const consultaPropria = `/horarios/disponiveis?data=2027-01-11&idAgendamento=${primeira.body.agendamento.id}`
        assert.equal((await req(a, consultaPropria)).code, 401)
        assert.equal((await req(a, consultaPropria, 'GET', undefined, clienteB.token)).code, 404)
        assert.ok((await req(a, consultaPropria, 'GET', undefined, token)).body.horariosDisponiveis.includes('10:00'))
        assert.equal((await marcar(a, '2027-01-18', '10:00', medio.id)).code, 201)
        const encaixes = (await req(a, `/horarios/disponiveis?data=2027-01-18&idServico=${curto.id}`)).body.horariosDisponiveis
        assert.ok(encaixes.includes('10:35'))
        assert.equal((await marcar(b, '2027-01-18', '10:35', curto.id)).code, 201)
        assert.equal((await marcar(a, '2027-01-18', '17:30', longo.id)).code, 409)
        assert.equal((await req(a, '/bloqueios', 'POST', {data:'2027-01-11', horarioInicio:'12:00', horarioFim:'13:00', diaInteiro:false}, admin)).code, 201)
        assert.equal((await marcar(a, '2027-01-11', '11:30', longo.id)).code, 409)
        const concorrentes = await Promise.all([marcar(a, '2027-01-25', '09:00', longo.id), marcar(b, '2027-01-25', '09:30', curto.id)])
        assert.deepEqual(concorrentes.map(r => r.code).sort(), [201, 409])
        assert.equal((await req(a, '/servicos', 'POST', {nome:'Inválido', preco:50, duracao:0}, admin)).code, 400)
    })

    await t.test('data específica abre domingo, protege reservas e persiste sem mudar regra semanal', async () => {
        const data = '2027-02-07'
        const servico = (await req(a, '/servicos')).body.servicos.find(item => Number(item.duracao) === 30)
        const url = `/horarios/disponiveis?data=${data}&idServico=${servico.id}`
        const domingo = (await req(a, '/horarios')).body.horarios.find(item => item.diaSemana === 'domingo')
        assert.equal((await req(a, `/horarios/${domingo.id}`, 'PUT', {trabalha:false, inicio:null, fim:null}, admin)).code, 200)
        assert.deepEqual((await req(a, url)).body.horariosDisponiveis, [])
        assert.equal((await req(a, `/expedientes/${data}`, 'PUT', {inicio:'09:00',fim:'13:00',intervalo:30}, admin)).code, 200)
        const publico = (await req(a, '/horarios')).body
        assert.ok(publico.datasEspecificas.some(item => item.data === data && item.inicio === '09:00'))
        assert.equal(publico.horarios.find(item => item.id === domingo.id).trabalha, false)
        assert.ok((await req(a, url)).body.horariosDisponiveis.includes('10:00'))
        assert.deepEqual((await req(a, `/horarios/disponiveis?data=2027-02-14&idServico=${servico.id}`)).body.horariosDisponiveis, [])
        const reserva = await req(a, '/agendamentos', 'POST', {data,horario:'10:00',idServico:servico.id}, token)
        assert.equal(reserva.code,201)
        assert.equal((await req(a, `/expedientes/${data}`, 'PUT', {inicio:'11:00',fim:'13:00',intervalo:30}, admin)).code,409)
        assert.equal((await req(a, `/expedientes/${data}`, 'DELETE', undefined, admin)).code,409)
        assert.equal((await req(a, `/agendamentos/${reserva.body.agendamento.id}/cancelar`, 'PUT', undefined, token)).code,200)
        assert.equal((await req(a, `/expedientes/${data}`, 'DELETE', undefined, admin)).code,200)
        assert.deepEqual((await req(a, url)).body.horariosDisponiveis,[])
        const alteracoes = await Promise.all([a,b].map(servidor => req(servidor, `/expedientes/${data}`, 'PUT', {inicio:'09:00',fim:'13:00',intervalo:30}, admin)))
        assert.ok(alteracoes.every(item => item.code === 200))
        assert.equal((await req(a, '/expedientes', 'GET', undefined, admin)).body.datasEspecificas.filter(item => item.data === data).length,1)
        assert.equal((await req(a, '/bloqueios', 'POST', {data,horarioInicio:'10:00',horarioFim:'11:00',diaInteiro:false}, admin)).code,201)
        assert.ok(!(await req(a,url)).body.horariosDisponiveis.includes('10:00'))
        assert.ok((await req(a,url)).body.horariosDisponiveis.includes('11:00'))
        assert.equal((await req(a, '/expedientes/2027-02-30', 'PUT', {inicio:'09:00',fim:'13:00',intervalo:30}, admin)).code,400)
        assert.equal((await req(a, '/expedientes/2020-01-01', 'PUT', {inicio:'09:00',fim:'13:00',intervalo:30}, admin)).code,400)
        assert.equal((await req(a, `/expedientes/${data}`, 'PUT', {inicio:'13:00',fim:'09:00',intervalo:30}, admin)).code,400)
        const saiu = new Promise(resolve => a.processo.once('exit', resolve)); a.processo.kill(); await saiu
        a = await iniciar()
        assert.ok((await req(a,url)).body.horariosDisponiveis.includes('11:00'))
        assert.equal((await req(a,'/horarios')).body.horarios.find(item => item.id === domingo.id).trabalha,false)
    })

    await t.test('janela semanal bloqueia cliente no servidor, libera extras e permite configuração administrativa', async () => {
        const antes = (await req(a, '/agendamentos', 'GET', undefined, admin)).body.quantidade
        assert.equal((await req(a, '/configuracao-agenda', 'PUT', {semanas:0}, admin)).code,400)
        assert.equal((await req(a, '/configuracao-agenda', 'PUT', {semanas:13}, admin)).code,400)
        const padrao = await req(a, '/configuracao-agenda', 'PUT', {semanas:1}, admin)
        assert.equal(padrao.code,200)
        const janela = padrao.body.janelaAgendamento
        // Isolar de reservas fixas de segunda-feira usadas em outros cenários.
        const quarta=(await req(a,'/horarios')).body.horarios.find(h=>h.diaSemana==='quarta')
        assert.equal((await req(a,`/horarios/${quarta.id}`,'PUT',{trabalha:true,inicio:'09:00',fim:'18:00',intervalo:30},admin)).code,200)
        const seguinte = new Date(`${janela.ultimaData}T12:00:00Z`); seguinte.setUTCDate(seguinte.getUTCDate()+3)
        const data = seguinte.toISOString().slice(0,10)
        const outra = new Date(seguinte); outra.setUTCDate(outra.getUTCDate()+7)
        const outraData = outra.toISOString().slice(0,10)
        const curto = (await req(a,'/servicos')).body.servicos.find(item=>Number(item.duracao)===30)
        const url = `/horarios/disponiveis?data=${data}&idServico=${curto.id}`
        assert.deepEqual((await req(a,url)).body.horariosDisponiveis,[])
        assert.ok((await req(a,url,'GET',undefined,admin)).body.horariosDisponiveis.includes('09:00'))
        assert.equal((await req(a,'/agendamentos','POST',{data,horario:'10:00',idServico:curto.id,ignorarJanela:true,tipo:'admin'},token)).code,409)
        assert.deepEqual((await req(a,url+'&ignorarJanela=true')).body.horariosDisponiveis,[])
        const publico = (await req(a,'/horarios')).body
        assert.ok(!publico.datasDisponiveis.includes(data))
        assert.equal(publico.janelaAgendamento.semanas,1)
        assert.equal((await req(a,`/expedientes/${data}`,'PUT',{inicio:'09:00',fim:'13:00',intervalo:30},admin)).code,200)
        assert.ok((await req(a,'/horarios')).body.datasDisponiveis.includes(data))
        const reserva = await req(a,'/agendamentos','POST',{data,horario:'10:00',idServico:curto.id},token)
        assert.equal(reserva.code,201)
        assert.equal((await req(a,`/agendamentos/${reserva.body.agendamento.id}/reagendar`,'PUT',{data:outraData,horario:'10:00'},token)).code,409)
        assert.equal((await req(a,'/agendamentos','GET',undefined,admin)).body.quantidade,antes+1)
        assert.equal((await req(a,'/configuracao-agenda','PUT',{semanas:4},admin)).code,200)
        assert.ok((await req(a,'/horarios')).body.datasDisponiveis.includes(outraData))
        const saiu = new Promise(resolve=>a.processo.once('exit',resolve));a.processo.kill();await saiu
        a = await iniciar()
        assert.equal((await req(a,'/configuracao-agenda','GET',undefined,admin)).body.janelaAgendamento.semanas,4)
        assert.equal((await req(a,'/agendamentos','GET',undefined,admin)).body.quantidade,antes+1)
    })

    await t.test('curso registra cliques anônimos e contatos consentidos com acesso administrativo', async () => {
        const chave='a'.repeat(48),visita='b'.repeat(48)
        assert.equal((await req(a,'/curso')).body.whatsapp,'5511951752200')
        assert.equal((await req(a,'/curso/eventos','POST',{tipo:'pagina',chave:visita})).code,204)
        assert.equal((await req(b,'/curso/eventos','POST',{tipo:'pagina',chave:visita})).code,204)
        assert.equal((await req(a,'/curso/eventos','POST',{tipo:'pdf',chave:visita})).code,204)
        const payload={nome:'Interessado Teste',telefone:'(11) 98765-4321',email:'aluno@example.test',experiencia:'iniciante',mensagem:'Quero entender as máquinas.',consentimento:true,chave}
        assert.equal((await req(a,'/curso/interesses','POST',{...payload,consentimento:false})).code,400)
        assert.equal((await req(a,'/curso/interesses','POST',{...payload,telefone:'123'})).code,400)
        const cadastro=await req(a,'/curso/interesses','POST',payload)
        assert.equal(cadastro.code,201)
        const url=new URL(cadastro.body.urlWhatsApp)
        assert.equal(url.origin,'https://wa.me');assert.equal(url.pathname,'/5511951752200')
        assert.ok(url.searchParams.get('text').includes('Interessado Teste'))
        assert.equal((await req(b,'/curso/interesses','POST',payload)).body.id,cadastro.body.id)
        await req(a,`/curso/interesses/${cadastro.body.id}/whatsapp`,'POST',{chave:'c'.repeat(48)})
        let painel=(await req(a,'/curso/admin','GET',undefined,admin)).body
        assert.equal(painel.interessados.length,1);assert.equal(painel.interessados[0].whatsappAbertoEm,null)
        assert.equal(painel.resumo.visitas,1);assert.equal(painel.resumo.downloads,1)
        assert.ok(!('chaveHash' in painel.interessados[0]));assert.ok(painel.interessados[0].consentimentoEm)
        assert.equal((await req(a,`/curso/interesses/${cadastro.body.id}/whatsapp`,'POST',{chave})).code,204)
        assert.equal((await req(a,`/curso/admin/interesses/${cadastro.body.id}`,'PUT',{status:'contatado'},admin)).code,200)
        painel=(await req(a,'/curso/admin','GET',undefined,admin)).body
        assert.equal(painel.resumo.whatsapp,1);assert.equal(painel.interessados[0].status,'contatado')
        assert.equal((await req(a,'/curso/admin/configuracao','PUT',{publicado:false,whatsapp:'11951752200'},admin)).code,200)
        assert.equal((await req(a,'/curso/interesses','POST',payload)).code,409)
        assert.equal((await req(a,'/curso/admin/configuracao','PUT',{publicado:true,whatsapp:'11951752200'},admin)).code,200)
        const saiu=new Promise(resolve=>a.processo.once('exit',resolve));a.processo.kill();await saiu;a=await iniciar()
        assert.equal((await req(a,'/curso/admin','GET',undefined,admin)).body.interessados.length,1)
        assert.equal((await req(a,`/curso/admin/interesses/${cadastro.body.id}`,'DELETE',undefined,admin)).code,200)
        assert.equal((await req(a,'/curso/admin','GET',undefined,admin)).body.interessados.length,0)
    })

    await t.test('Google preserva contas, exige vínculo comprovado e salva cadastro uma única vez', async () => {
        assert.deepEqual((await req(a,'/clientes/google/configuracao')).body,{clientId:null})
        assert.equal((await req(a,'/clientes/google','POST',{credential:'falso',email:'admin@example.test',tipo:'admin'})).code,503)
        await new Promise((resolve,reject)=>{
            const helper=spawn(process.execPath,['test/google-mysql-helper.cjs'],{cwd:path.join(__dirname,'..'),env:{...ambiente,GOOGLE_CLIENT_ID:''},stdio:['ignore','pipe','pipe']})
            let saida='';helper.stdout.on('data',d=>saida+=d);helper.stderr.on('data',d=>saida+=d)
            helper.once('error',reject)
            helper.once('exit',codigo=>codigo===0&&saida.includes('google-mysql-ok')?resolve():reject(new Error(saida)))
        })
        assert.equal((await req(a,'/clientes/login','POST',{email:'google-novo@example.test',senha:'qualquer'})).code,401)
        const tradicional=await req(a,'/clientes/login','POST',{email:'0@example.test',senha:'senha-teste-12345'})
        assert.equal(tradicional.code,200)
        assert.equal((await req(a,'/clientes','GET',undefined,tradicional.body.token)).code,403)
        const clientes=(await req(a,'/clientes','GET',undefined,admin)).body.clientes
        assert.equal(clientes.filter(c=>c.email==='google-novo@example.test').length,1)
        assert.ok(clientes.every(c=>!('senha' in c)))
    })

    await t.test('combos somam preços no servidor e protegem todo o atendimento na reserva e no reagendamento', async () => {
        async function componente(nome,preco) {
            const existente=(await req(a,'/servicos')).body.servicos.find(s=>s.nome===nome)
            return existente || (await req(a,'/servicos','POST',{nome,preco,duracao:30},admin)).body.servico
        }
        const corte=await componente('Corte Simples',50),barba=await componente('Barba',45),sobrancelha=await componente('Sobrancelha',15)
        const listar=async()=>(await req(a,'/servicos')).body.servicos.filter(s=>s.tipo==='combo')
        let combos=await listar()
        assert.equal(combos.length,2)
        const simples=combos.find(s=>s.duracao===40),completo=combos.find(s=>s.duracao===45)
        assert.equal(simples.preco,Number(corte.preco)+Number(barba.preco))
        assert.equal(completo.preco,simples.preco+Number(sobrancelha.preco))
        for(const metodo of ['PUT','DELETE']) assert.equal((await req(a,`/servicos/${simples.id}`,metodo,{preco:1,duracao:1},admin)).code,409)
        const data='2027-02-15'
        assert.equal((await req(a,`/expedientes/${data}`,'PUT',{inicio:'09:00',fim:'18:00',intervalo:30},admin)).code,200)
        const marcar=(servidor,horario,idServico)=>req(servidor,'/agendamentos','POST',{data,horario,idServico,preco:1,duracao:1},token)
        assert.equal((await marcar(a,'10:30',barba.id)).code,201)
        for(const combo of combos) {
            const livres=(await req(a,`/horarios/disponiveis?data=${data}&idServico=${combo.id}`)).body.horariosDisponiveis
            assert.ok(!livres.includes('10:00'))
            assert.equal((await marcar(a,'10:00',combo.id)).code,409)
            assert.equal((await marcar(a,'17:30',combo.id)).code,409)
        }
        const reserva=await marcar(a,'11:00',simples.id)
        assert.equal(reserva.code,201)
        assert.equal(reserva.body.agendamento.servico.duracao,40)
        assert.equal(reserva.body.agendamento.servico.preco,simples.preco)
        const livres=(await req(b,`/horarios/disponiveis?data=${data}&idServico=${barba.id}`)).body.horariosDisponiveis
        assert.ok(!livres.includes('11:30'));assert.ok(livres.includes('11:40'))
        assert.equal((await marcar(b,'11:30',barba.id)).code,409)
        assert.equal((await marcar(b,'11:40',completo.id)).code,201)
        assert.equal((await req(a,`/agendamentos/${reserva.body.agendamento.id}/reagendar`,'PUT',{data,horario:'10:00'},token)).code,409)
        assert.equal((await req(a,'/bloqueios','POST',{data,horarioInicio:'13:35',horarioFim:'14:00',diaInteiro:false},admin)).code,201)
        assert.equal((await marcar(a,'13:00',completo.id)).code,409)
        const concorrentes=await Promise.all([marcar(a,'15:00',completo.id),marcar(b,'15:30',barba.id)])
        assert.deepEqual(concorrentes.map(r=>r.code).sort(),[201,409])
        assert.equal((await req(a,`/servicos/${corte.id}`,'PUT',{preco:60.25},admin)).code,200)
        combos=await listar()
        assert.equal(combos.find(s=>s.id===simples.id).preco,60.25+Number(barba.preco))
        assert.equal((await req(a,'/agendamentos','GET',undefined,token)).body.agendamentos.find(s=>s.id===reserva.body.agendamento.id).servico.preco,simples.preco)
        const saiu=new Promise(resolve=>a.processo.once('exit',resolve));a.processo.kill();await saiu;a=await iniciar()
        assert.equal((await listar()).find(s=>s.id===simples.id).duracao,40)
        assert.equal((await req(a,`/servicos/${barba.id}`,'DELETE',undefined,admin)).code,200)
        assert.equal((await listar()).length,0)
        assert.equal((await marcar(a,'16:00',simples.id)).code,404)
        assert.ok((await req(a,'/agendamentos','GET',undefined,token)).body.agendamentos.some(s=>s.id===reserva.body.agendamento.id))
    })

    await t.test('recuperação e troca de senha: email, uso único, expiração, revogação e isolamento', async () => {
        const registro=await req(a,'/clientes/cadastro','POST',{nome:'Senha Teste',email:'senha@example.test',telefone:'11987654321',senha:'senha-inicial-123'})
        assert.equal(registro.code,201)
        const id=registro.body.cliente.id,tokenAntigo=registro.body.token
        assert.equal((await req(a,'/clientes/recuperar-senha','POST',{email:'senha@example.test'})).code,503)
        Object.assign(ambiente,{EMAIL_ENABLED:'true',SMTP_HOST:'127.0.0.1',SMTP_PORT:'465',SMTP_USER:'envio@example.test',SMTP_PASS:'somente-teste-local',EMAIL_ADMIN_TO:'admin@example.test'})
        const saiu=new Promise(resolve=>a.processo.once('exit',resolve));a.processo.kill();await saiu;a=await iniciar()
        const resposta=await req(a,'/clientes/recuperar-senha','POST',{email:'senha@example.test'})
        const desconhecido=await req(a,'/clientes/recuperar-senha','POST',{email:'ausente@example.test'})
        assert.equal(resposta.code,202);assert.deepEqual(resposta.body,desconhecido.body)
        await req(a,'/clientes/recuperar-senha','POST',{email:'senha@example.test'})
        const [emails]=await conexao.execute(`SELECT mensagem FROM \`${banco}\`.el_lobo_emails WHERE destinatario_tipo='senha' AND destinatario='senha@example.test'`)
        assert.equal(emails.length,1)
        const segredo=emails[0].mensagem.match(/#token=([a-f0-9]{64})/)[1]
        const [guardados]=await conexao.execute(`SELECT token_hash FROM \`${banco}\`.el_lobo_recuperacao WHERE cliente_id=?`,[id])
        assert.notEqual(guardados[0].token_hash,segredo)
        assert.equal((await req(a,'/clientes/redefinir-senha','POST',{token:segredo,novaSenha:'curta'})).code,400)
        const redefinir=()=>req(a,'/clientes/redefinir-senha','POST',{token:segredo,novaSenha:'senha-renovada-123'})
        const disputas=await Promise.all([redefinir(),redefinir()])
        assert.deepEqual(disputas.map(r=>r.code).sort(),[200,400])
        assert.equal((await req(b,'/agendamentos','GET',undefined,tokenAntigo)).code,401)
        assert.equal((await req(a,'/clientes/login','POST',{email:'senha@example.test',senha:'senha-inicial-123'})).code,401)
        const login=await req(a,'/clientes/login','POST',{email:'senha@example.test',senha:'senha-renovada-123'})
        assert.equal(login.code,200)
        assert.equal((await req(a,'/clientes/senha','PUT',{senhaAtual:'errada',novaSenha:'outra-senha-123'},login.body.token)).code,400)
        assert.equal((await req(a,'/clientes/senha','PUT',{senhaAtual:'senha-renovada-123',novaSenha:'outra-senha-123'})).code,401)
        assert.equal((await req(a,'/clientes/senha','PUT',{senhaAtual:'senha-renovada-123',novaSenha:'outra-senha-123'},admin)).code,403)
        assert.equal((await req(a,'/clientes/senha','PUT',{idCliente:clienteB.cliente.id,senhaAtual:'senha-renovada-123',novaSenha:'outra-senha-123'},login.body.token)).code,200)
        assert.equal((await req(b,'/agendamentos','GET',undefined,login.body.token)).code,401)
        assert.equal((await req(a,'/clientes/login','POST',{email:'1@example.test',senha:'senha-teste-12345'})).code,200)
        assert.equal((await req(a,'/clientes/login','POST',{email:'senha@example.test',senha:'outra-senha-123'})).code,200)
        await req(a,'/clientes/recuperar-senha','POST',{email:'senha@example.test'})
        await conexao.execute(`UPDATE \`${banco}\`.el_lobo_recuperacao SET expira_em=DATE_SUB(NOW(),INTERVAL 1 MINUTE) WHERE cliente_id=?`,[id])
        const [novos]=await conexao.execute(`SELECT mensagem FROM \`${banco}\`.el_lobo_emails WHERE destinatario_tipo='senha' AND destinatario='senha@example.test' ORDER BY id DESC LIMIT 1`)
        const expirado=novos[0].mensagem.match(/#token=([a-f0-9]{64})/)[1]
        assert.equal((await req(a,'/clientes/redefinir-senha','POST',{token:expirado,novaSenha:'nova-expirada-123'})).code,400)
        const pagina=await req(a,'/recuperar-senha.html')
        assert.equal(pagina.code,200);assert.equal(pagina.headers.get('referrer-policy'),'no-referrer')
        assert.equal(pagina.headers.get('cache-control'),'no-store')
        await req(a,'/clientes/recuperar-senha','POST',{email:'google-novo@example.test'})
        const terminou=new Promise(resolve=>a.processo.once('exit',resolve));a.processo.kill();await terminou
        await conexao.query(`UPDATE \`${banco}\`.el_lobo_emails SET estado='pendente',trava=NULL,proxima_tentativa=NOW() WHERE destinatario_tipo='senha' AND estado IN ('pendente','processando')`)
        await new Promise((resolve,reject)=>{
            const helper=spawn(process.execPath,['test/senha-fila-helper.cjs'],{cwd:path.join(__dirname,'..'),env:ambiente,stdio:['ignore','pipe','pipe']})
            let saida='';helper.stdout.on('data',d=>saida+=d);helper.stderr.on('data',d=>saida+=d)
            helper.once('error',reject);helper.once('exit',codigo=>codigo===0&&saida.includes('senha-fila-ok')?resolve():reject(new Error(saida)))
        })
        ambiente.EMAIL_ENABLED='false';a=await iniciar()
        assert.equal((await req(a,'/clientes/login','POST',{email:'google-novo@example.test',senha:'google-com-senha-123'})).code,200)

    })

    await t.test('lembretes: 30 minutos, destinatário, concorrência, cancelamento, remarcação e tentativas',async()=>{
        await new Promise((resolve,reject)=>{
            const helper=spawn(process.execPath,['test/lembretes-fila-helper.cjs'],{cwd:path.join(__dirname,'..'),
                env:{...ambiente,EMAIL_ENABLED:'true',SMTP_HOST:'127.0.0.1',SMTP_PORT:'465',SMTP_USER:'envio@example.test',SMTP_PASS:'teste-local',EMAIL_ADMIN_TO:'admin@example.test'},stdio:['ignore','pipe','pipe']})
            let saida='';helper.stdout.on('data',d=>saida+=d);helper.stderr.on('data',d=>saida+=d)
            helper.once('error',reject);helper.once('exit',codigo=>codigo===0&&saida.includes('lembretes-fila-ok')?resolve():reject(new Error(saida)))
        })
    })

    await t.test('administrador cadastra cliente sem senha e agenda pela disponibilidade; faturamento usa reservas confirmadas',async()=>{
        const presencial=await req(a,'/clientes/presencial','POST',{nome:'Cliente de balcão',tipo:'admin',senha:'nao-deve-ser-criada'},admin)
        assert.equal(presencial.code,201);assert.equal(presencial.body.cliente.email,null)
        assert.equal(presencial.body.token,undefined);assert.equal(presencial.body.cliente.senha,undefined)
        assert.equal((await req(a,'/clientes/presencial','POST',{nome:'Outro sem email'},admin)).code,201)
        assert.equal((await req(a,'/clientes/presencial','POST',{nome:'Cliente com email',email:'balcao@example.test',telefone:'(11) 98765-4321'},admin)).code,201)
        const repetido=await req(a,'/clientes/presencial','POST',{nome:'Não sobrescrever',email:'BALCAO@example.test'},admin)
        assert.equal(repetido.code,200);assert.equal(repetido.body.existente,true);assert.equal(repetido.body.cliente.nome,'Cliente com email')
        assert.equal((await req(a,'/clientes/presencial','POST',{nome:'Inválido',email:'nao-email'},admin)).code,400)
        assert.equal((await req(a,'/clientes/presencial','POST',{nome:'Inválido',telefone:'123'},admin)).code,400)
        const servico=(await req(a,'/servicos','POST',{nome:'Serviço financeiro',preco:37.25,duracao:45},admin)).body.servico
        const data='2030-03-10'
        assert.equal((await req(a,`/expedientes/${data}`,'PUT',{inicio:'14:00',fim:'16:00',intervalo:30},admin)).code,200)
        const marcar=(horario,idCliente)=>req(a,'/agendamentos','POST',{idCliente,idServico:servico.id,data,horario},admin)
        const primeiro=await marcar('14:00',presencial.body.cliente.id)
        assert.equal(primeiro.code,201)
        assert.equal((await marcar('14:30',repetido.body.cliente.id)).code,409)
        const segundo=await marcar('15:00',repetido.body.cliente.id);assert.equal(segundo.code,201)
        assert.equal((await req(a,`/servicos/${servico.id}`,'PUT',{preco:99.9},admin)).code,200)
        const consultar=()=>req(a,`/faturamento?inicio=${data}&fim=${data}`,'GET',undefined,admin)
        const financeiro=await consultar()
        assert.equal(financeiro.code,200);assert.equal(financeiro.body.total,74.5);assert.equal(financeiro.body.quantidade,2)
        assert.equal(financeiro.headers.get('cache-control'),'no-store')
        assert.ok(!JSON.stringify(financeiro.body).includes('balcao@example.test'))
        assert.equal((await req(a,`/agendamentos/${segundo.body.agendamento.id}/cancelar`,'PUT',undefined,admin)).code,200)
        assert.equal((await consultar()).body.total,37.25)
        const anual=await req(a,'/faturamento?inicio=2030-01-01&fim=2030-12-31','GET',undefined,admin)
        assert.equal(anual.body.total,37.25);assert.equal(anual.body.porMes[0].periodo,'2030-03')
        assert.equal((await req(a,'/faturamento?inicio=2030-12-31&fim=2030-01-01','GET',undefined,admin)).code,400)
        assert.equal((await req(a,'/faturamento/resumo','GET',undefined,admin)).code,200)
        assert.ok((await req(b,'/clientes','GET',undefined,admin)).body.clientes.some(c=>c.id===presencial.body.cliente.id))
    })

})
