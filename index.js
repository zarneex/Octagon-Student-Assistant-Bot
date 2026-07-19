const express = require('express');
const mysql = require('mysql2/promise');
const { TelegramBot } = require('node-telegram-bot-api');
const app = express();
const PORT = 3000;

// Токен телеграм бота
const token = '8775331835:AAFMM1fj_jcUv1VZ30yGPAq8cFOklebWCpM';

// Создание экземпляра бота
const bot = new TelegramBot(token, { polling: true });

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

// Состояния пользователей для команд, требующих ввода
const userStates = {};

// Функция для получения предмета по ID
async function handleGetItem(chatId, itemId) {
    const id = itemId.trim();
    if (isNaN(parseInt(id))) {
        return bot.sendMessage(chatId, "Ошибка (укажите числовой ID)");
    }
    try {
        const [rows] = await pool.query('SELECT * FROM Items WHERE id = ?', [id]);
        if (rows.length > 0) {
            const item = rows[0];
            bot.sendMessage(chatId, `(${item.id}) - ${item.name}: ${item.desc}`);
        } else {
            bot.sendMessage(chatId, "Предмет не найден.");
        }
    } catch (error) {
        console.error(error);
        bot.sendMessage(chatId, "Ошибка при получении данных из БД.");
    }
}

// Функция для удаления предмета по ID
async function handleDeleteItem(chatId, itemId) {
    const id = itemId.trim();
    if (isNaN(parseInt(id))) {
        return bot.sendMessage(chatId, "Ошибка (укажите числовой ID)");
    }
    try {
        const [result] = await pool.query('DELETE FROM Items WHERE id = ?', [id]);
        if (result.affectedRows > 0) {
            bot.sendMessage(chatId, "Удачно");
        } else {
            bot.sendMessage(chatId, "Ошибка");
        }
    } catch (error) {
        console.error(error);
        bot.sendMessage(chatId, "Ошибка при выполнении операции удаления.");
    }
}

// Установка меню команд
bot.setMyCommands([
    { command: '/start', description: 'Запустить бота' },
    { command: '/help', description: 'Показать список всех команд' },
    { command: '/site', description: 'Перейти на сайт Октагона' },
    { command: '/creator', description: 'Узнать автора бота' },
    { command: '/randomitem', description: 'Получить случайный предмет' },
    { command: '/getitembyid', description: 'Найти предмет по ID' },
    { command: '/deleteitem', description: 'Удалить предмет по ID' },
]);

// Ответ бота на команду /start
bot.onText(/\/start/i, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, 'Привет, октагон! \n/help - Показать список команд\n');
});

// Команда /help - возвращает список команд
bot.onText(/\/help/i, (msg) => {
    const chatId = msg.chat.id;
    const response = "Список доступных команд:\n" +
                     "/help - Показать список команд\n" +
                     "/site - Ссылка на сайт Октагона\n" +
                     "/creator - ФИО создателя бота\n" +
                     "/randomItem - Случайный предмет из БД\n" +
                     "/getItemByID {id} - Поиск предмета по ID\n" +
                     "/deleteItem {id} - Удаление предмета по ID";
    bot.sendMessage(chatId, response);
});

// Команда /randomItem - возвращает случайный предмет
bot.onText(/\/randomItem/i, async (msg) => {
    const chatId = msg.chat.id;
    try {
        const [rows] = await pool.query('SELECT * FROM Items ORDER BY RAND() LIMIT 1');
        if (rows.length > 0) {
            const item = rows[0];
            bot.sendMessage(chatId, `(${item.id}) - ${item.name}: ${item.desc}`);
        } else {
            bot.sendMessage(chatId, "В базе данных нет предметов.");
        }
    } catch (error) {
        console.error(error);
        bot.sendMessage(chatId, "Ошибка при получении данных из БД.");
    }
});

// Команда /deleteItem {id} - удаляет предмет по ID
bot.onText(/\/deleteItem(?:\s+(.+))?/i, async (msg, match) => {
    const chatId = msg.chat.id;
    const itemId = match[1];
    
    if (itemId) {
        await handleDeleteItem(chatId, itemId);
    } else {
        userStates[chatId] = 'WAITING_FOR_DELETE_ID';
        bot.sendMessage(chatId, "Пожалуйста, введите ID предмета, который вы хотите удалить, или /cancel для отмены:");
    }
});

// Команда /getItemByID {id} - возвращает предмет по ID
bot.onText(/\/getItemByID(?:\s+(.+))?/i, async (msg, match) => {
    const chatId = msg.chat.id;
    const itemId = match[1];
    
    if (itemId) {
        await handleGetItem(chatId, itemId);
    } else {
        userStates[chatId] = 'WAITING_FOR_GET_ID';
        bot.sendMessage(chatId, "Пожалуйста, введите ID предмета, который вы хотите найти, или /cancel для отмены:");
    }
});

// Команда /site - отправляет ссылку на сайт
bot.onText(/\/site/i, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, "https://octagon-students.ru/");
});

// Команда /creator - отправляет ФИО создателя
bot.onText(/\/creator/i, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, "Власов Максим Сергеевич");
});

// Ответ бота на любое текстовое сообщение
bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text;

    if (!text) return;

    // Обработка отмены
    if (text.toLowerCase() === '/cancel') {
        if (userStates[chatId]) {
            delete userStates[chatId];
            return bot.sendMessage(chatId, "Действие отменено.");
        }
    }

    // Если сообщение начинается с /, игнорируем его здесь (onText обработает), но сбрасываем состояние
    if (text.startsWith('/')) {
        delete userStates[chatId];
        return;
    }

    // Если мы ждем ID для поиска
    if (userStates[chatId] === 'WAITING_FOR_GET_ID') {
        delete userStates[chatId];
        return await handleGetItem(chatId, text);
    }

    // Если мы ждем ID для удаления
    if (userStates[chatId] === 'WAITING_FOR_DELETE_ID') {
        delete userStates[chatId];
        return await handleDeleteItem(chatId, text);
    }

    bot.sendMessage(chatId, 'Привет, октагон! \n/help - Показать список команд\n');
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
