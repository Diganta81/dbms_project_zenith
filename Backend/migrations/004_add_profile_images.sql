-- Pictures uploaded on the sign-up forms.
-- For an existing database. zenith_final.sql already includes this.
BEGIN;

ALTER TABLE customer ADD COLUMN image varchar(350);
ALTER TABLE shop ADD COLUMN image varchar(350);

COMMIT;
