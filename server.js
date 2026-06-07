const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Подключение к БД
const db = new sqlite3.Database('./mydb.db', (err) => {
    if (err) {
        console.error('Ошибка подключения к БД:', err.message);
    } else {
        console.log('Подключено к базе данных SQLite.');
        initializeDatabase();
    }
});

// Создание таблиц
function initializeDatabase() {
    db.serialize(() => {
        // 1. Таблица пользователей
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            phone TEXT UNIQUE NOT NULL,
            username TEXT DEFAULT '',
            password TEXT NOT NULL,
            balance REAL DEFAULT 1000.00,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) console.error('Ошибка users:', err.message);
            else console.log('Таблица users готова');
        });

        // 2. Таблица категорий
        db.run(`CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            slug TEXT UNIQUE NOT NULL
        )`, (err) => {
            if (err) console.error('Ошибка categories:', err.message);
            else {
                console.log('Таблица categories готова');
                const categories = [
                    ['Интерьер', 'interior'],
                    ['Фигурки', 'figurines'],
                    ['Тарелки', 'plates'],
                    ['Кружки', 'mugs']
                ];
                categories.forEach(cat => {
                    db.run('INSERT OR IGNORE INTO categories (name, slug) VALUES (?, ?)', cat);
                });
            }
        });

        // 3. Таблица товаров
        db.run(`CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            price INTEGER NOT NULL,
            image TEXT DEFAULT '',
            category_slug TEXT,
            is_new INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (category_slug) REFERENCES categories(slug)
        )`, (err) => {
            if (err) console.error('Ошибка products:', err.message);
            else {
                console.log('Таблица products готова');
                initializeProducts();
            }
        });

        // 4. Таблица корзины
        db.run(`CREATE TABLE IF NOT EXISTS cart (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            product_id INTEGER NOT NULL,
            quantity INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (product_id) REFERENCES products(id),
            UNIQUE(user_id, product_id)
        )`, (err) => {
            if (err) console.error('Ошибка cart:', err.message);
            else console.log('Таблица cart готова');
        });

        // 5. Таблица заказов
        db.run(`CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            total_amount REAL NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )`, (err) => {
            if (err) console.error('Ошибка orders:', err.message);
            else console.log('Таблица orders готова');
        });

        // 6. Таблица позиций заказа
        db.run(`CREATE TABLE IF NOT EXISTS order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL,
            product_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL,
            price INTEGER NOT NULL,
            FOREIGN KEY (order_id) REFERENCES orders(id),
            FOREIGN KEY (product_id) REFERENCES products(id)
        )`, (err) => {
            if (err) console.error('Ошибка order_items:', err.message);
            else console.log('Таблица order_items готова');
        });

        // 7. Таблица для записи заказов
        db.run(`CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            date TEXT NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) console.error('Ошибка bookings:', err.message);
            else console.log('Таблица bookings готова');
        });

        // API: создание записи 
        app.post('/api/book', (req, res) => {
        const { name, phone, date } = req.body;
    
        if (!name || !phone || !date) {
            return res.status(400).json({ success: false, error: 'Заполните все поля' });
        }
        const cleanPhone = phone.replace(/\D/g, '');
    
        db.run(
            'INSERT INTO bookings (name, phone, date, status) VALUES (?, ?, ?, ?)',
            [name, cleanPhone, date, 'pending'],
        function(err) {
            if (err) {
                return res.status(500).json({ success: false, error: err.message });
            }
            res.json({ 
                success: true, 
                message: 'Вы успешно записаны!',
                booking_id: this.lastID 
            });
        }
    );
});

// API: получение записей
app.get('/api/bookings', (req, res) => {
    db.all('SELECT * FROM bookings ORDER BY date ASC, created_at DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        res.json({ success: true, bookings: rows });
    });
});
    });
}

// Добавление товаров
function initializeProducts() {
    db.get("SELECT COUNT(*) as count FROM products", (err, row) => {
        if (row.count > 0) return;
        
        console.log('Добавляем товары в базу...');
        
        const products = [
            // интерьер
            ['Вечный календарь', 5500, 'image/tovar/calend1.svg', 'interior', 1],
            ['Горшок цветочный "Грибочек"', 2500, 'image/tovar/gribochiki-gorsh6.svg', 'interior', 1],
            ['Интерьерный подсвечник', 4500, 'image/tovar/frogies8.svg', 'interior', 1],
            ['Ваза "Букет"', 1500, 'image/tovar/buket11.svg', 'interior', 1],
            ['Интерьерный подсвечник "Домик"', 2500, 'image/tovar/grib-podsvet14.svg', 'interior', 1],
            ['Интерьерный подсвечник "Котик"', 1500, 'image/tovar/cat-podsvet15.svg', 'interior', 1],
            // фигурки
            ['Фигурка "лисенок"', 1500, 'image/tovar/foxie2.svg', 'figurines', 0],
            ['Фигурка "Котик"', 2000, 'image/tovar/cat-bug3.svg', 'figurines', 0],
            ['Фигурка "Щенок"', 2500, 'image/tovar/dog-podves4.svg', 'figurines', 0],
            ['Солонка "кот под солями"', 2500, 'image/tovar/kot-pod-solami10.svg', 'figurines', 0],
            ['Фигурка "Котик с бантиком"', 5500, 'image/tovar/cat-bant12.svg', 'figurines', 0],
            // тарелки
            ['Дизайнерская тарелка "котики"', 1500, 'image/tovar/kotiki-gzel5.svg', 'plates', 0],
            ['Дизайнерская пиала "котик"', 2000, 'image/tovar/cat-pot7.svg', 'plates', 0],
            ['Дизайнерская тарелка "с голубой каемочкой"', 2500, 'image/tovar/golubaya9.svg', 'plates', 0],
            ['Дизайнерская тарелка "одеялко"', 4500, 'image/tovar/tarelka-odeyalo16.svg', 'plates', 0],
            // кружки
            ['Дизайнерская кружка "Тоторо"', 2000, 'image/tovar/totoro-chashka13.svg', 'mugs', 0]
        ];
        
        const stmt = db.prepare('INSERT INTO products (name, price, image, category_slug, is_new) VALUES (?, ?, ?, ?, ?)');
        products.forEach(p => stmt.run(p));
        stmt.finalize(() => {
            console.log(`Добавлено ${products.length} товаров`);
        });
    });
}

// регистрация
app.post('/api/register', async (req, res) => {
    const { phone, username, password } = req.body;
    
    if (!phone || !password) {
        return res.status(400).json({ success: false, error: 'Заполните все поля' });
    }
    if (password.length < 6) {
        return res.status(400).json({ success: false, error: 'Пароль минимум 6 символов' });
    }
    
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const cleanPhone = phone.replace(/\D/g, '');
        
        db.run('INSERT INTO users (phone, username, password, balance) VALUES (?, ?, ?, 1000)', 
            [cleanPhone, username || '', hashedPassword], function(err) {
                if (err) {
                    if (err.message.includes('UNIQUE')) {
                        return res.status(400).json({ success: false, error: 'Пользователь уже существует' });
                    }
                    return res.status(500).json({ success: false, error: err.message });
                }
                res.json({ success: true, userId: this.lastID });
            });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Ошибка регистрации' });
    }
});

// Вход
app.post('/api/login', async (req, res) => {
    const { phone, password } = req.body;
    const cleanPhone = phone.replace(/\D/g, '');
    
    db.get('SELECT * FROM users WHERE phone = ?', [cleanPhone], async (err, user) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        if (!user) return res.status(404).json({ success: false, error: 'Пользователь не найден' });
        
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) return res.status(401).json({ success: false, error: 'Неверный пароль' });
        
        res.json({ 
            success: true, 
            user: { 
                id: user.id, 
                phone: user.phone, 
                username: user.username,
                balance: user.balance 
            }
        });
    });
});

// Получение товаров
app.get('/api/products', (req, res) => {
    const { category, new_only } = req.query;
    
    let sql = 'SELECT * FROM products WHERE 1=1';
    const params = [];
    
    if (category && category !== 'all') {
        sql += ' AND category_slug = ?';
        params.push(category);
    }
    if (new_only === 'true') {
        sql += ' AND is_new = 1';
    }
    sql += ' ORDER BY created_at DESC';
    
    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        res.json({ success: true, products: rows });
    });
});

// Получение одного товара
app.get('/api/products/:id', (req, res) => {
    db.get('SELECT * FROM products WHERE id = ?', [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        if (!row) return res.status(404).json({ success: false, error: 'Товар не найден' });
        res.json({ success: true, product: row });
    });
});

// Вывод корзины
app.get('/api/cart/:userId', (req, res) => {
    const sql = `
        SELECT c.id as cart_id, c.quantity, p.id, p.name, p.price, p.image, p.category_slug 
        FROM cart c 
        JOIN products p ON c.product_id = p.id 
        WHERE c.user_id = ?
        ORDER BY c.created_at DESC
    `;
    db.all(sql, [req.params.userId], (err, rows) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        res.json({ success: true, cart: rows });
    });
});

// Добавление товара корзины
app.post('/api/cart/add', (req, res) => {
    const { user_id, product_id, quantity = 1 } = req.body;
    
    if (!user_id || !product_id) {
        return res.status(400).json({ success: false, error: 'Не указан пользователь или товар' });
    }
    
    // Проверка наличия товара
    db.get('SELECT * FROM cart WHERE user_id = ? AND product_id = ?', 
        [user_id, product_id], (err, existing) => {
            if (err) return res.status(500).json({ success: false, error: err.message });
            
            if (existing) {
                // Увеличиваем количество
                db.run('UPDATE cart SET quantity = quantity + ? WHERE id = ?', 
                    [quantity, existing.id], function(err) {
                        if (err) return res.status(500).json({ success: false, error: err.message });
                        res.json({ success: true, message: 'Количество увеличено' });
                    });
            } else {
                // Добавляем новый товар
                db.run('INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)', 
                    [user_id, product_id, quantity], function(err) {
                        if (err) return res.status(500).json({ success: false, error: err.message });
                        res.json({ success: true, message: 'Товар добавлен в корзину' });
                    });
            }
        });
});

// Корзина изменение товара
app.put('/api/cart/:cartId', (req, res) => {
    const { quantity } = req.body;
    db.run('UPDATE cart SET quantity = ? WHERE id = ?', [quantity, req.params.cartId], function(err) {
        if (err) return res.status(500).json({ success: false, error: err.message });
        res.json({ success: true, message: 'Количество обновлено' });
    });
});

// Корзина удаление товара
app.delete('/api/cart/:cartId', (req, res) => {
    db.run('DELETE FROM cart WHERE id = ?', [req.params.cartId], function(err) {
        if (err) return res.status(500).json({ success: false, error: err.message });
        res.json({ success: true, message: 'Товар удалён из корзины' });
    });
});

// Очищение корзины
app.delete('/api/cart/clear/:userId', (req, res) => {
    db.run('DELETE FROM cart WHERE user_id = ?', [req.params.userId], function(err) {
        if (err) return res.status(500).json({ success: false, error: err.message });
        res.json({ success: true, message: 'Корзина очищена' });
    });
});

// Оформление заказа
app.post('/api/order', (req, res) => {
    const { user_id, items, total_amount } = req.body;
    
    if (!user_id || !items || items.length === 0) {
        return res.status(400).json({ success: false, error: 'Нет товаров для заказа' });
    }
    
    db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        try {
            // Создание заказа
            db.run('INSERT INTO orders (user_id, total_amount, status) VALUES (?, ?, ?)', 
                [user_id, total_amount, 'pending'], function(err) {
                    if (err) throw err;
                    const orderId = this.lastID;
                    
                    // Добавление позиции заказа
                    const stmt = db.prepare(
                        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)'
                    );
                    items.forEach(item => {
                        stmt.run(orderId, item.product_id || item.id, item.quantity, item.price);
                    });
                    stmt.finalize();
                    
                    // Очищение корзины пользователя
                    db.run('DELETE FROM cart WHERE user_id = ?', [user_id], (err) => {
                        if (err) throw err;
                        
                        db.run('COMMIT');
                        res.json({ 
                            success: true, 
                            message: 'Заказ оформлен',
                            order_id: orderId 
                        });
                    });
                });
        } catch (error) {
            db.run('ROLLBACK');
            res.status(500).json({ success: false, error: error.message });
        }
    });
});

// Получение заказа пользователя
app.get('/api/orders/:userId', (req, res) => {
    const sql = `
        SELECT o.*, 
            GROUP_CONCAT(p.name || ' x' || oi.quantity, ', ') as items_list
        FROM orders o
        LEFT JOIN order_items oi ON o.id = oi.order_id
        LEFT JOIN products p ON oi.product_id = p.id
        WHERE o.user_id = ?
        GROUP BY o.id
        ORDER BY o.created_at DESC
    `;
    db.all(sql, [req.params.userId], (err, rows) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        res.json({ success: true, orders: rows });
    });
});

// Запуск сервера
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'main.html'));
});

app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});