require('dotenv').config({ path: require('path').join(__dirname, '.env') });

// A hosted database (Neon) is one address, a local one has separate settings.
const dbConfig = process.env.DATABASE_URL
  ? // verify-full: check the certificate of the server. Neon writes "require".
    { connectionString: process.env.DATABASE_URL.replace('sslmode=require', 'sslmode=verify-full') }
  : {
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD,
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      database: process.env.DB_NAME || 'Test',
    };

module.exports = dbConfig;
