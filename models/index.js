const sequelize = require('../config/database');
const User = require('./User');
const Group = require('./Group');
const UserGroup = require('./UserGroup');
const Subject = require('./Subject');
const Task = require('./Task');
const UserTask = require('./UserTask');

// Отношения Пользователь - Группа (многие ко многим)
User.belongsToMany(Group, { through: UserGroup });
Group.belongsToMany(User, { through: UserGroup });
UserGroup.belongsTo(User);
UserGroup.belongsTo(Group);

// Группа - Предмет
Group.hasMany(Subject);
Subject.belongsTo(Group);
User.hasMany(Subject, { foreignKey: 'createdBy' });
Subject.belongsTo(User, { foreignKey: 'createdBy' });

// Предмет - Задача
Subject.hasMany(Task);
Task.belongsTo(Subject);

// Группа - Задача
Group.hasMany(Task);
Task.belongsTo(Group);
User.hasMany(Task, { foreignKey: 'createdBy' });
Task.belongsTo(User, { foreignKey: 'createdBy' });

// Пользователь - Задача (статус выполнения, многие ко многим)
User.belongsToMany(Task, { through: UserTask });
Task.belongsToMany(User, { through: UserTask });
UserTask.belongsTo(User);
UserTask.belongsTo(Task);
Task.hasMany(UserTask);

module.exports = {
    sequelize,
    User,
    Group,
    UserGroup,
    Subject,
    Task,
    UserTask
};
