-- 29 products pointed to photos that do not exist. Use stock photos of the same
-- kind of product instead (credits: public/images/stock/CREDITS.md in the frontend).
-- For an existing database. zenith_final.sql already includes this.
BEGIN;

UPDATE product SET image = v.image
FROM (VALUES
    ('152', 'images/stock/running-shoes-white.jpg'),
    ('153', 'images/stock/running-shoes-white.jpg'),
    ('154', 'images/stock/running-shoes-dark.jpg'),
    ('751', 'images/stock/smartwatch-round.jpg'),
    ('752', 'images/stock/smartwatch-round.jpg'),
    ('753', 'images/stock/smartwatch-square.jpg'),
    ('758', 'images/stock/smartwatch-white-strap.jpg'),
    ('769', 'images/stock/smartwatch-white-strap.jpg'),
    ('772', 'images/stock/smartwatch-front.jpg'),
    ('782', 'images/stock/smartwatch-steel.jpg'),
    ('787', 'images/stock/smartwatch-on-wrist.jpg'),
    ('789', 'images/stock/smartwatch-with-phone.jpg'),
    ('790', 'images/stock/smartwatch-front.jpg'),
    ('792', 'images/stock/smartwatch-square.jpg'),
    ('794', 'images/stock/smartwatch-with-phone.jpg'),
    ('1089', 'images/stock/sunscreen-tube.jpg'),
    ('1090', 'images/stock/sunscreen-pump.jpg'),
    ('1197', 'images/stock/hair-straightener-set.jpg'),
    ('1200', 'images/stock/hair-brush-1.jpg'),
    ('1201', 'images/stock/hair-straightener-3.jpg'),
    ('1202', 'images/stock/hair-straightener-3.jpg'),
    ('1206', 'images/stock/smartwatch-white-strap.jpg'),
    ('1665', 'images/stock/hair-straightener-1.jpg'),
    ('1666', 'images/stock/hair-straightener-1.jpg'),
    ('1687', 'images/stock/hair-straightener-set.jpg'),
    ('1688', 'images/stock/hair-brush-2.jpg'),
    ('1691', 'images/stock/hair-straightener-2.jpg'),
    ('1692', 'images/stock/hair-straightener-2.jpg'),
    ('1693', 'images/stock/hair-straightener-3.jpg')
) AS v(id, image)
WHERE product.id = v.id;

COMMIT;
