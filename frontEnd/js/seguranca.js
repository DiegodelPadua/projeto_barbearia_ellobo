// Dados vindos da API devem aparecer como texto, nunca como código HTML.
function escaparHTML(valor) {
    const entidades = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}
    return String(valor ?? '').replace(/[&<>"']/g, caractere => entidades[caractere])
}
