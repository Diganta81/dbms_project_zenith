-- Uploaded images are now stored in the database, because the disk of a free
-- web host is emptied at every restart. They are served at /uploads/<name>.
CREATE TABLE upload (
    name varchar(100) PRIMARY KEY,
    data bytea NOT NULL
);
