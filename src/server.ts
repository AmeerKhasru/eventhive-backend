import app from "./app";


const PORT = process.env.PORT || 4000;
const startServer =()=>{

    try {
        app.listen(PORT, () => {
  console.log(`Example app listening on port ${PORT}`)
})
        
    } catch (error) {
        console.error("Failed to connect server");
    }

};
startServer();