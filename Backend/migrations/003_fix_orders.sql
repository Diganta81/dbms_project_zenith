-- Fixes checkout and orders on an existing database. zenith_final.sql already includes this.
BEGIN;

-- Deleting any cart row used to create an order. Orders now come from a payment.
DROP TRIGGER IF EXISTS after_payment_trigger ON cart_product;

-- One cart row per product and shop: merge any duplicates first.
UPDATE cart_product cp SET quantity = d.total
FROM (SELECT id, product_id, license, MIN(time) AS first_time, SUM(quantity) AS total
      FROM cart_product GROUP BY id, product_id, license HAVING COUNT(*) > 1) d
WHERE cp.id = d.id AND cp.product_id = d.product_id AND cp.license = d.license AND cp.time = d.first_time;
DELETE FROM cart_product a USING cart_product b
WHERE a.id = b.id AND a.product_id = b.product_id AND a.license = b.license AND a.time > b.time;
ALTER TABLE cart_product DROP CONSTRAINT cart_product_pkey;
ALTER TABLE cart_product ADD CONSTRAINT cart_product_pkey PRIMARY KEY (id, product_id, license);

-- The same product can be ordered from two different shops.
ALTER TABLE order_table DROP CONSTRAINT order_table_pk;
ALTER TABLE order_table ADD CONSTRAINT order_table_pk PRIMARY KEY (id, product_id, license);

CREATE OR REPLACE FUNCTION "public"."after_payment"()
  RETURNS "pg_catalog"."trigger" AS $BODY$
BEGIN
    INSERT INTO order_table (id, product_id, quantity, license, order_status)
    SELECT cp.id, cp.product_id, cp.quantity, cp.license, 'confirmed'
    FROM cart_product cp
    JOIN cart_customer cc ON cc.id = cp.id
    WHERE cc.customer_phone = NEW.c_phone
    ON CONFLICT (id, product_id, license)
    DO UPDATE SET quantity = order_table.quantity + EXCLUDED.quantity, time = CURRENT_TIMESTAMP;

    DELETE FROM cart_product
    WHERE id IN (SELECT id FROM cart_customer WHERE customer_phone = NEW.c_phone);
    RETURN NEW;
END;
$BODY$
  LANGUAGE plpgsql VOLATILE
  COST 100;
CREATE TRIGGER "after_payment_trigger" AFTER INSERT ON "public"."payment"
FOR EACH ROW
EXECUTE PROCEDURE "public"."after_payment"();

-- Use the price of the shop the item came from.
CREATE OR REPLACE FUNCTION "public"."cust_price_sum"("customer_phone1" varchar)
  RETURNS "pg_catalog"."numeric" AS $BODY$
DECLARE
    price_sum NUMERIC;
BEGIN
    SELECT SUM(CAST(discount.discounted_price AS NUMERIC) * cart_product.quantity)
    INTO price_sum
    FROM cart_product
    JOIN discount ON cart_product.product_id = discount.product_id
        AND cart_product.license = discount.shop_license
    JOIN cart_customer ON cart_product.id = cart_customer.id
    WHERE cart_customer.customer_phone = customer_phone1;

    RETURN COALESCE(price_sum, 0);
END;
$BODY$
  LANGUAGE plpgsql VOLATILE
  COST 100;

-- An empty cart used to set the balance to NULL.
CREATE OR REPLACE PROCEDURE "public"."balance_deduct"("amount" numeric, "id1" int4)
 AS $BODY$
BEGIN
    IF amount IS NULL OR amount <= 0 THEN
        RAISE EXCEPTION 'Cart is empty';
    END IF;

    -- One statement, so two orders at once cannot spend the same balance.
    UPDATE customer SET balance = balance - amount
    WHERE phone_number = (SELECT customer_phone FROM cart_customer WHERE cart_customer.id = id1)
        AND balance >= amount;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Insufficient balance';
    END IF;
END;
$BODY$
  LANGUAGE plpgsql;

COMMIT;
