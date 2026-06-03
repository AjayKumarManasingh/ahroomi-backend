const { NotificationSql: Notification } = require("../models/sql");
const { Op } = require("sequelize");

exports.getNotifications = async (req, res) => {
    try {
        const { role, id: userId } = req.user;

        const query = {
            [Op.or]: [
                { recipient_user_id: userId || null },
                { recipientRole: role || null },
                { recipientRole: 'SUPER_ADMIN' }
            ]
        };

        const notifications = await Notification.findAll({
            where: query,
            order: [['created_on', 'DESC']],
            limit: 20
        });

        const formattedNotifications = notifications.map(n => {
            const plain = n.get({ plain: true });
            plain._id = plain.id;
            return plain;
        });

        const unreadCount = await Notification.count({
            where: {
                [Op.and]: [
                    query,
                    { read: false }
                ]
            }
        });

        res.status(200).json({
            data: { notifications: formattedNotifications, unreadCount },
            outcome: true,
            message: "Notifications fetched successfully"
        });
    } catch (error) {
        console.error("Error fetching notifications:", error);
        res.status(500).json({
            data: null,
            outcome: false,
            message: "Error fetching notifications: " + error.message
        });
    }
};

exports.markAsRead = async (req, res) => {
    try {
        const { id } = req.params;
        await Notification.update(
            { read: true },
            { where: { id } }
        );

        res.status(200).json({
            outcome: true,
            message: "Notification marked as read"
        });
    } catch (error) {
        res.status(500).json({ outcome: false, message: error.message });
    }
};

exports.markAllAsRead = async (req, res) => {
    try {
        const { role, id: userId } = req.user;
        const query = {
            [Op.or]: [
                { recipient_user_id: userId || null },
                { recipientRole: role || null }
            ],
            read: false
        };
        await Notification.update(
            { read: true },
            { where: query }
        );
        res.status(200).json({ outcome: true, message: "All notifications marked as read" });
    } catch (error) {
        res.status(500).json({ outcome: false, message: error.message });
    }
}
