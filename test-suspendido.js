require('dotenv').config();
const sql = require('mssql');

const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  port: parseInt(process.env.DB_PORT) || 1433,
  database: 'sns_EESS_DataModel', 
  options: {
    encrypt: true, // For Azure
    trustServerCertificate: false // Change to true for local dev/self-signed certs
  }
};

async function test() {
  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request().query(`
      SELECT DISTINCT 
        Region_Planificacion_Id, Region_Planificacion, 
        Id_Area as Gerencia_Area_Id, Gerencia_Area, 
        Id_Zona, Zona,
        Administrada_Por, Pertenencia_Local, Tipo_Centro_Primer_Nivel
      FROM tbl_estab_modelo_establecimientos_BI 
      WHERE Suspendido = 0
        AND Region_Planificacion_Id IS NOT NULL 
        AND Id_Area IS NOT NULL 
        AND Id_Zona IS NOT NULL
    `);
    console.log("Filtros work!");

    const result2 = await pool.request().query(`
     SELECT TOP 5 
      ID_CENTRO AS idSns, 
      NombreCentro AS nombreCentro, 
      Region_Planificacion AS region_planificacion, 
      Gerencia_Area AS gerencia_areas, 
      Zona AS zona, 
      Nivel_atencion AS tipo_Establecimiento 
    FROM tbl_estab_modelo_establecimientos_BI 
    WHERE Suspendido = 0
    `);
    console.log("Establecimientos work!");
    
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}

test();
