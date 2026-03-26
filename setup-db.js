import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

async function setupDB() {
  console.log('--- TimePulse Database Setup ---');
  
  const config = {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || ''
  };

  console.log(`Connecting to ${config.host}:${config.port} as ${config.user}...`);
  
  let connection;
  try {
    connection = await mysql.createConnection(config);
    
    const schemaPath = path.join(__dirname, 'schema.sql');
    if (!fs.existsSync(schemaPath)) {
      throw new Error('schema.sql not found! Please ensure it is in the same directory.');
    }

    console.log('Reading schema.sql...');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    // Split by semicolon, but be careful with seeded strings
    const commands = schema.split(/;(?=(?:[^']*'[^']*')*[^']*$)/).filter(cmd => cmd.trim());

    console.log(`Executing ${commands.length} SQL commands...`);
    
    for (let i = 0; i < commands.length; i++) {
        const cmd = commands[i].trim();
        if (!cmd) continue;
        
        try {
            await connection.query(cmd);
            process.stdout.write('.');
        } catch (err) {
            console.error(`\n[ERROR] Command ${i+1} failed:`, err.message);
            // Don't stop on IGNORE errors
            if (!cmd.toUpperCase().includes('IGNORE')) {
                throw err;
            }
        }
    }

    console.log('\n\n✅ Database initialized successfully!');
    console.log('Default Admin: admin@example.com / admin123');
    console.log('Default Employee: priya@example.com / password123');

  } catch (err) {
    console.error('\n❌ Setup failed:', err.message);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

setupDB();
