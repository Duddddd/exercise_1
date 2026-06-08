import * as dotenv from 'dotenv';
import * as path from 'path';

// Load .env.test first (highest priority), then fall back to .env if needed
dotenv.config({ path: path.resolve(process.cwd(), '.env.test') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
