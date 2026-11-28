// Error para entradas invalidas del cliente (se responde con 400)
class ErrorEntrada extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = "ErrorEntrada";
  }
}
module.exports = {
  ErrorEntrada,
};
