import { config } from 'dotenv';

// Match ConfigModule's local file precedence; existing environment values win.
config({ path: ['.env', '../.env'] });