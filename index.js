const express = require('express');
const app = express();
const PORT = 3000;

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

// Запуск сервера
app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}/`);
});
