const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const csvParser = require('csv-parser');

/**
 * Ensures user upload directory exists
 */
const getOrCreateUserDir = (userId) => {
  const dir = path.join(__dirname, '..', 'uploads', userId.toString());
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

/**
 * Sanitizes table and column names for SQLite compatibility
 */
const sanitizeName = (name) => {
  return name
    .trim()
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/^[^a-zA-Z_]/, '_$1'); // Ensure it starts with a letter or underscore
};

/**
 * Infers SQL types from string values
 */
const inferType = (val) => {
  if (!val || val.trim() === '') return 'TEXT';
  const num = Number(val);
  if (!isNaN(num)) {
    return Number.isInteger(num) ? 'INTEGER' : 'REAL';
  }
  // Try checking for boolean/date
  if (val.toLowerCase() === 'true' || val.toLowerCase() === 'false') return 'INTEGER'; // SQLite uses 0/1
  return 'TEXT';
};

/**
 * Parses CSV file and detects headers and data types
 */
const parseCSVFile = (filePath) => {
  return new Promise((resolve, reject) => {
    const rows = [];
    fs.createReadStream(filePath)
      .pipe(csvParser())
      .on('data', (row) => rows.push(row))
      .on('end', () => resolve(rows))
      .on('error', (err) => reject(err));
  });
};

/**
 * Creates SQLite Database from CSV
 */
const importCSVToSQLite = async (userId, datasetName, originalCsvPath) => {
  const userDir = getOrCreateUserDir(userId);
  const dbFileName = `${Date.now()}_${sanitizeName(datasetName)}.sqlite`;
  const dbPath = path.join(userDir, dbFileName);

  const rows = await parseCSVFile(originalCsvPath);
  if (rows.length === 0) {
    throw new Error('CSV file is empty');
  }

  // Get headers
  const rawHeaders = Object.keys(rows[0]);
  const sanitizedHeaders = rawHeaders.map(h => sanitizeName(h));
  const tableName = sanitizeName(datasetName) || 'data';

  // Infer types
  const columnTypes = {};
  sanitizedHeaders.forEach((col, idx) => {
    const rawCol = rawHeaders[idx];
    // Check first 100 rows to infer types
    let type = 'INTEGER';
    for (let i = 0; i < Math.min(rows.length, 100); i++) {
      const val = rows[i][rawCol];
      const inferred = inferType(val);
      if (inferred === 'TEXT') {
        type = 'TEXT';
        break;
      } else if (inferred === 'REAL') {
        type = 'REAL';
      }
    }
    columnTypes[col] = type;
  });

  // Create SQLite Database
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath, (err) => {
      if (err) return reject(err);
    });

    db.serialize(() => {
      // Create table
      const columnsDef = sanitizedHeaders
        .map(col => `"${col}" ${columnTypes[col]}`)
        .join(', ');
      
      db.run(`CREATE TABLE "${tableName}" (${columnsDef})`, (err) => {
        if (err) {
          db.close();
          return reject(err);
        }
      });

      // Insert data in a transaction for speed
      db.run('BEGIN TRANSACTION');
      const placeholders = sanitizedHeaders.map(() => '?').join(', ');
      const insertSql = `INSERT INTO "${tableName}" (${sanitizedHeaders.map(h => `"${h}"`).join(', ')}) VALUES (${placeholders})`;
      const stmt = db.prepare(insertSql);

      for (const row of rows) {
        const values = rawHeaders.map(h => {
          const val = row[h];
          if (val === undefined || val === null || val.trim() === '') return null;
          // Parse values if numeric
          if (columnTypes[sanitizeName(h)] === 'INTEGER') {
            const intVal = parseInt(val, 10);
            return isNaN(intVal) ? null : intVal;
          }
          if (columnTypes[sanitizeName(h)] === 'REAL') {
            const realVal = parseFloat(val);
            return isNaN(realVal) ? null : realVal;
          }
          return val;
        });
        stmt.run(values, (err) => {
          if (err) console.error('Row insert error:', err);
        });
      }

      stmt.finalize();
      db.run('COMMIT', (err) => {
        if (err) {
          db.close();
          return reject(err);
        }

        db.close(() => {
          // Schema metadata to return
          const schemaMetadata = {
            [tableName]: sanitizedHeaders.map(col => ({
              name: col,
              type: columnTypes[col]
            }))
          };
          resolve({
            dbPath,
            schema: schemaMetadata
          });
        });
      });
    });
  });
};

/**
 * Gets schema and relationship information of a SQLite Database file
 */
const getSQLiteSchema = (dbPath) => {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
      if (err) return reject(err);
    });

    const schema = {};
    const relationships = [];

    db.all(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`, [], async (err, tables) => {
      if (err) {
        db.close();
        return reject(err);
      }

      try {
        for (const table of tables) {
          const tableName = table.name;
          
          // Get columns
          const columns = await new Promise((resCol, rejCol) => {
            db.all(`PRAGMA table_info("${tableName}")`, [], (err, info) => {
              if (err) return rejCol(err);
              resCol(info.map(col => ({
                name: col.name,
                type: col.type,
                primaryKey: col.pk === 1
              })));
            });
          });
          schema[tableName] = columns;

          // Get relationships (foreign keys)
          const fkeys = await new Promise((resFk, rejFk) => {
            db.all(`PRAGMA foreign_key_list("${tableName}")`, [], (err, info) => {
              if (err) return rejFk(err);
              resFk(info.map(fk => ({
                fromTable: tableName,
                fromColumn: fk.from,
                toTable: fk.table,
                toColumn: fk.to
              })));
            });
          });
          relationships.push(...fkeys);
        }
        db.close(() => {
          resolve({ schema, relationships });
        });
      } catch (error) {
        db.close();
        reject(error);
      }
    });
  });
};

/**
 * Safely executes a read-only query in SQLite
 */
const executeReadOnlyQuery = (dbPath, sqlQuery) => {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
      if (err) return reject(err);
    });

    const startTime = Date.now();
    db.all(sqlQuery, [], (err, rows) => {
      const duration = Date.now() - startTime;
      db.close();
      if (err) {
        return reject(err);
      }
      resolve({
        rows,
        duration,
        count: rows.length
      });
    });
  });
};

module.exports = {
  importCSVToSQLite,
  getSQLiteSchema,
  executeReadOnlyQuery,
  getOrCreateUserDir
};
