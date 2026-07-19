const express = require('express');
const mysql = require('mysql2/promise');
const { TelegramBot } = require('node-telegram-bot-api');
const app = express();
const PORT = 3000;

// Токен телеграм бота
const token = '8775331835:AAFMM1fj_jcUv1VZ30yGPAq8cFOklebWCpM';

// Создание экземпляра бота
const bot = new TelegramBot(token, { polling: true });

// Ответ бота на команду /start
bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, 'Привет, октагон! \n/help - Показать список команд\n');
});

// Команда /help - возвращает список команд
bot.onText(/\/help/, (msg) => {
    const chatId = msg.chat.id;
    const response = "Список доступных команд:\n" +
                     "/help - Показать список команд\n" +
                     "/site - Ссылка на сайт Октагона\n" +
                     "/creator - ФИО создателя бота";
    bot.sendMessage(chatId, response);
});

// Команда /site - отправляет ссылку на сайт
bot.onText(/\/site/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, "https://octagon-students.ru/");
});

// Команда /creator - отправляет ФИО создателя
bot.onText(/\/creator/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, "Власов Максим Сергеевич");
});

// Ответ бота на любое текстовое сообщение
bot.on('message', (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text;

    // Если сообщение начинается с /, игнорируем его здесь, так как оно обрабатывается через onText
    if (text && text.startsWith('/')) return;

    bot.sendMessage(chatId, 'Привет, октагон! \n/help - Показать список команд\n');
});

// Настройка подключения к MySQL (XAMPP)
const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'ChatBotTests',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Ответ на корневой URL
app.get('/', (req, res) => {
    res.send('<h1>Привет, Октагон!</h1>');
});

// Статический JSON ответ
app.get('/static', (req, res) => {
    res.json({
        header: "Hello",
        body: "Octagon NodeJS Test"
    });
});

// Динамический расчет
app.get('/dynamic', (req, res) => {
    const { a, b, c } = req.query;
    
    // Преобразование в числа
    const numA = parseFloat(a);
    const numB = parseFloat(b);
    const numC = parseFloat(c);

    // Проверка на корректность чисел и наличие всех переменных
    if (isNaN(numA) || isNaN(numB) || isNaN(numC)) {
        return res.json({ header: "Error" });
    }

    // Расчет по формуле (a*b*c) / 3
    const result = (numA * numB * numC) / 3;

    res.json({
        header: "Calculated",
        body: result.toString()
    });
});

// --- MySQL Routes ---

// 1. Получить все элементы (GET)
app.get('/getAllItems', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM Items');
        res.json(rows);
    } catch (error) {
        res.json(null);
    }
});

// 2. Добавить элемент (POST)
app.post('/addItem', async (req, res) => {
    const { name, desc } = req.query;

    if (!name || !desc) {
        return res.json(null);
    }

    try {
        const [result] = await pool.query('INSERT INTO Items (name, `desc`) VALUES (?, ?)', [name, desc]);
        const [rows] = await pool.query('SELECT * FROM Items WHERE id = ?', [result.insertId]);
        res.json(rows[0] || {});
    } catch (error) {
        res.json(null);
    }
});

// 3. Удалить элемент (POST)
app.post('/deleteItem', async (req, res) => {
    const { id } = req.query;
    const numId = parseInt(id);

    if (isNaN(numId)) {
        return res.json(null);
    }

    try {
        // Сначала получаем объект, чтобы вернуть его
        const [rows] = await pool.query('SELECT * FROM Items WHERE id = ?', [numId]);
        if (rows.length === 0) {
            return res.json({});
        }
        
        const deletedObject = rows[0];
        await pool.query('DELETE FROM Items WHERE id = ?', [numId]);
        res.json(deletedObject);
    } catch (error) {
        res.json(null);
    }
});

// 4. Обновить элемент (POST)
app.post('/updateItem', async (req, res) => {
    const { id, name, desc } = req.query;
    const numId = parseInt(id);

    if (isNaN(numId) || !name || !desc) {
        return res.json(null);
    }

    try {
        const [result] = await pool.query('UPDATE Items SET name = ?, `desc` = ? WHERE id = ?', [name, desc, numId]);
        
        if (result.affectedRows === 0) {
            return res.json({});
        }

        const [rows] = await pool.query('SELECT * FROM Items WHERE id = ?', [numId]);
        res.json(rows[0] || {});
    } catch (error) {
        res.json(null);
    }
});

// Запуск сервера
app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}/`);
});
