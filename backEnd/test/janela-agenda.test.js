const test = require('node:test')
const assert = require('node:assert/strict')
const {calcular, permite, listarDatas} = require('../model/janelaAgenda')
const nomes = ['domingo','segunda','terça','quarta','quinta','sexta','sábado']
const semana = nomes.map(diaSemana => ({diaSemana,trabalha:true}))

test('semana atual termina no domingo e só muda na segunda em São Paulo', () => {
    const domingo = calcular(1,new Date('2026-12-14T02:59:59Z'))
    assert.equal(domingo.hoje,'2026-12-13')
    assert.equal(domingo.inicioSemana,'2026-12-07')
    assert.equal(domingo.ultimaData,'2026-12-13')
    const segunda = calcular(1,new Date('2026-12-14T03:00:00Z'))
    assert.equal(segunda.hoje,'2026-12-14')
    assert.equal(segunda.inicioSemana,'2026-12-14')
    assert.equal(segunda.ultimaData,'2026-12-20')
})
test('virada de ano mantém semana de calendário e configuração conta a atual', () => {
    const atual = calcular(1,new Date('2026-12-31T15:00:00Z'))
    assert.equal(atual.inicioSemana,'2026-12-28')
    assert.equal(atual.ultimaData,'2027-01-03')
    assert.equal(calcular(2,new Date('2026-12-31T15:00:00Z')).ultimaData,'2027-01-10')
})
test('somente dias futuros da semana e datas extras explícitas ficam disponíveis', () => {
    const janela = calcular(1,new Date('2026-12-08T15:00:00Z'))
    const extras = [{data:'2026-12-25',trabalha:true},{data:'2027-01-01',trabalha:true},{data:'2026-12-07',trabalha:true}]
    assert.equal(permite('2026-12-14',janela,extras),false)
    assert.equal(permite('2026-12-07',janela,extras),false)
    assert.equal(permite('2026-12-25',janela,extras),true)
    assert.equal(permite('2027-01-01',janela,extras),true)
    assert.deepEqual(listarDatas(semana,extras,janela),['2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-25','2027-01-01'])
})
