require('dotenv').config()
const fs = require('node:fs')
const path = require('node:path')
const bcrypt = require('bcrypt')

// Validação é o padrão. Só grava com --confirmar e em tabelas EL LOBO vazias.
async function executar() {
    const indice = process.argv.indexOf('--dir')
    if (indice < 0 || !process.argv[indice + 1]) throw new Error('Informe --dir /caminho/do/backup-json')
    const diretorio = path.resolve(process.argv[indice + 1])
    const tipos = ['clientes', 'colaboradores', 'servicos', 'horarios', 'bloqueios', 'agendamentos']
    const dados = {}
    for (const tipo of tipos) {
        const registros = JSON.parse(fs.readFileSync(path.join(diretorio, `${tipo}.json`), 'utf8'))
        if (!Array.isArray(registros)) throw new Error(`Lista inválida em ${tipo}.json`)
        const ids = new Set()
        for (const registro of registros) {
            if (!Number.isSafeInteger(registro.id) || registro.id < 1 || ids.has(registro.id)) throw new Error(`IDs inválidos ou repetidos em ${tipo}.json`)
            ids.add(registro.id)
            if (tipo === 'clientes' && (typeof registro.email !== 'string' || !registro.email.trim() || !/^\$2[aby]\$\d\d\$/.test(registro.senha))) {
                throw new Error('Cliente sem email ou hash bcrypt válido. Revise o backup antes de importar.')
            }
            if (tipo === 'colaboradores' && typeof registro.senha === 'string' && !registro.senha.startsWith('$2')) {
                registro.senha = await bcrypt.hash(registro.senha, 12)
            }
            if (tipo === 'agendamentos' && (!/^\d{4}-\d{2}-\d{2}$/.test(registro.data) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(registro.horario))) {
                throw new Error('Agendamento com data ou horário inválido. Revise o backup.')
            }
        }
        dados[tipo] = registros
        console.log(`${tipo}: ${registros.length} registro(s) validado(s)`)
    }
    if (!process.argv.includes('--confirmar')) {
        console.log('Validação concluída. Nenhum banco foi acessado ou alterado.')
        return
    }
    const store = require('../model/registroStore')
    try {
        await store.criarEstrutura()
        await store.transacao(async conexao => {
            const [estado] = await conexao.execute("SELECT valor FROM el_lobo_meta WHERE chave = 'inicializado' FOR UPDATE")
            const [contagem] = await conexao.query('SELECT COUNT(*) AS total FROM el_lobo_registros')
            if (estado[0].valor !== 'nao' || Number(contagem[0].total) !== 0) {
                throw new Error('Importação recusada: destino já inicializado ou com dados. Nenhum registro foi sobrescrito.')
            }
            for (const tipo of tipos) for (const registro of dados[tipo]) await store.inserir(tipo, registro, conexao)
            await conexao.execute("UPDATE el_lobo_meta SET valor = 'sim' WHERE chave = 'inicializado'")
        })
        console.log('Importação concluída em transação. Os JSON de origem não foram alterados.')
    } finally {
        await store.pool.end()
    }
}
executar().catch(erro => {
    // Erros SQL podem conter dados pessoais; mostrar somente o código nesses casos.
    console.error('Importação não concluída:', erro.code || erro.message)
    process.exitCode = 1
})
