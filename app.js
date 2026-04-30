import express from "express";
import bodyParser from "body-parser";
import pg from "pg";

const app = express();
const port = process.env.PORT || 3000;
const db = new pg.Client({
    user: 'postgres',
    host: 'localhost',
    password: 'october22',
    database: 'booknotes',
    port: 5432
});
db.connect();
app.use(bodyParser.urlencoded({extended: true}));

app.get("/", (req, res) => {
    res.render("index");
})



app.listen(port, () => {
    console.log(`Server started on port: ${port}`);
})
process.on('SIGINT', async() =>{
    console.log("Shutting down...");
    await db.end();
    process.exit();
})
process.on('SIGTERM', async() => {
    console.log("Shutting down everything...");
    await db.end();
})