-- Fixes sign-up on an existing database. zenith_final.sql already includes this.
BEGIN;

-- Shop passwords were saved in "password", but login reads "hash_password".
ALTER TABLE shop ALTER COLUMN address TYPE varchar(255);
DROP PROCEDURE IF EXISTS "public"."shop_signup"("in_name" varchar, "in_phone_number" varchar, "in_license_no" varchar, "in_password" varchar);
CREATE OR REPLACE PROCEDURE "public"."shop_signup"("in_name" varchar, "in_phone_number" varchar, "in_license_no" varchar, "in_password" varchar, "in_address" varchar DEFAULT NULL)
 AS $BODY$
BEGIN
    INSERT INTO shop (name, phone_number, license_no, hash_password, address)
    VALUES (in_name, in_phone_number, in_license_no, in_password, in_address);
END;
$BODY$
  LANGUAGE plpgsql;

-- Repair shops that signed up before this fix.
UPDATE shop SET hash_password = password, password = NULL
WHERE hash_password IS NULL AND password LIKE '$2%';

-- Keep the e-mail and birthday entered on the customer sign-up form.
DROP PROCEDURE IF EXISTS "public"."customer_signup"("in_name" varchar, "in_phone_number" varchar, "in_hash_password" varchar);
CREATE OR REPLACE PROCEDURE "public"."customer_signup"("in_name" varchar, "in_phone_number" varchar, "in_hash_password" varchar, "in_e_mail" varchar DEFAULT NULL, "in_birthday" date DEFAULT NULL)
 AS $BODY$
BEGIN
    INSERT INTO customer (name, phone_number, hash_password, e_mail, birtday)
    VALUES (in_name, in_phone_number, in_hash_password, in_e_mail, in_birthday);
END;
$BODY$
  LANGUAGE plpgsql;

-- Duplicates were checked by name against the unused customer_copy table.
CREATE OR REPLACE FUNCTION "public"."check_duplicate_signup_function"()
  RETURNS "pg_catalog"."trigger" AS $BODY$
BEGIN
    IF EXISTS (SELECT 1 FROM customer WHERE phone_number = NEW.phone_number) THEN
        RAISE EXCEPTION 'Customer with this phone number already exists'
            USING ERRCODE = 'unique_violation';
    END IF;
    RETURN NEW;
END;
$BODY$
  LANGUAGE plpgsql VOLATILE
  COST 100;

COMMIT;
