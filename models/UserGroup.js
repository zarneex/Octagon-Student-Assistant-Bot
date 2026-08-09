const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const UserGroup = sequelize.define('UserGroup', {
    role: { type: DataTypes.ENUM('PARTICIPANT', 'CURATOR'), defaultValue: 'PARTICIPANT' }
});

module.exports = UserGroup;
