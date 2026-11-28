const { ErrorEntrada } = require("../errores");

function crearControladorApiReservas(servicioReservas) {
  return {
    async listar(req, res) {
      const sala = req.query.sala;
      if (sala !== undefined && typeof sala !== "string") {
        throw new ErrorEntrada("El parametro sala debe ser un solo texto.");
      }
      const filtro = sala === undefined ? {} : { sala };
      res.json(await servicioReservas.obtenerTodas(filtro));
    },
    validarId(req, res, next, id) {
      if (!servicioReservas.esIdValido(id)) {
        return next(new ErrorEntrada("El id no tiene un formato valido."));
      }
      next();
    },
    async obtener(req, res) {
      const reserva = await servicioReservas.obtenerPorId(req.params.id);
      if (!reserva) {
        return res.status(404).json({ error: "Reserva no encontrada." });
      }
      res.json(reserva);
    },
    async crear(req, res) {
      const reserva = await servicioReservas.crear(req.datosReserva);
      res.status(201).location(`/api/reservas/${reserva.id}`).json(reserva);
    },
    async reemplazar(req, res) {
      const reserva = await servicioReservas.reemplazar(
        req.params.id,
        req.datosReserva,
      );
      if (!reserva) {
        return res.status(404).json({ error: "Reserva no encontrada." });
      }
      res.json(reserva);
    },
    async actualizarParcial(req, res) {
      const reserva = await servicioReservas.actualizarParcial(
        req.params.id,
        req.datosReserva,
      );
      if (!reserva) {
        return res.status(404).json({ error: "Reserva no encontrada." });
      }
      res.json(reserva);
    },
    async eliminar(req, res) {
      const eliminada = await servicioReservas.eliminar(req.params.id);
      if (!eliminada) {
        return res.status(404).json({ error: "Reserva no encontrada." });
      }
      res.status(204).end();
    },
  };
}
module.exports = {
  crearControladorApiReservas,
};
