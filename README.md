# Athenaeum

Athenaeum is a fully functional library management system that allows librarians to manage a book catalog and borrow requests, while students can browse, search, and request to borrow books online.

## Tech Stack
- HTML
- CSS
- JavaScript
- PHP
- SQL (MySQL)

## Stakeholders

The system has two types of users:

### Admin / Librarian
Responsible for the management side of the system.

**Functions:**
- Login
- Manage books
- Manage categories
- View registered students
- View pending requests
- Approve or reject borrow requests
- Confirm returned books
- Generate reports
- Logout

### Student / Borrower
Responsible for browsing and borrowing books.

**Functions:**
- Register
- Login
- Search books
- View book details
- Submit borrow request
- View borrow history
- Logout

## How to Run
1. Clone the repo into your `htdocs` folder (e.g. `C:\xampp\htdocs\athenaeum`)
2. Start Apache and MySQL using the XAMPP Control Panel
3. Import the database file (`.sql`) via phpMyAdmin
4. Open your browser and go to `http://localhost/athenaeum`
