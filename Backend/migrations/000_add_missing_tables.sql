-- Older copies of the database do not have these tables; login needs admin_log.
-- Does nothing if they exist. zenith_final.sql already includes this.
BEGIN;

CREATE TABLE IF NOT EXISTS admin_log (
  username varchar(250) NOT NULL,
  action varchar(300),
  time timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT admin_log_pkey PRIMARY KEY (username, time)
);

CREATE TABLE IF NOT EXISTS shop_review (
  shop_license varchar(30) NOT NULL REFERENCES shop (license_no),
  customer_phone char(11) NOT NULL REFERENCES customer (phone_number),
  opinion varchar(200),
  rating numeric(1,2),
  CONSTRAINT shop_review_pkey PRIMARY KEY (shop_license, customer_phone)
);

COMMIT;
