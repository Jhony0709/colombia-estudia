-- Plantillas con botones (19/12): hasta 3 títulos de 1 a 20 caracteres, como los de WhatsApp.
ALTER TABLE "SavedReply" ADD COLUMN "buttons" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "SavedReply"
  ADD CONSTRAINT "SavedReply_buttons_check" CHECK (cardinality("buttons") <= 3);
