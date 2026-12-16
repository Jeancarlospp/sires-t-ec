-- Bitácora inmutable (CTL-19; RNF-08).
--
-- Ningún usuario de la aplicación puede editar ni borrar eventos: solo insertar.
-- Se bloquea también TRUNCATE, que vacía la tabla sin pasar por los triggers
-- de fila y permitiría borrar toda la bitácora de un golpe.
--
-- Quien administra la base puede desactivar estos triggers. Ese caso no lo
-- frena el trigger: lo detectan la cadena de huellas y el anclaje en terceros.

CREATE OR REPLACE FUNCTION auditoria.rechazar_cambios() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'La bitácora no admite %: solo se pueden agregar eventos (RNF-08)', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS eventos_sin_cambios ON auditoria.eventos;
CREATE TRIGGER eventos_sin_cambios
  BEFORE UPDATE OR DELETE ON auditoria.eventos
  FOR EACH ROW EXECUTE FUNCTION auditoria.rechazar_cambios();

DROP TRIGGER IF EXISTS eventos_sin_truncate ON auditoria.eventos;
CREATE TRIGGER eventos_sin_truncate
  BEFORE TRUNCATE ON auditoria.eventos
  FOR EACH STATEMENT EXECUTE FUNCTION auditoria.rechazar_cambios();
