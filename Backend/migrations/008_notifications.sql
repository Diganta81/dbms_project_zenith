-- Notifications for customers. Triggers write them, so every way to change an
-- order, a price or the stock is covered.

-- Products a customer wants news about: a lower price, or back in stock.
CREATE TABLE product_watch (
    customer_phone char(11) NOT NULL REFERENCES customer (phone_number) ON UPDATE CASCADE ON DELETE CASCADE,
    product_id varchar NOT NULL,
    shop_license varchar NOT NULL,
    PRIMARY KEY (customer_phone, product_id, shop_license),
    FOREIGN KEY (product_id, shop_license) REFERENCES discount (product_id, shop_license)
        ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX product_watch_product ON product_watch (product_id, shop_license);

CREATE TABLE notification (
    id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_phone char(11) NOT NULL REFERENCES customer (phone_number) ON UPDATE CASCADE ON DELETE CASCADE,
    kind varchar(20) NOT NULL CHECK (kind IN ('order', 'refund', 'price', 'stock', 'cart')),
    text varchar(1200) NOT NULL,
    product_id varchar, -- for kind price and stock
    shop_license varchar,
    created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at timestamp
);
CREATE INDEX notification_customer ON notification (customer_phone, id);

-- Every new status of an order.
CREATE FUNCTION notify_order_status() RETURNS trigger AS $BODY$
BEGIN
    INSERT INTO notification (customer_phone, kind, text)
    SELECT o.customer_phone, 'order', 'Order #' || o.id || CASE NEW.status
        WHEN 'pending' THEN ' was placed. The shop will confirm it soon.'
        WHEN 'confirmed' THEN ' is confirmed.'
        WHEN 'shipped' THEN ' is on its way' || COALESCE(' with ' || c.name, '')
            || COALESCE(', tracking number ' || o.tracking_number, '') || '.'
        WHEN 'delivered' THEN ' was delivered.'
        WHEN 'cancelled' THEN ' was cancelled.'
        WHEN 'returned' THEN ' was returned.'
        ELSE ' is now ' || NEW.status || '.' END
    FROM orders o LEFT JOIN courier c ON c.id = o.courier_id
    WHERE o.id = NEW.order_id AND o.customer_phone IS NOT NULL;
    RETURN NULL;
END;
$BODY$ LANGUAGE plpgsql;
CREATE TRIGGER notify_order_status AFTER INSERT ON order_status_log
    FOR EACH ROW EXECUTE FUNCTION notify_order_status();

CREATE FUNCTION notify_refund() RETURNS trigger AS $BODY$
BEGIN
    INSERT INTO notification (customer_phone, kind, text)
    SELECT customer_phone, 'refund',
        'Rs. ' || NEW.amount::int || ' of order #' || id || ' is back in your balance.'
    FROM orders WHERE id = NEW.order_id AND customer_phone IS NOT NULL;
    RETURN NULL;
END;
$BODY$ LANGUAGE plpgsql;
CREATE TRIGGER notify_refund AFTER INSERT ON refund
    FOR EACH ROW EXECUTE FUNCTION notify_refund();

-- Tells the customers who watch a product.
CREATE FUNCTION notify_watchers() RETURNS trigger AS $BODY$
DECLARE
    old_price numeric := NULLIF(regexp_replace(OLD.discounted_price, '[^0-9.]', '', 'g'), '');
    new_price numeric := NULLIF(regexp_replace(NEW.discounted_price, '[^0-9.]', '', 'g'), '');
    was_for_sale boolean := OLD.availability IS NOT FALSE AND OLD.stock > 0;
    v_kind notification.kind%TYPE;
BEGIN
    IF NEW.availability IS FALSE OR NEW.stock <= 0 THEN
        RETURN NULL;
    END IF;
    IF NOT was_for_sale THEN
        v_kind := 'stock';
    ELSIF new_price < old_price THEN
        v_kind := 'price';
    ELSE
        RETURN NULL;
    END IF;

    -- Only the newest news about a product is useful.
    DELETE FROM notification
    WHERE product_id = NEW.product_id AND shop_license = NEW.shop_license AND read_at IS NULL;
    INSERT INTO notification (customer_phone, kind, text, product_id, shop_license)
    SELECT w.customer_phone, v_kind,
        p.product_name || CASE v_kind
            WHEN 'stock' THEN ' is back in stock for Rs. ' || new_price || '.'
            ELSE ' now costs Rs. ' || new_price || ' instead of Rs. ' || old_price || '.' END,
        NEW.product_id, NEW.shop_license
    FROM product_watch w JOIN product p ON p.id = w.product_id
    WHERE w.product_id = NEW.product_id AND w.shop_license = NEW.shop_license;
    RETURN NULL;
END;
$BODY$ LANGUAGE plpgsql;
CREATE TRIGGER notify_watchers AFTER UPDATE OF discounted_price, stock, availability ON discount
    FOR EACH ROW EXECUTE FUNCTION notify_watchers();

-- One reminder when nothing was added to the cart for a day. Called when the
-- customer opens the website, so no program has to run all the time.
CREATE PROCEDURE remind_cart(p_phone varchar) AS $BODY$
DECLARE
    v_cart int;
    v_count int;
    v_last timestamp;
BEGIN
    SELECT id INTO v_cart FROM cart_customer WHERE customer_phone = p_phone ORDER BY id LIMIT 1 FOR UPDATE;
    SELECT COUNT(*), MAX(time) INTO v_count, v_last FROM cart_product WHERE id = v_cart;
    IF v_count = 0 OR v_last > CURRENT_TIMESTAMP - interval '1 day' OR EXISTS (
        SELECT 1 FROM notification WHERE customer_phone = p_phone AND kind = 'cart' AND created_at > v_last
    ) THEN
        RETURN;
    END IF;
    INSERT INTO notification (customer_phone, kind, text)
    VALUES (p_phone, 'cart', CASE v_count WHEN 1 THEN 'A product is' ELSE v_count || ' products are' END
        || ' still waiting in your cart.');
END;
$BODY$ LANGUAGE plpgsql;
