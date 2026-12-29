const servicoDAO = require('../model/servicoDAO')

const listarServicos = async function (request, response) {
    const servicos = await servicoDAO.selectServicos()

    return response.status(200).json({
        status: true,
        quantidade: servicos.length,
        servicos
    })
}

const criarServico = async function (request, response) {
    const { nome, preco, duracao } = request.body
    if (duracao !== undefined && (!['number', 'string'].includes(typeof duracao) || !require('../model/disponibilidade').duracaoValida(duracao))) {
        return response.status(400).json({message: 'A duração deve ser um número inteiro de minutos entre 1 e 1440.'})
    }


    if (!nome || !preco || !duracao) {
        return response.status(400).json({
            status: false,
            message: 'Nome, preço e duração são obrigatórios.'
        })
    }

    const servicos = await servicoDAO.selectServicos()

    const novoServico = {
        id: require('../config/id')(),
        nome,
        preco,
        duracao
    }

    const resultado = await servicoDAO.insertServico(novoServico)

    if (resultado) {
        return response.status(201).json({
            status: true,
            message: 'Serviço criado com sucesso.',
            servico: novoServico
        })
    }

    return response.status(500).json({
        status: false,
        message: 'Erro ao criar serviço.'
    })
}

const atualizarServico = async function (request, response) {
    if (require('../model/combos').ehCombo(request.params.id)) return response.status(409).json({message: 'Os combos têm duração fixa e preço calculado pelos serviços. Edite os valores dos serviços individuais.'})
    const id = request.params.id
    const { nome, preco, duracao } = request.body
    if (duracao !== undefined && (!['number', 'string'].includes(typeof duracao) || !require('../model/disponibilidade').duracaoValida(duracao))) {
        return response.status(400).json({message: 'A duração deve ser um número inteiro de minutos entre 1 e 1440.'})
    }


    if (!nome && !preco && !duracao) {
        return response.status(400).json({
            status: false,
            message: 'Informe ao menos um campo para atualizar.'
        })
    }

    const servicoAtualizado = {}

    if (nome) servicoAtualizado.nome = nome
    if (preco) servicoAtualizado.preco = preco
    if (duracao) servicoAtualizado.duracao = duracao

    const resultado = await servicoDAO.updateServico(id, servicoAtualizado)

    if (resultado) {
        return response.status(200).json({
            status: true,
            message: 'Serviço atualizado com sucesso.'
        })
    }

    return response.status(404).json({
        status: false,
        message: 'Serviço não encontrado.'
    })
}

const deletarServico = async function (request, response) {
    if (require('../model/combos').ehCombo(request.params.id)) return response.status(409).json({message: 'Os combos têm duração fixa e preço calculado pelos serviços. Edite os valores dos serviços individuais.'})
    const id = request.params.id

    const resultado = await servicoDAO.deleteServico(id)

    if (resultado) {
        return response.status(200).json({
            status: true,
            message: 'Serviço deletado com sucesso.'
        })
    }

    return response.status(404).json({
        status: false,
        message: 'Serviço não encontrado.'
    })
}

module.exports = require('../middlewares/assincrono')({
    listarServicos,
    criarServico,
    atualizarServico,
    deletarServico
})
