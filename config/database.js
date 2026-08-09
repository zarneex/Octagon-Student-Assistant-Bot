const { Sequelize } = require('sequelize');

const sequelize = new Sequelize('octagon_db', 'admin', 'admin_password', {
    host: 'localhost',
    dialect: 'mysql',
    logging: false
});

module.exports = sequelize;
