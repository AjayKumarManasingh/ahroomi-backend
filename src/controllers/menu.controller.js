const { MenuSql: Menu } = require("../models/sql");
const { Op } = require("sequelize");
const redis = require("../utils/redis.util");

const MENU_CACHE_PREFIX = "menus:role:";
const ALL_MENUS_CACHE = "menus:all";

const invalidateMenuCache = async () => {
  try {
    const keys = await redis.client.keys("menus:*");
    if (keys.length > 0) {
      await redis.client.del(keys);
    }
  } catch (err) {
    console.error("Menu Cache Invalidation Error:", err);
  }
};

// Helper function to build hierarchical menu tree
function buildMenuTree(menus, parentId = null) {
  return menus
    .filter(menu => {
      const menuParentId = menu.parentId ? menu.parentId.toString() : null;
      const compareParentId = parentId ? parentId.toString() : null;
      return menuParentId === compareParentId;
    })
    .map(menu => {
      const children = buildMenuTree(menus, menu.id);
      const plainMenu = typeof menu.get === 'function' ? menu.get({ plain: true }) : menu;
      return {
        ...plainMenu,
        _id: plainMenu.id,
        children: children.length > 0 ? children : undefined
      };
    })
    .sort((a, b) => a.order - b.order);
}

// Get all menus for a specific role
exports.getMenusByRole = async (req, res) => {
  try {
    const { role } = req.params;
    
    // Validate role
    if (!["ADMIN", "CMS", "USER", "SUPER_ADMIN"].includes(role)) {
      return res.status(400).json({ 
        data: null,
        outcome: false,
        message: "Invalid role. Role must be ADMIN, CMS, USER, or SUPER_ADMIN" 
      });
    }

    const cacheKey = `${MENU_CACHE_PREFIX}${role}`;
    const cached = await redis.get(cacheKey);
    if (cached) return res.status(200).json({ data: cached, outcome: true, message: "Menus fetched from cache" });
    
    // Find all active menus for the specified role
    const menus = await Menu.findAll({ 
      where: {
        isActive: true,
        roles: {
          [Op.overlap]: [role]
        }
      },
      order: [['parentId', 'ASC'], ['order', 'ASC']]
    });
    
    // Build hierarchical menu structure
    const menuTree = buildMenuTree(menus);

    await redis.set(cacheKey, menuTree, 3600);
    
    return res.status(200).json({
      data: menuTree,
      outcome: true,
      message: "Menus fetched successfully"
    });
  } catch (error) {
    console.error("Error fetching menus:", error);
    return res.status(500).json({ 
      data: null,
      outcome: false,
      message: "Server error while fetching menus" 
    });
  }
};

// Get all menus (for admin management)
exports.getAllMenus = async (req, res) => {
  try {
    const cached = await redis.get(ALL_MENUS_CACHE);
    if (cached) return res.status(200).json({ data: cached, outcome: true, message: "All menus fetched from cache" });

    const menus = await Menu.findAll({ order: [['parentId', 'ASC'], ['order', 'ASC']] });
    
    const formattedMenus = menus.map(m => {
      const plain = m.get({ plain: true });
      plain._id = plain.id;
      return plain;
    });

    await redis.set(ALL_MENUS_CACHE, formattedMenus, 3600);
    
    return res.status(200).json({
      data: formattedMenus,
      outcome: true,
      message: "All menus fetched successfully"
    });
  } catch (error) {
    console.error("Error fetching all menus:", error);
    return res.status(500).json({ 
      data: null,
      outcome: false,
      message: "Server error while fetching menus" 
    });
  }
};

