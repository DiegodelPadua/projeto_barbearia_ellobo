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

test('expediente pontual abre somente a data escolhida sem alterar a semana', () => {
    const fechado = [{...trabalho[0],trabalha:false}]
    const extra = [{data,inicio:'10:00',fim:'12:00',intervalo:30,trabalha:true}]
    const livres = calcular(data,fechado,[],[],30,undefined,extra).horariosDisponiveis
    assert.ok(livres.includes('10:00'))
    assert.ok(livres.includes('11:30'))
    assert.ok(!livres.includes('12:00'))
    assert.deepEqual(calcular('2027-01-11',fechado,[],[],30,undefined,extra).horariosDisponiveis,[])
    assert.equal(fechado[0].trabalha,false)
})
test('expediente específico substitui horas daquele dia, mas não ignora bloqueios', () => {
    const extra = [{data,inicio:'12:00',fim:'15:00',intervalo:30,trabalha:true}]
    const livres = calcular(data,trabalho,[{data,horarioInicio:'13:00',horarioFim:'14:00'}],[],60,undefined,extra).horariosDisponiveis
    assert.deepEqual(livres,['12:00','14:00'])
    assert.deepEqual(calcular(data,trabalho,[{data,diaInteiro:true}],[],30,undefined,extra).horariosDisponiveis,[])
})

test('combos de 40/45 minutos exigem todo o período consecutivo, inclusive fora da grade', () => {
    for (const duracao of [40,45]) {
        assert.ok(!horarios(duracao,[reserva(1,'10:30',30)]).includes('10:00'))
        assert.ok(horarios(duracao,[reserva(1,'10:00',duracao)]).includes(duracao===40?'10:40':'10:45'))
        assert.ok(!horarios(duracao,[],[{data,horarioInicio:'10:35',horarioFim:'11:00'}]).includes('10:00'))
        assert.ok(!horarios(duracao).includes('17:30'))
        assert.ok(horarios(duracao).includes('17:00'))
    }
})
