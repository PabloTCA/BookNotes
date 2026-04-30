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

// app.use(vie)
db.connect();
app.use(bodyParser.urlencoded({extended: true}));

async function getAllBooks(){
    try{
        const query = "SELECT l.id, b.* FROM library l JOIN book b ON l.book_id = b.id"
        const books = await db.query(query);
        // console.log(books.rows);
        return books.rows;
    }catch(error){
        console.log('Error obtaining books in function getAllBooks', error);
    }
}


app.get("/", async(req, res) => {
    const books = await getAllBooks();
    res.render("index.ejs", { books: books });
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