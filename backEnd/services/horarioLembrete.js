const {dataValida,horaValida} = require('../model/disponibilidade')
const formato = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
function partes(instante) {return Object.fromEntries(formato.formatToParts(instante).map(p=>[p.type,p.value]))}
function dataLocal(instante) {const p=partes(instante);return `${p.year}-${p.month}-${p.day}`}
function inicio(agendamento) {
    if (!dataValida(agendamento?.data)||!horaValida(agendamento?.horario)) return null
    const parede=Date.parse(`${agendamento.data}T${agendamento.horario}:00Z`)
    let instante=parede
    for(let i=0;i<3;i++) {
        const p=partes(new Date(instante))
        const local=Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`)
        instante+=parede-local
    }
    const resultado=new Date(instante),p=partes(resultado)
    return `${p.year}-${p.month}-${p.day}`===agendamento.data && `${p.hour}:${p.minute}`===agendamento.horario ? resultado : null
}
const sqlUTC = instante => instante.toISOString().slice(0,19).replace('T',' ')
function elegivel(agendamento,agora=new Date()) {
    const horario=inicio(agendamento)
    return agendamento?.statusAgendamento==='confirmado' && horario && horario>agora && horario-agora<=30*60000 ? horario : null
}
module.exports = {inicio,elegivel,dataLocal,sqlUTC}