// Create a new menu item
exports.createMenu = async (req, res) => {
  try {
    const { name, link, icon, parentId, order, isActive, roles } = req.body;

    // Validate required fields
    if (!name || !link || !roles) {
      return res.status(400).json({ 
        data: null,
        outcome: false,
        message: "Name, link, and roles are required" 
      });
    }

    // Validate roles array
    if (!Array.isArray(roles) || roles.length === 0) {
      return res.status(400).json({ 
        data: null,
        outcome: false,
        message: "Invalid roles provided. At least one role is required" 
      });
    }

    // Validate order is not negative
    if (order !== undefined && (typeof order !== 'number' || order < 0)) {
      return res.status(400).json({ 
        data: null,
        outcome: false,
        message: "Order must be a positive number or zero" 
      });
    }

    // Validate parentId if provided
    let validatedParentId = null;
    if (parentId) {
      if (!isNaN(Number(parentId))) {
        validatedParentId = parentId;
      } else {
        return res.status(400).json({ 
          data: null,
          outcome: false,
          message: "Invalid parentId. Must be a valid numeric ID" 
        });
      }
    }

    // Check if a menu with the same name and parent already exists
    const existingMenu = await Menu.findOne({
      where: {
        name: name,
        parentId: validatedParentId
      }
    });

    if (existingMenu) {
      const plain = existingMenu.get({ plain: true });
      plain._id = plain.id;
      return res.status(200).json({
        data: plain,
        outcome: true,
        message: "Menu already exists with the same name and parent. Returning existing menu."
      });
    }

    const newMenu = await Menu.create({
      name,
      link,
      icon: icon || null,
      parentId: validatedParentId,
      order: order !== undefined ? order : 0,
      isActive: isActive !== undefined ? isActive : true,
      roles
    });

    await invalidateMenuCache();

    const plain = newMenu.get({ plain: true });
    plain._id = plain.id;

    return res.status(201).json({
      data: plain,
      outcome: true,
      message: "Menu created successfully"
    });
  } catch (error) {
    console.error("Error creating menu:", error);
    return res.status(500).json({ 
      data: null,
      outcome: false,
      message: "Server error while creating menu" 
    });
  }
};

// Update menu function
exports.updateMenu = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    // Validate roles if provided
    if (updates.roles && (!Array.isArray(updates.roles) || updates.roles.length === 0)) {
      return res.status(400).json({ 
        data: null,
        outcome: false,
        message: "Invalid roles provided. At least one role is required" 
      });
    }

    // Validate order is not negative if provided
    if (updates.order !== undefined && (typeof updates.order !== 'number' || updates.order < 0)) {
      return res.status(400).json({ 
        data: null,
        outcome: false,
        message: "Order must be a positive number or zero" 
      });
    }

    // Validate parentId if provided in updates
    if (updates.parentId) {
      if (isNaN(Number(updates.parentId))) {
        return res.status(400).json({ 
          data: null,
          outcome: false,
          message: "Invalid parentId. Must be a valid numeric ID" 
        });
      }
    } else if (updates.parentId === "") {
      updates.parentId = null;
    }

    const menu = await Menu.findByPk(id);

    if (!menu) {
      return res.status(404).json({ 
        data: null,
        outcome: false,
        message: "Menu not found" 
      });
    }

    await menu.update(updates);
    await invalidateMenuCache();

    const plain = menu.get({ plain: true });
    plain._id = plain.id;

    return res.status(200).json({
      data: plain,
      outcome: true,
      message: "Menu updated successfully"
    });
  } catch (error) {
    console.error("Error updating menu:", error);
    return res.status(500).json({ 
      data: null,
      outcome: false,
      message: "Server error while updating menu" 
    });
  }
};

exports.deleteMenu = async (req, res) => {
  try {
    const { id } = req.params;

    const deleted = await Menu.destroy({ where: { id } });

    if (!deleted) {
      return res.status(404).json({ 
        data: null,
        outcome: false,
        message: "Menu not found" 
      });
    }

    await invalidateMenuCache();

    return res.status(200).json({
      data: null,
      outcome: true,
      message: "Menu deleted successfully"
    });
  } catch (error) {
    console.error("Error deleting menu:", error);
    return res.status(500).json({ 
      data: null,
      outcome: false,
      message: "Server error while deleting menu" 
    });
  }
};

exports.toggleMenuStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const menu = await Menu.findByPk(id);
    if (!menu) {
      return res.status(404).json({ 
        data: null,
        outcome: false,
        message: "Menu not found" 
      });
    }

    await menu.update({ isActive: !menu.isActive });
    await invalidateMenuCache();

    const plain = menu.get({ plain: true });
    plain._id = plain.id;

    return res.status(200).json({
      data: plain,
      outcome: true,
      message: `Menu ${plain.isActive ? 'activated' : 'deactivated'} successfully`
    });
  } catch (error) {
    console.error("Error toggling menu status:", error);
    return res.status(500).json({ 
      data: null,
      outcome: false,
      message: "Server error while toggling menu status" 
    });
  }
};