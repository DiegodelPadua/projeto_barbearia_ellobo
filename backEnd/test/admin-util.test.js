const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const path = require('node:path')
const fs = require('node:fs')
const utils = vm.createContext({URL})
vm.runInContext(fs.readFileSync(path.join(__dirname, '../../frontEnd/js/admin-util.js'), 'utf8'), utils)

test('busca clientes por nome sem acentos e por telefone com ou sem máscara', () => {
    const cliente = {nome:'João da Conceição',telefone:'+55 (11) 98765-4321'}
    for (const busca of ['', 'JOAO', 'conceicao', 'joão da', '987654321', '(11) 98765']) {
        assert.equal(utils.clienteCorrespondeBusca(cliente,busca),true,busca)
    }
    for (const busca of ['Maria', '223344', 'joao123']) assert.equal(utils.clienteCorrespondeBusca(cliente,busca),false,busca)
    assert.equal(utils.clienteCorrespondeBusca({nome:'Sem telefone'},'1199'),false)
})

test('normaliza telefone com DDD e rejeita destinos inválidos', () => {
    assert.equal(utils.telefoneParaWhatsApp('(11) 98765-4321'),'5511987654321')
    assert.equal(utils.telefoneParaWhatsApp('5511987654321'),'5511987654321')
    assert.equal(utils.telefoneParaWhatsApp('+351 912 345 678'),'351912345678')
    for (const telefone of ['',null,'123','javascript:11987654321','<img src=x>','00000000000']) assert.equal(utils.telefoneParaWhatsApp(telefone),null)
})

test('WhatsApp tem origem fixa e codifica o texto do agendamento', () => {
    const agendamento = {cliente:{nome:'João & Maria',telefone:'11987654321'},servico:{nome:'Corte + barba'},data:'2027-01-04',horario:'10:00'}
    const url = new URL(utils.urlWhatsAppAgendamento(agendamento))
    assert.equal(url.origin,'https://wa.me')
    assert.equal(url.pathname,'/5511987654321')
    assert.ok(url.searchParams.get('text').includes('João & Maria'))
    assert.ok(url.searchParams.get('text').includes('04/01/2027'))
    assert.ok(url.searchParams.get('text').includes('Corte + barba'))
    assert.equal(utils.urlWhatsAppAgendamento({...agendamento,cliente:{telefone:'123'}}),null)
})
