const TelegramBot = require('node-telegram-bot-api');
const { User, Group, UserGroup, Subject, Task, UserTask, sequelize } = require('../models');
const { Op } = require('sequelize');
const dayjs = require('dayjs');
const customParseFormat = require('dayjs/plugin/customParseFormat');
dayjs.extend(customParseFormat);
const keyboards = require('./keyboards');
const esc = (text) => text ? String(text).replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, '\\$&') : '';

const token = '8775331835:AAFMM1fj_jcUv1VZ30yGPAq8cFOklebWCpM';
let bot;
try {
    bot = new TelegramBot(token, { polling: true });
} catch (e) {
    const TelegramBotAlt = require('node-telegram-bot-api').default || require('node-telegram-bot-api');
    bot = new TelegramBotAlt(token, { polling: true });
}

const userStates = {};

const checkRole = async (userId, groupId, role) => {
    const ug = await UserGroup.findOne({ where: { UserId: userId, GroupId: groupId } });
    if (!ug) return false;
    if (role === 'CURATOR' && ug.role === 'CURATOR') return true;
    if (role === 'PARTICIPANT') return true; 
    return false;
};

const getUser = async (msg) => {
    const from = msg.from || msg.message.from;
    const [user] = await User.findOrCreate({
        where: { telegramId: from.id },
        defaults: {
            username: from.username,
            firstName: from.first_name,
            lastName: from.last_name
        }
    });

    const chatId = msg.chat?.id || msg.message?.chat?.id;
    if (chatId && user.lastGroupId && (!userStates[chatId] || !userStates[chatId].currentGroupId)) {
        if (!userStates[chatId]) userStates[chatId] = {};
        userStates[chatId].currentGroupId = user.lastGroupId;
    }

    return user;
};

bot.onText(/\/start/, async (msg) => {
    await getUser(msg);
    const groups = await Group.findAll({ where: { isApproved: true } });
    bot.sendMessage(msg.chat.id, 'Какая группа нам нужна?', keyboards.groupMenu(groups));
});

bot.onText(/\/admin/, async (msg) => {
    const user = await getUser(msg);
    if (user.globalRole !== 'ADMIN') return bot.sendMessage(msg.chat.id, 'У вас нет прав администратора.');
    bot.sendMessage(msg.chat.id, 'Панель администратора:', keyboards.adminMenu);
});

bot.onText(/\/setadmin/, async (msg) => {
    const user = await getUser(msg);
    user.globalRole = 'ADMIN';
    await user.save();
    bot.sendMessage(msg.chat.id, 'Вы теперь администратор.');
});

