const clienteDAO = require('../model/clienteDAO')
const bcrypt = require('bcrypt')
const tokens = require('../config/tokens')


const criarConta = async function (request, response) {


    const { nome, email, telefone, senha } = request.body

    if (!require('../services/senhas').senhaValida(senha)) return response.status(400).json({message: 'Use uma senha com pelo menos 8 caracteres e até 72 bytes.'})
    if (![nome, email, telefone, senha].every(valor => typeof valor === 'string' && valor.trim()) || email.length > 254 || senha.length > 72) {
        return response.status(400).json({
            status: false,
            message: 'Nome, email, telefone e senha são obrigatórios.'
        })
    }

    const clienteExiste = await clienteDAO.buscarClientePorEmail(email)

    if (clienteExiste) {
        return response.status(409).json({
            status: false,
            message: 'Este email já está cadastrado.'
        })
    }

    const senhaCriptografada = await bcrypt.hash(senha, 10)

    const novoCliente = {
        id: require('../config/id')(),
        nome,
        email,
        telefone,
        senha: senhaCriptografada,
        dataCadastro: new Date().toLocaleString('pt-BR')
    }

    const resultado = await clienteDAO.insertCliente(novoCliente)

    if (resultado === 'duplicado') return response.status(409).json({message: 'Este email já está cadastrado.'})

    if (resultado) {
        return response.status(201).json({
            status: true,
            message: 'Conta criada com sucesso.',
            token: tokens.emitir({id: novoCliente.id, tipo: 'cliente', nome: novoCliente.nome, email: novoCliente.email, versaoSenha: 0}),
            cliente: {
                id: novoCliente.id,
                nome: novoCliente.nome,
                email: novoCliente.email,
                telefone: novoCliente.telefone
            }
        })
    }

    return response.status(500).json({
        status: false,
        message: 'Erro ao criar conta.'
    })
}

const loginCliente = async function (request, response) {
    const { email, senha } = request.body

    if (typeof email !== 'string' || typeof senha !== 'string' || !email || !senha) {
        return response.status(400).json({
            status: false,
            message: 'Email e senha são obrigatórios.'
        })
    }

    const cliente = await clienteDAO.buscarClientePorEmail(email)

    if (!cliente || !cliente.senha) {
        return response.status(401).json({
            status: false,
            message: 'Email ou senha inválidos.'
        })
    }

    const senhaCorreta = await bcrypt.compare(senha, cliente.senha)

    if (!senhaCorreta) {
        return response.status(401).json({
            status: false,
            message: 'Email ou senha inválidos.'
        })
    }

    const token = tokens.emitir({id: cliente.id, tipo: 'cliente', nome: cliente.nome, email: cliente.email, versaoSenha: cliente.versaoSenha || 0})

    return response.status(200).json({
        status: true,
        message: 'Login realizado com sucesso.',
        token,
        cliente: {
            id: cliente.id,
            nome: cliente.nome,
            email: cliente.email,
            telefone: cliente.telefone
        }
    })
}

const listarClientes = async function (request, response) {
    const clientes = await clienteDAO.selectClientes()

    return response.status(200).json({
        status: true,
        quantidade: clientes.length,
        clientes: clientes.map(({ senha, ...cliente }) => cliente)
    })
}

const cadastroPresencial = async (request,response) => {
    const {nome,email,telefone}=request.body || {}
    const endereco=typeof email==='string'?email.trim().toLowerCase():''
    const fone=typeof telefone==='string'?telefone.trim():''
    if(typeof nome!=='string'||nome.trim().length<2||nome.trim().length>100||
        (email!==undefined&&typeof email!=='string')||(telefone!==undefined&&typeof telefone!=='string')||
        (endereco&&(!require('../services/avisosEmail').emailValido(endereco)||endereco.length>254))||
        (fone&&!require('../services/loginGoogle').telefoneValido(fone))) return response.status(400).json({message:'Informe nome válido e, se preencher, email e telefone com DDD válidos.'})
    const existente=endereco?await clienteDAO.buscarClientePorEmail(endereco):null
    if(existente) return response.status(200).json({cliente:{id:existente.id,nome:existente.nome,email:existente.email,telefone:existente.telefone},existente:true})
    const cliente={id:require('../config/id')(),nome:nome.trim(),email:endereco||null,
        telefone:fone?require('../services/loginGoogle').telefoneValido(fone):'',cadastroPresencial:true,dataCadastro:new Date().toISOString()}
    const resultado=await clienteDAO.insertCliente(cliente)
    if(resultado==='duplicado') return response.status(409).json({message:'Este email já foi cadastrado. Busque o cliente na lista para usar o mesmo cadastro.'})
    response.status(201).json({cliente})
}

module.exports = require('../middlewares/assincrono')({
    cadastroPresencial,
    criarConta,
    loginCliente,
    listarClientes
})
