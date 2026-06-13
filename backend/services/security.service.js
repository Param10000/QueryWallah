/**
 * Security Agent: Validates generated SQL queries to block write operations.
 */

// Forbidden SQL keywords for read-only database access
const FORBIDDEN_KEYWORDS = [
  'INSERT',
  'UPDATE',
  'DELETE',
  'DROP',
  'ALTER',
  'CREATE',
  'TRUNCATE',
  'REPLACE',
  'RENAME',
  'GRANT',
  'REVOKE',
  'ATTACH',
  'DETACH',
  'PRAGMA'
];

/**
 * Validates a SQL query string
 * @param {string} sql - SQL query to validate
 * @returns {object} { isValid: boolean, error: string|null }
 */
const validateSQLQuery = (sql) => {
  if (!sql || typeof sql !== 'string') {
    return { isValid: false, error: 'SQL query must be a non-empty string' };
  }

  // Remove comments (single line -- and multi-line /* ... */)
  let cleanSql = sql
    .replace(/--.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim();

  if (cleanSql === '') {
    return { isValid: false, error: 'SQL query is empty after removing comments' };
  }

  // Check if it starts with SELECT or WITH
  const upperSql = cleanSql.toUpperCase();
  const startsWithSelect = upperSql.startsWith('SELECT') || upperSql.startsWith('WITH');

  if (!startsWithSelect) {
    return { 
      isValid: false, 
      error: 'Unauthorized SQL command: Only SELECT read-only queries are permitted' 
    };
  }

  // Scan for forbidden keywords
  // We tokenize to avoid blocking values containing substring (e.g. "Create" in a text field)
  // We can use a regex that matches words that are not enclosed in quotes
  const wordPattern = /\b([a-zA-Z]+)\b/g;
  let match;
  
  // A simple but effective regex scan for keywords:
  // Split query by string literals (single/double quotes) to only check SQL keywords, not string values
  const parts = cleanSql.split(/('[^']*'|"[^"]*")/);
  
  for (let i = 0; i < parts.length; i++) {
    // Even indices are SQL code, odd indices are string literals
    if (i % 2 === 0) {
      const codePart = parts[i].toUpperCase();
      for (const keyword of FORBIDDEN_KEYWORDS) {
        const regex = new RegExp(`\\b${keyword}\\b`);
        if (regex.test(codePart)) {
          return {
            isValid: false,
            error: `Security Violation: SQL query contains forbidden keyword "${keyword}"`
          };
        }
      }
    }
  }

  return { isValid: true, error: null };
};

module.exports = {
  validateSQLQuery
};
