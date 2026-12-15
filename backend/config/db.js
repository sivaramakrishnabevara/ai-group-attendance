const mysql = require('mysql2/promise');

/*
|--------------------------------------------------------------------------
| Local MySQL Database Connection Pool
|--------------------------------------------------------------------------
*/
const poolConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : 'Sivaa@2004',
  database: process.env.DB_NAME || 'ai_group_attendance',
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  timezone: 'Z',
  dateStrings: true
};

// Optional SSL support (default: disabled for local MySQL)
if (process.env.DB_SSL === 'true') {
  poolConfig.ssl = { rejectUnauthorized: false };
}

const pool = mysql.createPool(poolConfig);

/*
|--------------------------------------------------------------------------
| Compatibility Wrapper
|--------------------------------------------------------------------------
*/
const db = {
  query: (...args) => pool.query(...args),
  execute: (...args) => pool.execute(...args),
  getConnection: (...args) => pool.getConnection(...args),
  end: (...args) => pool.end(...args)
};

/*
|--------------------------------------------------------------------------
| Test Database Connection
|--------------------------------------------------------------------------
*/
async function testConnection() {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.query('SELECT 1 + 1 AS result');
    console.log(
      `[DATABASE] Local MySQL database connected successfully (${poolConfig.host}:${poolConfig.port}/${poolConfig.database}). Test query: 1+1=${rows[0].result}`
    );
    return true;
  } catch (error) {
    console.error(
      `[DATABASE_ERROR] Local MySQL connection failed (${poolConfig.host}:${poolConfig.port}/${poolConfig.database}):`,
      error.message
    );
    return false;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

module.exports = db;
module.exports.pool = pool;
module.exports.testConnection = testConnection;
