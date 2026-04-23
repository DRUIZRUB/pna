require('dotenv').config();
const sql = require('mssql');
const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  port: parseInt(process.env.DB_PORT) || 1433,
  database: 'sns_EESS_DataModel',
  options: { encrypt: true, trustServerCertificate: false }
};
sql.connect(dbConfig).then(async pool => {
  const res = await pool.request().query("SELECT TOP 1 * FROM tbl_estab_modelo_establecimientos_BI");
  if (res.recordset.length > 0) console.log(Object.keys(res.recordset[0]));
  process.exit(0);
})
