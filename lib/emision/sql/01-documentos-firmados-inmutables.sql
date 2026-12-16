CREATE OR REPLACE FUNCTION emision.proteger_documentos_firmados()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'firmas' THEN
    RAISE EXCEPTION 'Una firma registrada es inmutable' USING ERRCODE = '23514';
  END IF;

  IF TG_TABLE_NAME = 'expedientes' THEN
    IF EXISTS (
      SELECT 1 FROM emision.documentos d
      JOIN emision.firmas f ON f.documento_id = d.id
      WHERE d.tramite_id = OLD.tramite_id
    ) THEN
      RAISE EXCEPTION 'Un expediente firmado es inmutable' USING ERRCODE = '23514';
    END IF;
  ELSIF EXISTS (SELECT 1 FROM emision.firmas f WHERE f.documento_id = OLD.id) THEN
    RAISE EXCEPTION 'Un documento firmado es inmutable' USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS documentos_firmados_inmutables ON emision.documentos;
CREATE TRIGGER documentos_firmados_inmutables
BEFORE UPDATE OR DELETE ON emision.documentos
FOR EACH ROW EXECUTE FUNCTION emision.proteger_documentos_firmados();

DROP TRIGGER IF EXISTS expedientes_firmados_inmutables ON emision.expedientes;
CREATE TRIGGER expedientes_firmados_inmutables
BEFORE UPDATE OR DELETE ON emision.expedientes
FOR EACH ROW EXECUTE FUNCTION emision.proteger_documentos_firmados();

DROP TRIGGER IF EXISTS firmas_inmutables ON emision.firmas;
CREATE TRIGGER firmas_inmutables
BEFORE UPDATE OR DELETE ON emision.firmas
FOR EACH ROW EXECUTE FUNCTION emision.proteger_documentos_firmados();

DROP TRIGGER IF EXISTS firmas_sin_truncate ON emision.firmas;
CREATE TRIGGER firmas_sin_truncate
BEFORE TRUNCATE ON emision.firmas
FOR EACH STATEMENT EXECUTE FUNCTION emision.proteger_documentos_firmados();
