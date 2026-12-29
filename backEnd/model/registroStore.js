const pool = require('../config/db')

const tipos = new Set(['clientes', 'colaboradores', 'servicos', 'horarios', 'bloqueios', 'agendamentos', 'expedientes', 'curso_interesses', 'curso_eventos'])
function conferirTipo(tipo) {
    if (!tipos.has(tipo)) throw new Error('Tipo de registro inválido.')
}

function campos(tipo, registro) {
    conferirTipo(tipo)
    if (!Number.isSafeInteger(registro.id) || registro.id < 1) throw new Error('ID inválido.')
    // Índices SQL protegem a unicidade mesmo com várias instâncias da aplicação.
    const email = tipo === 'clientes' && typeof registro.email === 'string' && registro.email.trim() ? registro.email.trim().toLowerCase() : null
    const reserva = tipo === 'agendamentos' && registro.statusAgendamento === 'confirmado'
        ? `${registro.data} ${registro.horario}` : null
    return [tipo, registro.id, JSON.stringify(registro), email, reserva]
}

function decodificar(valor) {
    return typeof valor === 'string' ? JSON.parse(valor) : valor
}

async function criarEstrutura() {
    // Prefixo próprio evita alterar tabelas de outros sistemas no mesmo banco.
    await pool.query(`CREATE TABLE IF NOT EXISTS el_lobo_registros (
        tipo VARCHAR(32) NOT NULL,
        id BIGINT UNSIGNED NOT NULL,
        conteudo JSON NOT NULL,
        email_cliente VARCHAR(254) NULL,
        reserva_confirmada VARCHAR(32) NULL,
        PRIMARY KEY (tipo, id),
        UNIQUE KEY el_lobo_email_unico (tipo, email_cliente),
        UNIQUE KEY el_lobo_reserva_unica (tipo, reserva_confirmada)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await pool.query(`CREATE TABLE IF NOT EXISTS el_lobo_meta (
        chave VARCHAR(64) PRIMARY KEY,
        valor VARCHAR(255) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await pool.execute("INSERT IGNORE INTO el_lobo_meta (chave, valor) VALUES ('inicializado', 'nao')")
    await pool.execute("INSERT IGNORE INTO el_lobo_meta (chave, valor) VALUES ('agenda-escrita-v1', 'trava')")
    await pool.execute("INSERT IGNORE INTO el_lobo_meta (chave, valor) VALUES ('janela-semanas', '1')")
}

async function listar(tipo, conexao = pool) {
    conferirTipo(tipo)
    const [linhas] = await conexao.execute('SELECT conteudo FROM el_lobo_registros WHERE tipo = ? ORDER BY id', [tipo])
    return linhas.map(linha => decodificar(linha.conteudo))
}

async function buscar(tipo, id, conexao = pool) {
    conferirTipo(tipo)
    const [linhas] = await conexao.execute('SELECT conteudo FROM el_lobo_registros WHERE tipo = ? AND id = ?', [tipo, id])
    return linhas[0] ? decodificar(linhas[0].conteudo) : undefined
}

async function travarAgenda(conexao) {
    // Serializa validação e gravação entre processos, não só no navegador.
    await conexao.execute("SELECT valor FROM el_lobo_meta WHERE chave = 'agenda-escrita-v1' FOR UPDATE")
}

async function inserir(tipo, registro, conexao = pool) {
    if (conexao === pool && ['servicos', 'bloqueios', 'expedientes'].includes(tipo)) {
        return transacao(async conn => {await travarAgenda(conn); return inserir(tipo, registro, conn)})
    }
    await conexao.execute(`INSERT INTO el_lobo_registros
        (tipo, id, conteudo, email_cliente, reserva_confirmada) VALUES (?, ?, ?, ?, ?)`, campos(tipo, registro))
    return true
}

async function transacao(acao) {
    const conexao = await pool.getConnection()
    try {
        await conexao.beginTransaction()
        const resultado = await acao(conexao)
        await conexao.commit()
        return resultado
    } catch (erro) {
        await conexao.rollback()
        throw erro
    } finally {
        conexao.release()
    }
}

async function atualizar(tipo, id, alteracoes, conexaoExterna) {
    conferirTipo(tipo)
    const executar = async conexao => {
        if (['horarios', 'servicos', 'agendamentos', 'bloqueios', 'expedientes'].includes(tipo)) await travarAgenda(conexao)
        // A trava evita perder uma atualização concorrente do mesmo registro.
        const [linhas] = await conexao.execute('SELECT conteudo FROM el_lobo_registros WHERE tipo = ? AND id = ? FOR UPDATE', [tipo, id])
        if (!linhas.length) return false
        const atual = decodificar(linhas[0].conteudo)
        const novo = {...atual, ...alteracoes, id: atual.id}
        const [, , conteudo, email, reserva] = campos(tipo, novo)
        await conexao.execute(`UPDATE el_lobo_registros SET conteudo = ?, email_cliente = ?, reserva_confirmada = ?
            WHERE tipo = ? AND id = ?`, [conteudo, email, reserva, tipo, id])
        return true
    }
    return conexaoExterna ? executar(conexaoExterna) : transacao(executar)
}

async function remover(tipo, id) {
    conferirTipo(tipo)
    return transacao(async conexao => {
        if (['horarios', 'servicos', 'agendamentos', 'bloqueios', 'expedientes'].includes(tipo)) await travarAgenda(conexao)
        const [resultado] = await conexao.execute('DELETE FROM el_lobo_registros WHERE tipo = ? AND id = ?', [tipo, id])
        return resultado.affectedRows > 0
    })
}

async function inicializar() {
    await criarEstrutura()
    await require('./cursoDAO').inicializar()
    await require('./googleDAO').inicializar()
    await require('../services/avisosEmail').criarTabela()
    await require('../services/senhas').inicializar()
    await require('../services/lembretesEmail').criarTabela()
    await transacao(async conexao => {
        const [estado] = await conexao.execute("SELECT valor FROM el_lobo_meta WHERE chave = 'inicializado' FOR UPDATE")
        if (estado[0].valor !== 'sim') {
            // Somente configurações comerciais iniciais; nunca importar dados pessoais no deploy.
            for (const tipo of ['servicos', 'horarios']) {
                for (const registro of require(`../database/${tipo}.json`)) await inserir(tipo, registro, conexao)
            }
            await conexao.execute("UPDATE el_lobo_meta SET valor = 'sim' WHERE chave = 'inicializado'")
        }
        // Migração pontual solicitada: somente o nome, sem alterar preço, duração ou reservas.
        const [migracao] = await conexao.execute("SELECT valor FROM el_lobo_meta WHERE chave = 'nome-acabamento-v1'")
        if (!migracao.length) {
            await conexao.execute(`UPDATE el_lobo_registros SET conteudo = JSON_SET(conteudo, '$.nome', 'Acabamento')
                WHERE tipo = 'servicos' AND LOWER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(conteudo, '$.nome')))) = 'pezinho'`)
            await conexao.execute("INSERT INTO el_lobo_meta (chave, valor) VALUES ('nome-acabamento-v1', 'sim')")
        }
    })
}

module.exports = {listar, buscar, inserir, atualizar, remover, transacao, travarAgenda, criarEstrutura, inicializar, tipos, pool}
