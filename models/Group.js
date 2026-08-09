const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Group = sequelize.define('Group', {
    name: { type: DataTypes.STRING, unique: true, allowNull: false },
    isApproved: { type: DataTypes.BOOLEAN, defaultValue: false }
});

module.exports = Group;
