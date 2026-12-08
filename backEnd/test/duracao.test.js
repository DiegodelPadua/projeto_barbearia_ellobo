const test = require('node:test')
const assert = require('node:assert/strict')
const {calcular} = require('../model/disponibilidade')
const data = '2027-01-04'
const trabalho = [{diaSemana:'segunda',trabalha:true,inicio:'09:00',fim:'18:00',intervalo:30}]
const reserva = (id, horario, duracao, statusAgendamento='confirmado') => ({id,data,horario,servico:{duracao},statusAgendamento})
const horarios = (duracao, reservas=[], bloqueios=[], ignorarId) => calcular(data,trabalho,bloqueios,reservas,duracao,ignorarId).horariosDisponiveis

test('ocupa toda a duração e permite outro serviço exatamente no término', () => {
    const livres = horarios(30,[reserva(1,'10:00',60)])
    assert.ok(!livres.includes('10:00'))
    assert.ok(!livres.includes('10:30'))
    assert.ok(livres.includes('11:00'))
    assert.ok(!horarios(60,[reserva(1,'10:00',30)]).includes('09:30'))
})
test('gera encaixe no término de um serviço de 35 minutos', () => {
    const livres = horarios(30,[reserva(1,'10:00',35)])
    assert.ok(livres.includes('10:35'))
    assert.ok(!livres.includes('10:30'))
})
test('não atravessa bloqueios nem o fim do expediente', () => {
    const livres = horarios(60,[],[{data,horarioInicio:'12:00',horarioFim:'13:00'}])
    assert.ok(!livres.includes('11:30'))
    assert.ok(livres.includes('11:00'))
    assert.ok(livres.includes('13:00'))
    assert.ok(!livres.includes('17:30'))
    assert.ok(livres.includes('17:00'))
    assert.deepEqual(horarios(30,[],[{data,diaInteiro:true}]),[])
})
test('cancelados não ocupam tempo e reagendamento ignora apenas a própria reserva', () => {
    assert.ok(horarios(30,[reserva(1,'10:00',60,'cancelado')]).includes('10:30'))
    const reservas = [reserva(1,'10:00',60),reserva(2,'11:00',30)]
    assert.ok(horarios(60,reservas,[],1).includes('10:00'))
    assert.ok(!horarios(60,reservas,[],1).includes('10:30'))
})
