const test = require('node:test')
const assert = require('node:assert/strict')
const {montar} = require('../model/combos')
const servicos = [{id:1,nome:'Corte Simples',preco:50},{id:2,nome:'Barba',preco:45},{id:3,nome:'Sobrancelha',preco:15}]
test('combos somam preços dos componentes e usam 40/45 minutos, sem somar durações individuais', () => {
    const combos=montar(servicos.map(s=>({...s,duracao:30})))
    assert.deepEqual(combos.map(s=>[s.preco,s.duracao]),[[95,40],[110,45]])
    assert.equal(new Set(combos.map(s=>s.id)).size,2)
    assert.ok(combos.every(s=>Number.isSafeInteger(s.id)&&s.id>2**48))
    assert.deepEqual(montar(servicos.map(s=>s.id===1?{...s,preco:60}:s)).map(s=>s.preco),[105,120])
    assert.equal(servicos[0].preco,50)
})
test('combos não usam componentes ausentes/preços inválidos e calculam centavos corretamente', () => {
    assert.equal(montar(servicos.slice(0,2)).length,1)
    assert.deepEqual(montar(servicos.filter(s=>s.id!==2)),[])
    for(const preco of [NaN,-1,'inválido','',null]) assert.deepEqual(montar(servicos.map(s=>s.id===1?{...s,preco}:s)),[])
    const precos=montar(servicos.map((s,i)=>({...s,preco:[0.1,0.2,0.3][i]})))
    assert.deepEqual(precos.map(s=>s.preco),[0.3,0.6])
})
