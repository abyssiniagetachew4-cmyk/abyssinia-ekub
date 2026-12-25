ALTER TABLE "Contribution"
  ADD COLUMN "lateFeeSantim" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "actorId" TEXT;

-- One chain per share and round, with at most one successor per entry.
CREATE UNIQUE INDEX "Contribution_root" ON "Contribution" ("shareId", "roundId")
  WHERE "correctsId" IS NULL;
CREATE UNIQUE INDEX "Contribution_successor" ON "Contribution" ("correctsId")
  WHERE "correctsId" IS NOT NULL;

CREATE FUNCTION guard_contribution() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'Contributions are append-only';
  END IF;
  IF NEW."correctsId" IS NULL THEN
    IF NEW.status <> 'PENDING' THEN
      RAISE EXCEPTION 'A payment must begin with a submission';
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM "Contribution" c
    WHERE c.id = NEW."correctsId" AND c."shareId" = NEW."shareId"
      AND c."roundId" = NEW."roundId"
      AND ((c.status = 'REJECTED' AND NEW.status = 'PENDING')
        OR (c.status = 'PENDING' AND NEW.status IN ('CONFIRMED','REJECTED'))
        OR (c.status = 'CONFIRMED' AND NEW.status = 'REJECTED'))
  ) THEN
    RAISE EXCEPTION 'Invalid payment correction';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER contribution_guard BEFORE INSERT OR UPDATE OR DELETE ON "Contribution"
FOR EACH ROW EXECUTE FUNCTION guard_contribution();
