const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const UserTask = sequelize.define('UserTask', {
    isCompleted: { type: DataTypes.BOOLEAN, defaultValue: false }
});

module.exports = UserTask;
