// Inteiro seguro para os IDs usados pelo front-end, sem depender do relógio.
module.exports = () => require('crypto').randomInt(1, 2 ** 48 - 1)
