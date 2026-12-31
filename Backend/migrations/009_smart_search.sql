-- Finds words with a spelling mistake.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- The meaning of a product as numbers from Gemini, for the search.
CREATE TABLE product_embedding (
    product_id varchar PRIMARY KEY REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    source_hash char(32) NOT NULL, -- of the text it was made from
    vector bytea NOT NULL -- 768 numbers of 4 bytes
);
