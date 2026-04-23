require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sql = require('mssql');

const app = express();
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-requested-with']
}));
app.use(express.json());

// MSSQL Configuration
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

let poolPromise = new sql.ConnectionPool(dbConfig)
  .connect()
  .then(pool => {
    console.log('✅ Connected to Azure MSSQL Database Successfully! (sns_EESS_DataModel)');
    return pool;
  })
  .catch(err => {
    console.error('❌ Database Connection Failed! Bad Config or Firewall Blocked IP: ', err);
    process.exit(1);
  });

app.get('/api/establecimientos', async (req, res) => {
  try {
    const { region_id, gerencia_id, zona_id, nombreCentro, administrada_por, pertenencia_local, tipo_centro_primer_nivel } = req.query;
    const pool = await poolPromise;
    
    let queryStr = `SELECT TOP 200 
      ID_CENTRO AS idSns, 
      NombreCentro AS nombreCentro, 
      Region_Planificacion AS region_planificacion, 
      Gerencia_Area AS gerencia_areas, 
      Zona AS zona, 
      Nivel_atencion AS tipo_Establecimiento 
    FROM tbl_estab_modelo_establecimientos_BI 
    WHERE Suspendido = 0 `;
    
    const request = pool.request();

    if (region_id) {
      queryStr += ` AND Region_Planificacion_Id = @region_id`;
      request.input('region_id', sql.VarChar, region_id);
    }
    if (gerencia_id) {
      queryStr += ` AND Id_Area = @gerencia_id`;
      request.input('gerencia_id', sql.VarChar, gerencia_id);
    }
    if (zona_id) {
      queryStr += ` AND Id_Zona = @zona_id`;
      request.input('zona_id', sql.VarChar, zona_id);
    }
    if (nombreCentro) {
      queryStr += ` AND NombreCentro LIKE '%' + @nombreCentro + '%'`;
      request.input('nombreCentro', sql.VarChar, nombreCentro);
    }
    if (administrada_por) {
      queryStr += ` AND Administrada_Por = @administrada_por`;
      request.input('administrada_por', sql.VarChar, administrada_por);
    }
    if (pertenencia_local) {
      queryStr += ` AND Pertenencia_Local = @pertenencia_local`;
      request.input('pertenencia_local', sql.VarChar, pertenencia_local);
    }
    if (tipo_centro_primer_nivel) {
      queryStr += ` AND Tipo_Centro_Primer_Nivel = @tipo_centro_primer_nivel`;
      request.input('tipo_centro_primer_nivel', sql.VarChar, tipo_centro_primer_nivel);
    }

    queryStr += ` ORDER BY NombreCentro ASC`;

    const result = await request.query(queryStr);
    res.json({ status: 'success', data: result.recordset });

  } catch (err) {
    console.error("Error al consultar establecimientos:", err);
    res.status(500).json({ status: 'error', error: err.message });
  }
});

// Endpoint for the Dropdowns (Hierarchy Dump for Cascading)
app.get('/api/filtros', async (req, res) => {
  try {
    const pool = await poolPromise;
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
    
    res.json({
      status: 'success',
      data: result.recordset 
    });
  } catch (err) {
    res.status(500).json({ status: 'error', error: err.message });
  }
});

// Endpoint for Nomina (RRHH)
app.get('/api/nominas', async (req, res) => {
  try {
    const { idSns } = req.query;
    if (!idSns) return res.status(400).json({ status: 'error', error: 'idSns is required' });

    const pool = await poolPromise;
    const request = pool.request();
    
    // We query the HR DataModel explicitly
    const queryStr = `
      SELECT 
        CEDULA_O_PASAPORTE as cedula,
        NOMBRES as nombres,
        APELLIDOS as apellidos,
        DEFINICION_CARGO as cargo,
        CATEGORIA_EMPLEADO as categoria,
        LUGAR_DESIGNADO as lugar_designado,
        STATUS = 'En Nomina'
      FROM sns_RRHH_DataModel.dbo.tbl_nomina_sns
      WHERE ID_CENTRO = @idSns
        AND DESVINCULADO = 0
    `;
    
    request.input('idSns', sql.VarChar, idSns);
    const result = await request.query(queryStr);
    
      res.json({
      status: 'success',
      data: result.recordset
    });
  } catch (err) {
    console.error("Error al consultar nominas:", err);
    res.status(500).json({ status: 'error', error: err.message });
  }
});

// Endpoint for global Nomina search by cedula
app.get('/api/nomina/:cedula', async (req, res) => {
  try {
    const { cedula } = req.params;
    if (!cedula) return res.status(400).json({ status: 'error', error: 'cedula is required' });

    const pool = await poolPromise;
    const request = pool.request();
    
    // We query the HR DataModel explicitly globally
    const queryStr = `
      SELECT 
        CEDULA_O_PASAPORTE as cedula,
        NOMBRES as nombres,
        APELLIDOS as apellidos,
        DEFINICION_CARGO as cargo,
        CATEGORIA_EMPLEADO as categoria,
        LUGAR_DESIGNADO as lugar_designado,
        ID_CENTRO as id_centro_oficial,
        STATUS = 'En Nomina'
      FROM sns_RRHH_DataModel.dbo.tbl_nomina_sns
      WHERE CEDULA_O_PASAPORTE = @cedula
        AND DESVINCULADO = 0
    `;
    
    request.input('cedula', sql.VarChar, cedula);
    const result = await request.query(queryStr);
    
    res.json({
      status: 'success',
      data: result.recordset
    });
  } catch (err) {
    console.error("Error al buscar nomina por cedula:", err);
    res.status(500).json({ status: 'error', error: err.message });
  }
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 API Proxy Server running at http://localhost:${PORT}`);
});
