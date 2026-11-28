const Reserva = require("../modelos/reserva");
const { ErrorEntrada } = require("../errores");

function aObjeto(reserva) {
  return {
    id: String(reserva._id),
    estudiante: reserva.estudiante,
    email: reserva.email,
    sala: reserva.sala,
    fecha: reserva.fecha,
    turno: reserva.turno,
    personas: reserva.personas,
    estado: reserva.estado,
  };
}

const camposReemplazo = [
  "estudiante",
  "email",
  "sala",
  "fecha",
  "turno",
  "personas",
  "estado",
];
const camposParciales = ["personas", "estado"];

const opcionesActualizacion = {
  new: true,
  runValidators: true,
  upsert: false,
};

function esIdValido(id) {
  return typeof id === "string" && /^[0-9a-fA-F]{24}$/.test(id);
}

function exigirIdValido(id) {
  if (!esIdValido(id)) {
    throw new ErrorEntrada("El id no tiene un formato valido");
  }
}

function crearServicioReservas() {
  return {
    esIdValido,

    async obtenerTodas(filtro = {}) {
      const criterio = {};
      if (filtro.sala !== undefined) {
        if (typeof filtro.sala !== "string") {
          throw new ErrorEntrada("La sala debe ser un texto");
        }
        criterio.sala = filtro.sala;
      }
      const reservas = await Reserva.find(criterio);
      return reservas.map(aObjeto);
    },

    async obtenerPorId(id) {
      exigirIdValido(id);
      const reserva = await Reserva.findById(id);
      return reserva ? aObjeto(reserva) : null;
    },

    async contar() {
      return Reserva.countDocuments();
    },

    async crear(datos) {
      const reserva = new Reserva({
        estudiante: datos.estudiante,
        email: datos.email,
        sala: datos.sala,
        fecha: datos.fecha,
        turno: datos.turno,
        personas: datos.personas,
      });
      await reserva.save();
      return aObjeto(reserva);
    },
    async reemplazar(id, datos) {
      exigirIdValido(id);
      const cambios = {};
      for (const campo of camposReemplazo) {
        if (datos[campo] === undefined) {
          throw new ErrorEntrada(`Falta el campo ${campo} para reemplazar`);
        }
        cambios[campo] = datos[campo];
      }
      const reserva = await Reserva.findOneAndUpdate(
        { _id: id },
        { $set: cambios },
        opcionesActualizacion,
      );
      return reserva ? aObjeto(reserva) : null;
    },
    async actualizarParcial(id, datos) {
      exigirIdValido(id);
      const cambios = {};
      for (const campo of camposParciales) {
        if (datos[campo] !== undefined) cambios[campo] = datos[campo];
      }
      if (Object.keys(cambios).length === 0) {
        throw new ErrorEntrada("No hay cambios permitidos para aplicar");
      }
      const reserva = await Reserva.findOneAndUpdate(
        { _id: id },
        { $set: cambios },
        opcionesActualizacion,
      );
      return reserva ? aObjeto(reserva) : null;
    },
    async eliminar(id) {
      exigirIdValido(id);
      const resultado = await Reserva.deleteOne({ _id: id });
      return resultado.deletedCount === 1;
    },
  };
}
module.exports = {
  crearServicioReservas,
};
