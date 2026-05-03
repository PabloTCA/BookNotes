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

async function getAllBooks(sort){
    try{
        let query = "SELECT l.id, l.isbn, b.* FROM library l JOIN book b ON l.book_id = b.id";
        
        if (sort === 'bestRated') {
            query += " ORDER BY b.rating DESC";
        } else if (sort === 'lessRated') {
            query += " ORDER BY b.rating ASC";
        } else if (sort === 'newest') {
            query += " ORDER BY b.date_readed DESC";
        } else if (sort === 'oldest') {
            query += " ORDER BY b.date_readed ASC";
        }

        const books = await db.query(query);
        return books.rows;
    }catch(error){
        console.log('Error obtaining books in function getAllBooks', error);
    }
}
async function fetchImage(url) {
    const img = new Image();
    return new Promise((res, rej) => {
        img.onload = () => res(img);
        img.onerror = e => rej(e);
        img.src = url;
    });
}




app.get("/", async(req, res) => {
    const sort = req.query.sort;
    const books = await getAllBooks(sort);

    res.render("index.ejs", { books: books, sort: sort});
});
app.post("/add", async(req,res)=> {
    try{
        const title = req.body.title;
        const author = req.body.author;
        const rating = req.body.rating;
        const date_readed = req.body.date_readed;
        const notes = req.body.notes;
        const review = req.body.review;

        const query = "INSERT INTO book (title,author, rating, date_readed, notes, review) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id";
        const values = [title, author, rating, date_readed, notes, review];
        const result = await db.query(query, values);

        const isbn = req.body.isbn;
        const book_id = result.rows[0].id;
        const query2 = "INSERT INTO library (book_id, isbn) VALUES ($1, $2)";
        await db.query(query2, [book_id, isbn]);
        res.redirect('/');
    }catch(error){
        console.log('Error adding book in function addBook', error);
        res.redirect('/');
    }
});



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