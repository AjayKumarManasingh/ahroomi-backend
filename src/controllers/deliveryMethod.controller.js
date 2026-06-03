const DeliveryMethodSql = require('../models/sql/DeliveryMethod');

exports.create = async (req, res) => {
    try {
        const method = await DeliveryMethodSql.create(req.body);
        res.status(201).json({ success: true, data: method, message: 'Delivery Method Created' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.findAll = async (req, res) => {
    try {
        const methods = await DeliveryMethodSql.findAll({ order: [['id', 'ASC']] });
        res.json({ success: true, data: methods });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.findOne = async (req, res) => {
    try {
        const method = await DeliveryMethodSql.findByPk(req.params.id);
        if (!method) return res.status(404).json({ success: false, message: 'Not Found' });
        res.json({ success: true, data: method });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const [updated] = await DeliveryMethodSql.update(req.body, { where: { id: req.params.id } });
        if (!updated) return res.status(404).json({ success: false, message: 'Not Found' });
        const method = await DeliveryMethodSql.findByPk(req.params.id);
        res.json({ success: true, data: method, message: 'Updated Successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const deleted = await DeliveryMethodSql.destroy({ where: { id: req.params.id } });
        if (!deleted) return res.status(404).json({ success: false, message: 'Not Found' });
        res.json({ success: true, message: 'Deleted Successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