bot.on('message', async (msg) => {
    if (!msg.text || msg.text.startsWith('/')) return;
    
    const chatId = msg.chat.id;
    if (!userStates[chatId]) userStates[chatId] = {};
    const state = userStates[chatId];

    if (msg.text === '❌ Отмена') {
        const gid = state?.currentGroupId;
        userStates[chatId] = gid ? { currentGroupId: gid } : {};
        const groups = await Group.findAll({ where: { isApproved: true } });
        return bot.sendMessage(chatId, 'Действие отменено.', gid ? keyboards.mainMenu(false) : keyboards.groupMenu(groups));
    }

    const groupRequiredActions = ['Задачи', 'Добавить задачу', '📢 Объявление группе', '🛠 Модерация'];
    if (groupRequiredActions.includes(msg.text) || (state?.step && state.step.startsWith('WAITING_FOR_TASK')) || state?.step === 'WAITING_FOR_SUBJECT_NAME' || state?.step === 'WAITING_FOR_ANNOUNCEMENT') {
        if (!state?.currentGroupId) {
            const groups = await Group.findAll({ where: { isApproved: true } });
            return bot.sendMessage(chatId, 'Сначала выберите группу:', keyboards.groupMenu(groups));
        }
    }

    if (state?.step === 'WAITING_FOR_GROUP_NAME') {
        const groupName = msg.text;
        try {
            const group = await Group.create({ name: groupName, isApproved: false });
            userStates[chatId] = { currentGroupId: state.currentGroupId };
            bot.sendMessage(chatId, 'Заявка на создание группы отправлена администратору.');
            const admins = await User.findAll({ where: { globalRole: 'ADMIN' } });
            admins.forEach(admin => {
                bot.sendMessage(admin.telegramId, `Новая заявка на группу: ${groupName}`, keyboards.adminGroupApproval(group.id));
            });
        } catch (e) {
            bot.sendMessage(chatId, 'Такая группа уже существует или произошла ошибка.');
        }
        return;
    }

    if (state?.step === 'WAITING_FOR_TASK_TITLE') {
        state.title = msg.text;
        state.step = 'WAITING_FOR_TASK_DESC';
        bot.sendMessage(chatId, 'Введите описание задачи:', keyboards.cancelBtn);
        return;
    }

    if (state?.step === 'WAITING_FOR_TASK_DESC') {
        state.description = msg.text;
        state.step = 'WAITING_FOR_TASK_DEADLINE';
        
        const now = dayjs();
        const example1 = now.add(1, 'day').format('DD.MM.YYYY 19:00');
        const example2 = now.add(3, 'day').format('DD.MM.YYYY');
        const example3 = '2026-08-16 19:00';
        
        const prompt = `Введите дедлайн в формате DD.MM.YY.
Примеры:
\`${example1}\`
\`${example2}\`
\`${example3}\`
\`15:00\` (сегодня)

Или выберите из быстрых вариантов:`;

        bot.sendMessage(chatId, prompt, { parse_mode: 'Markdown', ...keyboards.deadlinePresets });
        return;
    }

    if (state?.step === 'WAITING_FOR_TASK_DEADLINE') {
        let deadline;
        let input = msg.text.trim();
        input = input.replace(/^(\d{2})[ \-:](\d{2})[ \-:](\d{4})/, '$1.$2.$3');
        input = input.replace(/^(\d{2})[ \-:](\d{2})[ \-:](\d{2})(?!\d)/, '$1.$2.$3');
        input = input.replace(/^(\d{4})[ \-:](\d{2})[ \-:](\d{2})/, '$1.$2.$3');

        const formats = ['DD.MM.YYYY HH:mm', 'DD.MM.YYYY', 'DD.MM.YY HH:mm', 'DD.MM.YY', 'YYYY.MM.DD HH:mm', 'YYYY.MM.DD', 'HH:mm'];
        
        for (let format of formats) {
            const d = dayjs(input, format, true);
            if (d.isValid()) {
                if (format === 'HH:mm') {
                    deadline = d.date(dayjs().date()).month(dayjs().month()).year(dayjs().year()).toDate();
                } else {
                    deadline = d.toDate();
                }
                break;
            }
        }

        if (!deadline) {
            const d = new Date(input);
            if (!isNaN(d.getTime())) deadline = d;
        }

        if (!deadline) return bot.sendMessage(chatId, 'Неверный формат. Попробуйте еще раз:');
        
        state.deadline = deadline;
        const user = await getUser(msg);
        const subjects = await Subject.findAll({ 
            where: { GroupId: state.currentGroupId, [Op.or]: [{ type: 'GROUP', isApproved: true }, { type: 'PERSONAL', createdBy: user.id }] } 
        });
        state.step = 'WAITING_FOR_TASK_SUBJECT';
        bot.sendMessage(chatId, 'Выберите предмет:', keyboards.subjectsMenu(subjects));
        return;
    }

    if (state?.step === 'WAITING_FOR_SUBJECT_NAME') {
        const user = await getUser(msg);
        const isCurator = await checkRole(user.id, state.currentGroupId, 'CURATOR');
        const subjectType = state.subjectType || 'GROUP';
        const isSubjectApproved = subjectType === 'PERSONAL' || isCurator;
        
        const subject = await Subject.create({ 
            name: msg.text, GroupId: state.currentGroupId, createdBy: user.id, isApproved: isSubjectApproved, type: subjectType
        });
        
        if (state.title) {
            const isTaskApproved = state.type === 'PERSONAL' || isCurator;
            await Task.create({
                title: state.title, description: state.description, deadline: state.deadline,
                type: state.type, GroupId: state.currentGroupId, SubjectId: subject.id, createdBy: user.id, isApproved: isTaskApproved
            });
            state.step = null;
            bot.sendMessage(chatId, 'Задача добавлена.', keyboards.mainMenu(isCurator));
        } else {
            state.step = null;
            bot.sendMessage(chatId, isSubjectApproved ? 'Предмет добавлен.' : 'Заявка на добавление предмета отправлена.', keyboards.mainMenu(isCurator));
        }
        return;
    }

    if (state?.step === 'WAITING_FOR_ANNOUNCEMENT') {
        const groupId = state.currentGroupId;
        const ugs = await UserGroup.findAll({ where: { GroupId: groupId }, include: [User] });
        ugs.forEach(ug => {
            if (ug.User) {
                bot.sendMessage(ug.User.telegramId, `📢 *ОБЪЯВЛЕНИЕ:*\\n\\n${esc(msg.text)}`, { parse_mode: 'MarkdownV2' });
            }
        });
        state.step = null;
        bot.sendMessage(chatId, 'Отправлено.', keyboards.mainMenu(true));
        return;
    }

    if (msg.text === 'Задачи' || msg.text === 'Показать выполненные') {
        const user = await getUser(msg);
        const gid = state?.currentGroupId;
        if (!gid) return;

        const showCompleted = msg.text === 'Показать выполненные';
        const tasks = await Task.findAll({
            where: { GroupId: gid, [Op.or]: [{ type: 'GROUP', isApproved: true }, { type: 'PERSONAL', createdBy: user.id }] },
            include: [{ model: Subject }, { model: UserTask, where: { UserId: user.id }, required: false }]
        });

        if (tasks.length === 0) return bot.sendMessage(chatId, 'Задач нет.', keyboards.taskListButtons);

        const now = dayjs();
        const categorized = tasks.reduce((acc, t) => {
            const isCompleted = t.UserTasks && t.UserTasks.length > 0 && t.UserTasks[0].isCompleted;
            const isOverdue = dayjs(t.deadline).isBefore(now) && !isCompleted;
            if (isCompleted) acc.completed.push(t);
            else if (isOverdue) acc.overdue.push(t);
            else acc.active.push(t);
            return acc;
        }, { active: [], overdue: [], completed: [] });

        categorized.active.sort((a, b) => dayjs(a.deadline).diff(dayjs(b.deadline)));
        categorized.overdue.sort((a, b) => dayjs(a.deadline).diff(dayjs(b.deadline)));
        categorized.completed.sort((a, b) => dayjs(a.deadline).diff(dayjs(b.deadline)));

        let sortedTasks = [...categorized.active, ...categorized.overdue];
        if (showCompleted) sortedTasks = [...sortedTasks, ...categorized.completed];

        if (sortedTasks.length === 0) return bot.sendMessage(chatId, 'Актуальных задач нет.', keyboards.taskListButtons);

        let res = `📅 *Список задач${showCompleted ? esc(' (включая выполненные)') : ''}:*\n\n`;
        sortedTasks.forEach((t, i) => {
            const isCompleted = t.UserTasks && t.UserTasks.length > 0 && t.UserTasks[0].isCompleted;
            const isOverdue = dayjs(t.deadline).isBefore(now) && !isCompleted;
            let statusStr = isCompleted ? esc(' (Выполнено)') : (isOverdue ? esc(' (Просрочено)') : '');
            res += `${i + 1}\\. *${esc(t.title)}*${statusStr}\n   📚 ${esc(t.Subject?.name || '---')}\n   ⏰ ${esc(dayjs(t.deadline).format('DD.MM.YYYY HH:mm'))}\n   📝 ${esc(t.description || '---')}\n\n`;
        });

        bot.sendMessage(chatId, res, { parse_mode: 'MarkdownV2', ...keyboards.taskListButtons });
        return;
    }

    if (msg.text === 'Отметить выполненные') {
        const user = await getUser(msg);
        const tasks = await Task.findAll({
            where: { GroupId: state.currentGroupId, [Op.or]: [{ type: 'GROUP', isApproved: true }, { type: 'PERSONAL', createdBy: user.id }] },
            include: [{ model: UserTask, where: { UserId: user.id }, required: false }],
            order: [['deadline', 'ASC']]
        });

        const activeTasks = tasks.filter(t => !(t.UserTasks && t.UserTasks.length > 0 && t.UserTasks[0].isCompleted));
        if (activeTasks.length === 0) return bot.sendMessage(chatId, 'Нет активных задач.');

        const buttons = activeTasks.map(t => ([{ text: t.title, callback_data: `mark_done_${t.id}` }]));
        bot.sendMessage(chatId, 'Выберите задачу:', { reply_markup: { inline_keyboard: buttons } });
        return;
    }

    if (msg.text === 'Назад') {
        const user = await getUser(msg);
        const isCurator = await checkRole(user.id, state.currentGroupId, 'CURATOR');
        bot.sendMessage(chatId, 'Главное меню:', keyboards.mainMenu(isCurator));
        return;
    }

    if (msg.text.startsWith('/task')) {
        const tid = msg.text.includes('_') ? msg.text.split('_')[1] : msg.text.replace('/task', '');
        if (!tid) return;
        const user = await getUser(msg);
        const task = await Task.findByPk(tid, { include: [Subject, { model: UserTask, where: { UserId: user.id }, required: false }] });
        if (!task) return bot.sendMessage(chatId, 'Задача не найдена.');

        const isCompleted = task.UserTasks && task.UserTasks.length > 0 && task.UserTasks[0].isCompleted;
        const status = isCompleted ? ' (Выполнено)' : (dayjs(task.deadline).isBefore(dayjs()) ? ' (Просрочено)' : '');

        const details = `📋 *Задача:* ${esc(task.title)}
📚 *Предмет:* ${esc(task.Subject?.name || '---')}
⏰ *Дедлайн:* ${esc(dayjs(task.deadline).format('DD.MM.YYYY HH:mm'))}
📊 *Статус:* ${esc(status)}
📝 *Описание:* ${esc(task.description || 'Нет')}`;

        bot.sendMessage(chatId, details, { parse_mode: 'MarkdownV2', ...keyboards.taskMenu(task.id, isCompleted) });
        return;
    }

    if (msg.text === 'Добавить задачу') {
        state.step = 'WAITING_FOR_TASK_TYPE';
        bot.sendMessage(chatId, 'Тип задачи?', keyboards.taskTypeMenu);
        return;
    }

    if (msg.text === '📢 Объявление группе') {
        state.step = 'WAITING_FOR_ANNOUNCEMENT';
        bot.sendMessage(chatId, 'Введите текст:', keyboards.cancelBtn);
        return;
    }

    if (msg.text === '🛠 Модерация') {
        const user = await getUser(msg);
        if (!(await checkRole(user.id, state?.currentGroupId, 'CURATOR'))) return bot.sendMessage(chatId, 'Доступно только кураторам.');
        bot.sendMessage(chatId, 'Меню модерации:', keyboards.curatorModerationMenu);
        return;
    }

    if (msg.text === 'Настройки') return bot.sendMessage(chatId, 'Настройки пока в разработке.');
    if (msg.text === 'Расписание') return bot.sendMessage(chatId, 'Расписание пока не загружено.');
});

