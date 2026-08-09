const mainMenu = (isCurator = false) => {
    const buttons = [
        [{ text: 'Задачи' }, { text: 'Добавить задачу' }],
        [{ text: 'Настройки' }, { text: 'Расписание' }]
    ];
    if (isCurator) {
        buttons.push([{ text: '📢 Объявление группе' }, { text: '🛠 Модерация' }]);
    }
    return {
        reply_markup: {
            keyboard: buttons,
            resize_keyboard: true
        }
    };
};

const taskListButtons = {
    reply_markup: {
        keyboard: [
            [{ text: 'Задачи' }, { text: 'Добавить задачу' }],
            [{ text: 'Показать выполненные' }, { text: 'Отметить выполненные' }],
            [{ text: 'Назад' }]
        ],
        resize_keyboard: true
    }
};

const groupMenu = (groups, page = 0) => {
    const pageSize = 5;
    const buttons = groups.slice(page * pageSize, (page + 1) * pageSize).map(g => ([{
        text: g.name,
        callback_data: `select_group_${g.id}`
    }]));

    const pagination = [];
    if (page > 0) pagination.push({ text: '⬅️', callback_data: `groups_page_${page - 1}` });
    if ((page + 1) * pageSize < groups.length) pagination.push({ text: '➡️', callback_data: `groups_page_${page + 1}` });
    
    if (pagination.length > 0) buttons.push(pagination);
    
    buttons.push([{ text: '➕ Добавить группу', callback_data: 'add_group' }]);
    buttons.push([{ text: '⏳ Ожидающие добавления', callback_data: 'pending_groups' }]);

    return {
        reply_markup: {
            inline_keyboard: buttons
        }
    };
};

const adminGroupApproval = (groupId) => ({
    reply_markup: {
        inline_keyboard: [
            [
                { text: '✅ Принять', callback_data: `approve_group_${groupId}` },
                { text: '❌ Отклонить', callback_data: `reject_group_${groupId}` }
            ]
        ]
    }
});

const taskMenu = (taskId, isCompleted = false) => ({
    reply_markup: {
        inline_keyboard: [
            [{ 
                text: isCompleted ? '✅ Выполнено (отменить)' : '🔘 Отметить как выполненное', 
                callback_data: `mark_done_${taskId}` 
            }],
            [{ text: 'Назад', callback_data: 'back_to_main' }]
        ]
    }
});

const deadlinePresets = {
    reply_markup: {
        inline_keyboard: [
            [
                { text: '24 часа', callback_data: 'deadline_24h' },
                { text: '3 дня', callback_data: 'deadline_3d' }
            ],
            [
                { text: '7 дней', callback_data: 'deadline_7d' },
                { text: '30 дней', callback_data: 'deadline_30d' }
            ],
            [{ text: '❌ Отмена', callback_data: 'back_to_main' }]
        ]
    }
};

const taskTypeMenu = {
    reply_markup: {
        inline_keyboard: [
            [{ text: 'Для себя', callback_data: 'task_type_personal' }],
            [{ text: 'Для всей группы (запрос куратору)', callback_data: 'task_type_group' }]
        ]
    }
};

const subjectsMenu = (subjects) => {
    const buttons = subjects.map(s => ([{
        text: s.name,
        callback_data: `select_subject_${s.id}`
    }]));
    buttons.push([{ text: '➕ Предмет для себя', callback_data: 'add_subject_personal' }]);
    buttons.push([{ text: '➕ Предмет для группы', callback_data: 'add_subject_group' }]);
    return {
        reply_markup: {
            inline_keyboard: buttons
        }
    };
};

const cancelBtn = {
    reply_markup: {
        keyboard: [[{ text: '❌ Отмена' }]],
        resize_keyboard: true
    }
};

const roleMenu = (userId, groupId) => ({
    reply_markup: {
        inline_keyboard: [
            [{ text: 'Участник', callback_data: `set_role_PARTICIPANT_${userId}_${groupId}` }],
            [{ text: 'Куратор', callback_data: `set_role_CURATOR_${userId}_${groupId}` }]
        ]
    }
});

const adminMenu = {
    reply_markup: {
        inline_keyboard: [
            [{ text: 'Управление ролями', callback_data: 'admin_roles' }],
            [{ text: 'Заявки на группы', callback_data: 'admin_pending_groups' }]
        ]
    }
};

const usersMenu = (users, groupId) => {
    const buttons = users.map(u => ([{
        text: `${u.firstName} ${u.lastName} (@${u.username})`,
        callback_data: `admin_select_user_${u.id}_${groupId}`
    }]));
    return {
        reply_markup: {
            inline_keyboard: buttons
        }
    };
};

const curatorModerationMenu = {
    reply_markup: {
        inline_keyboard: [
            [{ text: 'Задачи на модерации', callback_data: 'mod_tasks' }],
            [{ text: 'Предметы на модерации', callback_data: 'mod_subjects' }]
        ]
    }
};

const taskApprovalMenu = (taskId) => ({
    reply_markup: {
        inline_keyboard: [
            [
                { text: '✅ Одобрить', callback_data: `approve_task_${taskId}` },
                { text: '❌ Отклонить', callback_data: `reject_task_${taskId}` }
            ]
        ]
    }
});

const subjectApprovalMenu = (subjectId) => ({
    reply_markup: {
        inline_keyboard: [
            [
                { text: '✅ Одобрить', callback_data: `approve_subject_${subjectId}` },
                { text: '❌ Отклонить', callback_data: `reject_subject_${subjectId}` }
            ]
        ]
    }
});

module.exports = {
    mainMenu,
    groupMenu,
    adminGroupApproval,
    taskMenu,
    deadlinePresets,
    taskTypeMenu,
    subjectsMenu,
    roleMenu,
    adminMenu,
    usersMenu,
    cancelBtn,
    curatorModerationMenu,
    taskApprovalMenu,
    subjectApprovalMenu,
    taskListButtons
};
