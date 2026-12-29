const test=require('node:test')
const assert=require('node:assert/strict')
const {inicio,elegivel,dataLocal,sqlUTC}=require('../services/horarioLembrete')
const reserva={data:'2027-01-04',horario:'10:00',statusAgendamento:'confirmado'}
test('lembrete usa America/Sao_Paulo independentemente do fuso do processo',()=>{
    assert.equal(inicio(reserva).toISOString(),'2027-01-04T13:00:00.000Z')
    assert.equal(sqlUTC(inicio(reserva)),'2027-01-04 13:00:00')
    assert.equal(dataLocal(new Date('2027-01-05T02:30:00Z')),'2027-01-04')
})
test('limite de 30 minutos, reserva em cima da hora e início do atendimento',()=>{
    assert.equal(elegivel(reserva,new Date('2027-01-04T12:29:59.999Z')),null)
    assert.ok(elegivel(reserva,new Date('2027-01-04T12:30:00Z')))
    assert.ok(elegivel(reserva,new Date('2027-01-04T12:59:59Z')))
    assert.equal(elegivel(reserva,new Date('2027-01-04T13:00:00Z')),null)
    assert.equal(elegivel(reserva,new Date('2027-01-04T14:00:00Z')),null)
})
test('cancelados, datas inválidas e virada do dia',()=>{
    assert.equal(elegivel({...reserva,statusAgendamento:'cancelado'}),null)
    assert.equal(inicio({...reserva,data:'2027-02-31'}),null)
    assert.equal(inicio({...reserva,horario:'25:00'}),null)
    assert.ok(elegivel({data:'2027-01-05',horario:'00:10',statusAgendamento:'confirmado'},new Date('2027-01-05T02:40:00Z')))
})
