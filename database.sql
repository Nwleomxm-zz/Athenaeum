-- ============================================
-- ATHENAEUM LIBRARY SYSTEM - DATABASE SCHEMA
-- Based on the schema you provided, extended with:
--   - users.username   (app logs in by username, not email)
--   - users.student_no (student ID number, students only)
-- ============================================
CREATE DATABASE IF NOT EXISTS library_system;
USE library_system;

-- ============================================
-- TABLE: USERS
-- ============================================
CREATE TABLE users (
    user_id     INT AUTO_INCREMENT PRIMARY KEY,
    full_name   VARCHAR(150) NOT NULL,
    username    VARCHAR(100) NOT NULL UNIQUE,
    email       VARCHAR(150) NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,          -- bcrypt hash (password_hash)
    role        ENUM('admin', 'student') NOT NULL DEFAULT 'student',
    student_no  VARCHAR(50) NULL,               -- only used when role = 'student'
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- TABLE: CATEGORIES
-- ============================================
CREATE TABLE categories (
    category_id     INT AUTO_INCREMENT PRIMARY KEY,
    category_name   VARCHAR(100) NOT NULL UNIQUE
);

-- ============================================
-- TABLE: BOOKS
-- ============================================
CREATE TABLE books (
    book_id         INT AUTO_INCREMENT PRIMARY KEY,
    category_id     INT NOT NULL,
    title           VARCHAR(255) NOT NULL,
    author          VARCHAR(150) NOT NULL,
    isbn            VARCHAR(20) NOT NULL UNIQUE,
    publisher       VARCHAR(150),
    published_year  YEAR,
    quantity        INT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_books_category
        FOREIGN KEY (category_id) REFERENCES categories(category_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);

-- ============================================
-- TABLE: TRANSACTIONS
-- (available copies = quantity - COUNT(status='Borrowed'))
-- ============================================
CREATE TABLE transactions (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    user_id             INT NOT NULL,           -- the borrowing student
    book_id             INT NOT NULL,
    approved_by         INT NULL,               -- admin/librarian who approved/rejected
    borrow_date         DATE NULL,
    due_date            DATE NULL,
    return_date         DATE NULL,
    status              ENUM('Pending', 'Borrowed', 'Returned', 'Rejected') NOT NULL DEFAULT 'Pending',
    rejection_reason    VARCHAR(255) NULL,
    created_at          DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_transactions_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_transactions_book
        FOREIGN KEY (book_id) REFERENCES books(book_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_transactions_approved_by
        FOREIGN KEY (approved_by) REFERENCES users(user_id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_books_title ON books(title);
CREATE INDEX idx_books_author ON books(author);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_user ON transactions(user_id);

-- ============================================
-- SEED: Categories
-- ============================================
INSERT INTO categories (category_name) VALUES
('Fiction'), ('Non-Fiction'), ('Science'), ('Technology'), ('History'), ('Biography');

-- ============================================
-- SEED: Admin account
-- Username: admin   Password: admin123
-- (hash below is a verified bcrypt hash of 'admin123', works with PHP's password_verify)
-- ============================================
INSERT INTO users (full_name, username, email, password, role)
VALUES ('Head Librarian', 'admin', 'admin@athenaeum.local',
        '$2b$10$5UKPlxXY.Q2q0aP7TTYMOOt52B0OgjO.wJi7z6EgfdSny/cPXXUri', 'admin');

-- ============================================
-- SEED: A few starter books
-- ============================================
INSERT INTO books (category_id, title, author, isbn, publisher, published_year, quantity) VALUES
((SELECT category_id FROM categories WHERE category_name='Fiction'),     'The Silent Orchard', 'Mira Callahan', '978-0-14-028333-4', 'Windmere Press', 2018, 4),
((SELECT category_id FROM categories WHERE category_name='Science'),     'Foundations of Thermodynamics', 'R. K. Patel', '978-1-23-456789-0', 'Academic Range', 2015, 2),
((SELECT category_id FROM categories WHERE category_name='Technology'),  'Clean Architecture', 'Robert C. Martin', '978-0-13-449416-6', 'Prentice Hall', 2017, 3),
((SELECT category_id FROM categories WHERE category_name='History'),     'A Brief History of Empires', 'Thomas Vance', '978-0-14-303943-2', 'Meridian Books', 2012, 2),
((SELECT category_id FROM categories WHERE category_name='Biography'),   'Steve Jobs', 'Walter Isaacson', '978-1-45-162457-4', 'Simon & Schuster', 2011, 3);
