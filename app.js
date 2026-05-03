import express from "express";
import bodyParser from "body-parser";
import pg from "pg";
import dotenv from "dotenv";
dotenv.config();

const app = express();
const port = process.env.PORT || 3000;
const db = new pg.Client({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT
});

app.use(express.static("public"));
db.connect();
app.use(bodyParser.urlencoded({extended: true}));

async function getAllBooks(sort){
    const orderMap = {
        'bestRated': 'ORDER BY b.rating DESC',
        'lessRated': 'ORDER BY b.rating ASC',
        'newest': 'ORDER BY b.date_readed DESC',
        'oldest': 'ORDER BY b.date_readed ASC'
    };
    const orderClause = orderMap[sort] || "";
    const query = `SELECT l.id, l.isbn, b.* FROM library l JOIN book b ON l.book_id = b.id ${orderClause}`;
    try{
        const books = await db.query(query);
        return books.rows;
    }catch(error){
        console.log('Error obtaining books in function getAllBooks', error);
        return [];
    }
}



app.get("/", async(req, res) => {
    try{
        const sort = req.query.sort;
        const books = await getAllBooks(sort);
        const formattedBooks = books.map(book => ({
            ...book,
            date_readed: new Date(book.date_readed).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            }),
        }));
        res.render("index.ejs", {books: formattedBooks, sort: sort});
    }catch(error){
        console.error(error);
        res.status(500).send('Internal Server Error');
    }
});
app.get("/book/:id", async(req, res) => {
    try{
        const bookId = req.params.id;
        const query = "SELECT l.id, l.isbn, b.* FROM library l JOIN book b ON l.book_id = b.id WHERE l.id = $1";
        const result = await db.query(query, [bookId]);
        const book = result.rows[0];
        if (!book) {
            res.status(404).send('Book not found');
            return;
        }
        book.date_readed = new Date(book.date_readed).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        res.render("bookPage.ejs", {book: book});
    }catch (error) {
        console.log('Error obtaining book in function getBook', error);
        res.redirect('/');
    }
});


app.get("/new", (req, res) => {
    res.render("new.ejs");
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
app.post("/delete/:id", async(req, res) => {
   try{
       const bookId = req.params.id;
       const query = "DELETE FROM library WHERE id = $1";
       const query2 = "DELETE FROM book WHERE id = $1";
       await db.query(query, [bookId]);
       await db.query(query2, [bookId]);
       res.redirect('/');
   } catch(error){
       console.error(error);
       res.status(500).send('Internal Server Error');
   }
});
app.get("/edit/:id", async(req, res) => {
    try{
        const bookId = req.params.id;
        const query = "SELECT l.id, l.isbn, b.* FROM library l JOIN book b ON l.book_id = b.id WHERE l.id = $1";
        const result = await db.query(query, [bookId]);
        const book = result.rows[0];
        if (!book) {
            res.status(404).send('Book not found');
            return;
        }
        book.date_readed = new Date(book.date_readed).toISOString().slice(0, 10);
        res.render("edit.ejs", {book: book});
    }catch(error){
        console.error(error);
        res.status(500).send('Internal Server Error');
    }
});
app.post("/edit/:id", async(req, res) => {
    try{
        const bookId = req.params.id;
        const {title, author, rating, date_readed, isbn, notes, review} = req.body;
        const query = "UPDATE book SET title = $1, author = $2, rating = $3, date_readed = $4, notes = $5, review = $6 WHERE id = $7";
        if(isbn && isbn !== ''){
            const query2 = "UPDATE library SET isbn = $1 WHERE book_id = $2";
            await db.query(query2, [isbn, bookId]);
        }
        await db.query(query, [title, author, rating, date_readed, notes, review, bookId]);
        res.redirect(`/book/${bookId}`);
    }catch(error){
        console.error(error);
        res.status(500).send('Internal Server Error');
    }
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