const { Task, User, UserGroup, sequelize } = require('../models');
const { Op } = require('sequelize');
const dayjs = require('dayjs');

const checkDeadlines = async (bot) => {
    const now = dayjs();
    const threeDays = now.add(3, 'day');
    const sevenDays = now.add(7, 'day');

    try {
        const tasks = await Task.findAll({
            where: {
                isApproved: true,
                deadline: {
                    [Op.gt]: now.toDate(),
                    [Op.lte]: sevenDays.toDate()
                }
            }
        });

        for (const task of tasks) {
            const diffDays = dayjs(task.deadline).diff(now, 'day');
            let message = '';
            
            if (diffDays === 7) {
                message = `⏰ Напоминание: До дедлайна задачи "${task.title}" осталась 1 неделя!`;
            } else if (diffDays <= 3 && diffDays > 0) {
                message = `⏰ Срочно: До дедлайна задачи "${task.title}" осталось менее 3 дней!`;
            }

            if (message) {
                if (task.type === 'GROUP') {
                    const ugs = await UserGroup.findAll({ where: { GroupId: task.GroupId }, include: [User] });
                    for (const ug of ugs) {
                        if (ug.User) bot.sendMessage(ug.User.telegramId, message).catch(() => {});
                    }
                } else {
                    const user = await User.findByPk(task.createdBy);
                    if (user) bot.sendMessage(user.telegramId, message).catch(() => {});
                }
            }
        }
    } catch (e) {
        console.error('Ошибка в уведомлениях:', e);
    }
};

module.exports = { checkDeadlines };
