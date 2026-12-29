const mysql = require('mysql2/promise')

// Credenciais configuradas no painel privado da hospedagem.
for (const nome of ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']) {
    if (!process.env[nome]) throw new Error(`Configure ${nome} para conectar ao MySQL.`)
}
const porta = Number(process.env.DB_PORT || 3306)
if (!Number.isInteger(porta) || porta < 1 || porta > 65535) throw new Error('DB_PORT inválida.')

module.exports = mysql.createPool({
    host: process.env.DB_HOST,
    port: porta,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: 'utf8mb4',
    ...(process.env.DB_SERVER_PUBLIC_KEY ? {serverPublicKey: process.env.DB_SERVER_PUBLIC_KEY} : {}),
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 50,
    connectTimeout: 10000,
    ...(process.env.DB_SSL === 'true' ? {ssl: {rejectUnauthorized: true}} : {})
})
