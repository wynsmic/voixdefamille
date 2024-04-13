import app from './adapters/primary/http/app'
import * as dotenv from 'dotenv';


const configPath = `./config/.env.${process.env.NODE_ENV}`;
dotenv.config({ path: configPath });


const httpPort = process.env.APP_PORT
app.listen(httpPort, () => {
    console.log(`Server running on port:${httpPort}`);
  });