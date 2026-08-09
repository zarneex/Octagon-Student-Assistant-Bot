const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Task = sequelize.define('Task', {
    title: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT },
    deadline: { type: DataTypes.DATE },
    type: { type: DataTypes.ENUM('GROUP', 'PERSONAL'), defaultValue: 'GROUP' },
    isApproved: { type: DataTypes.BOOLEAN, defaultValue: false }
});

module.exports = Task;