bot.on('callback_query', async (query) => {
    const chatId = query.message.chat.id;
    const data = query.data;
    if (!userStates[chatId]) userStates[chatId] = {};
    const state = userStates[chatId];

    try { await bot.answerCallbackQuery(query.id); } catch (e) {}

    try {
        if (data === 'pending_groups') {
            const groups = await Group.findAll({ where: { isApproved: false } });
            if (groups.length === 0) return bot.sendMessage(chatId, 'Нет групп.');
            bot.sendMessage(chatId, 'Группы на модерации:\n' + groups.map(g => `- ${g.name}`).join('\n'));
        }

        if (data === 'admin_pending_groups') {
            const user = await getUser(query);
            if (user.globalRole !== 'ADMIN') return;
            const groups = await Group.findAll({ where: { isApproved: false } });
            for (const g of groups) bot.sendMessage(chatId, `Заявка: ${g.name}`, keyboards.adminGroupApproval(g.id));
        }

        if (data.startsWith('select_group_')) {
            const gid = data.split('_')[2];
            const user = await getUser(query);
            const [ug] = await UserGroup.findOrCreate({ where: { UserId: user.id, GroupId: gid }, defaults: { role: 'PARTICIPANT' } });
            userStates[chatId] = { currentGroupId: gid };
            user.lastGroupId = gid;
            await user.save();
            bot.sendMessage(chatId, `Группа выбрана.`, keyboards.mainMenu(ug.role === 'CURATOR'));
        }

        if (data === 'add_group') {
            state.step = 'WAITING_FOR_GROUP_NAME';
            bot.sendMessage(chatId, 'Имя группы:', keyboards.cancelBtn);
        }

        if (data.startsWith('approve_group_')) {
            const g = await Group.findByPk(data.split('_')[2]);
            if (g) { g.isApproved = true; await g.save(); bot.sendMessage(chatId, `Одобрено: ${g.name}`); }
        }

        if (data.startsWith('reject_group_')) {
            const g = await Group.findByPk(data.split('_')[2]);
            if (g) { const name = g.name; await g.destroy(); bot.sendMessage(chatId, `Группа "${name}" отклонена.`); }
        }

        if (data.startsWith('task_type_')) {
            state.type = data.split('_')[2].toUpperCase();
            state.step = 'WAITING_FOR_TASK_TITLE';
            bot.sendMessage(chatId, 'Название задачи:', keyboards.cancelBtn);
        }

        if (data.startsWith('select_subject_')) {
            const sid = data.split('_')[2];
            const user = await getUser(query);
            const isCurator = await checkRole(user.id, state.currentGroupId, 'CURATOR');
            const isApproved = state.type === 'PERSONAL' || isCurator;
            await Task.create({
                title: state.title, description: state.description, deadline: state.deadline,
                type: state.type, GroupId: state.currentGroupId, SubjectId: sid, createdBy: user.id, isApproved
            });
            state.step = null;
            bot.sendMessage(chatId, isApproved ? 'Задача добавлена.' : 'На модерации.', keyboards.mainMenu(isCurator));
        }

        if (data.startsWith('add_subject_')) {
            state.step = 'WAITING_FOR_SUBJECT_NAME';
            state.subjectType = data.split('_')[2].toUpperCase();
            bot.sendMessage(chatId, 'Введите название предмета:', keyboards.cancelBtn);
        }

        if (data === 'mod_tasks') {
            const tasks = await Task.findAll({ where: { GroupId: state.currentGroupId, isApproved: false, type: 'GROUP' }, include: [Subject] });
            for (const t of tasks) bot.sendMessage(chatId, `Задача: ${t.title}`, keyboards.taskApprovalMenu(t.id));
        }

        if (data === 'mod_subjects') {
            const subjects = await Subject.findAll({ where: { GroupId: state.currentGroupId, isApproved: false } });
            for (const s of subjects) bot.sendMessage(chatId, `Предмет: ${s.name}`, keyboards.subjectApprovalMenu(s.id));
        }

        if (data.startsWith('approve_task_')) {
            const t = await Task.findByPk(data.split('_')[2]);
            if (t) { t.isApproved = true; await t.save(); bot.sendMessage(chatId, 'Одобрено.'); }
        }

        if (data.startsWith('reject_task_')) {
            const t = await Task.findByPk(data.split('_')[2]);
            if (t) { await t.destroy(); bot.sendMessage(chatId, 'Отклонено.'); }
        }

        if (data.startsWith('approve_subject_')) {
            const s = await Subject.findByPk(data.split('_')[2]);
            if (s) { s.isApproved = true; await s.save(); bot.sendMessage(chatId, 'Одобрено.'); }
        }

        if (data.startsWith('reject_subject_')) {
            const s = await Subject.findByPk(data.split('_')[2]);
            if (s) { await s.destroy(); bot.sendMessage(chatId, 'Отклонено.'); }
        }

        if (data === 'admin_roles') {
            const groups = await Group.findAll({ where: { isApproved: true } });
            const buttons = groups.map(g => ([{ text: g.name, callback_data: `admin_manage_group_${g.id}` }]));
            bot.sendMessage(chatId, 'Выберите группу:', { reply_markup: { inline_keyboard: buttons } });
        }

        if (data === 'back_to_main') {
            const user = await getUser(query);
            const isCurator = await checkRole(user.id, state.currentGroupId, 'CURATOR');
            bot.sendMessage(chatId, 'Главное меню:', keyboards.mainMenu(isCurator));
        }

        if (data.startsWith('admin_manage_group_')) {
            const gid = data.split('_')[3];
            const ugs = await UserGroup.findAll({ where: { GroupId: gid }, include: [User] });
            const users = ugs.map(ug => ug.User).filter(u => u !== null);
            bot.sendMessage(chatId, 'Выберите пользователя:', keyboards.usersMenu(users, gid));
        }

        if (data.startsWith('admin_select_user_')) {
            const [, , , uid, gid] = data.split('_');
            bot.sendMessage(chatId, 'Роль:', keyboards.roleMenu(uid, gid));
        }

        if (data.startsWith('set_role_')) {
            const [, , role, uid, gid] = data.split('_');
            const ug = await UserGroup.findOne({ where: { UserId: uid, GroupId: gid } });
            if (ug) { ug.role = role; await ug.save(); bot.sendMessage(chatId, 'Роль обновлена.'); }
        }

        if (data.startsWith('mark_done_')) {
            const tid = data.split('_')[2];
            const user = await getUser(query);
            const [ut, created] = await UserTask.findOrCreate({ where: { UserId: user.id, TaskId: tid }, defaults: { isCompleted: true } });
            if (!created) { ut.isCompleted = !ut.isCompleted; await ut.save(); }
            
            const task = await Task.findByPk(tid, { include: [Subject] });
            const status = ut.isCompleted ? ' (Выполнено)' : (dayjs(task.deadline).isBefore(dayjs()) ? ' (Просрочено)' : '');
            
            const details = `📋 *Задача:* ${esc(task.title)}
📚 *Предмет:* ${esc(task.Subject?.name || '---')}
⏰ *Дедлайн:* ${esc(dayjs(task.deadline).format('DD.MM.YYYY HH:mm'))}
📊 *Статус:* ${esc(status)}
📝 *Описание:* ${esc(task.description || 'Нет')}`;

            bot.editMessageText(details, {
                chat_id: chatId, message_id: query.message.message_id, parse_mode: 'MarkdownV2',
                reply_markup: keyboards.taskMenu(tid, ut.isCompleted).reply_markup
            });
        }

        if (data.startsWith('deadline_')) {
            const preset = data.split('_')[1];
            let deadline = dayjs();
            if (preset === '24h') deadline = deadline.add(24, 'hour');
            else if (preset === '3d') deadline = deadline.add(3, 'day');
            else if (preset === '7d') deadline = deadline.add(7, 'day');
            else if (preset === '30d') deadline = deadline.add(30, 'day');

            state.deadline = deadline.toDate();
            state.step = 'WAITING_FOR_TASK_SUBJECT';
            const user = await getUser(query);
            const subjects = await Subject.findAll({ where: { GroupId: state.currentGroupId, [Op.or]: [{ type: 'GROUP', isApproved: true }, { type: 'PERSONAL', createdBy: user.id }] } });
            bot.sendMessage(chatId, `Дедлайн установлен: ${deadline.format('DD.MM.YYYY HH:mm')}\nВыберите предмет:`, keyboards.subjectsMenu(subjects));
        }
    } catch (e) { bot.sendMessage(chatId, 'Ошибка.'); }
});

module.exports = bot;
