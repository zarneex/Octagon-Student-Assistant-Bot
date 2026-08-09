const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Subject = sequelize.define('Subject', {
    name: { type: DataTypes.STRING, allowNull: false },
    type: { type: DataTypes.ENUM('GROUP', 'PERSONAL'), defaultValue: 'GROUP' },
    isApproved: { type: DataTypes.BOOLEAN, defaultValue: false }
});

module.exports = Subject;
