const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
    telegramId: { type: DataTypes.BIGINT, unique: true, allowNull: false },
    username: { type: DataTypes.STRING },
    firstName: { type: DataTypes.STRING },
    lastName: { type: DataTypes.STRING },
    globalRole: { type: DataTypes.ENUM('USER', 'ADMIN'), defaultValue: 'USER' },
    lastGroupId: { type: DataTypes.INTEGER }
});

module.exports = User;
