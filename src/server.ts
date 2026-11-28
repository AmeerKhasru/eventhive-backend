import app from "./app";
import config from "./config";
import { pool } from "./config/db";


const startServer = async()=>{

    try {

        const time = await pool.query("SELECT NOW()");
        console.log("Database connected successfully on: ",time.rows[0].now);

        app.listen(config.port, () => {
  console.log(`Example app listening on port ${config.port}`)
})
        
    } catch (error) {
        console.error("Failed to connect server");
    }

};
startServer();