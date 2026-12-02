import app from "./app.js";
import config from "./config/index.js";
import { pool } from "./config/db.js";
import { initDatabase } from "./config/initDb.js";


const startServer = async()=>{

    try {

        const time = await pool.query("SELECT NOW()");
        console.log("Database connected successfully on: ",time.rows[0].now);

        initDatabase();

        app.listen(config.port, () => {
  console.log(`Example app listening on port ${config.port}`)
})
        
    } catch (error) {
        console.error("Failed to connect server");
    }

};
startServer();


export default app;