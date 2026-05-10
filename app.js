import express from "express";
import bodyParser from "body-parser";
import pg from "pg";
import dotenv from "dotenv";
dotenv.config();
//Setting up the server variables:
const app = express();
const port = process.env.PORT || 3000;
//Setting up the database:
const db = new pg.Client({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT
});
//Setting up the views folder:
app.use(express.static("public"));
//Connecting to the database:
db.connect();
//Setting up the body parser:
app.use(bodyParser.urlencoded({extended: true}));

//Setting up the function to get all books from the database:
async function getAllBooks(sort){
    //Defining the order map for sorting options
    const orderMap = {
        'bestRated': 'ORDER BY b.rating DESC',
        'lessRated': 'ORDER BY b.rating ASC',
        'newest': 'ORDER BY b.date_read DESC',
        'oldest': 'ORDER BY b.date_read ASC'
    };
    const orderClause = orderMap[sort] || "";
    //Defining the query to get all books from the database:
    const query = `SELECT l.id, l.isbn, b.* FROM library l JOIN book b ON l.book_id = b.id ${orderClause}`;
    //Executing the query and returning the result:
    try{
        const books = await db.query(query);
        return books.rows;
    }catch(error){
        console.log('Error obtaining books in function getAllBooks', error);
        return [];
    }
}


//Setting up the route to render the index page:
app.get("/", async(req, res) => {
    try{
        const sort = req.query.sort;
        const books = await getAllBooks(sort);
        //Formatting the books to include the date_read property in the correct format:
        const formattedBooks = books.map(book => ({
            ...book,
            date_read: new Date(book.date_read).toLocaleDateString('en-US', {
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
//Setting up the route to render the book page(This page will show the book notes):
app.get("/book/:id", async(req, res) => {
    try{
        const bookId = req.params.id;
        const query = "SELECT l.id, l.isbn, b.* FROM library l JOIN book b ON l.book_id = b.id WHERE l.id = $1";
        const result = await db.query(query, [bookId]);
        const book = result.rows[0];
        //If the book is not found, send a 404 error:
        if (!book) {
            res.status(404).send('Book not found');
            return;
        }
        book.date_read = new Date(book.date_read).toLocaleDateString('en-US', {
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

//Defining the route to render the new book page(This page will allow the user to add a new book):
app.get("/new", (req, res) => {
    res.render("new.ejs");
});
//Defining the route to handle the form submission for adding a new book and registering it in the database:
app.post("/add", async(req,res)=> {
    try{
        const title = req.body.title;
        const author = req.body.author;
        const rating = req.body.rating;
        const date_read = req.body.date_read;
        const notes = req.body.notes;
        const review = req.body.review;

        const query = "INSERT INTO book (title,author, rating, date_read, notes, review) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id";
        const values = [title, author, rating, date_read, notes, review];
        const result = await db.query(query, values);

        //The isbn is required to render the book front image:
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
//Declaring the deletion route - This route send a Delete query to the DB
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
//This route generate the editing page where all the inputs and information about that books is visualized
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
        book.date_read = new Date(book.date_read).toISOString().slice(0, 10);
        res.render("edit.ejs", {book: book});
    }catch(error){
        console.error(error);
        res.status(500).send('Internal Server Error');
    }
});
//This is the POST Route where the UPDATE command is send to the DB
app.post("/edit/:id", async(req, res) => {
    try{
        const bookId = req.params.id;
        const {title, author, rating, date_read, isbn, notes, review} = req.body;
        const query = "UPDATE book SET title = $1, author = $2, rating = $3, date_read = $4, notes = $5, review = $6 WHERE id = $7";
        if(isbn && isbn !== ''){
            const query2 = "UPDATE library SET isbn = $1 WHERE book_id = $2";
            await db.query(query2, [isbn, bookId]);
        }
        await db.query(query, [title, author, rating, date_read, notes, review, bookId]);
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