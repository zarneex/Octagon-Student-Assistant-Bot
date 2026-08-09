const { sequelize } = require('./models');
const bot = require('./bot/bot');
const { checkDeadlines } = require('./bot/notifications');

sequelize.sync().then(() => {
    console.log('Database synced');
    
    // Проверка дедлайнов каждый час
    setInterval(() => checkDeadlines(bot), 3600000);
    // И сразу при запуске
    checkDeadlines(bot);
    
    console.log('Bot is running...');
}).catch(err => {
    console.error('Database sync error:', err);
});
