// Express 4 não encaminha automaticamente erros de funções async.
module.exports = controladores => Object.fromEntries(
    Object.entries(controladores).map(([nome, controlador]) => [nome,
        (request, response, next) => Promise.resolve(controlador(request, response, next)).catch(next)
    ])
)
