const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { sequelize } = require('../config/sequelize');
const MenuSql = require('../models/sql/Menu');

async function seedMenus() {
    try {
        console.log('🔌 Connecting to database...');
        await sequelize.authenticate();
        console.log('✅ Connected successfully.');

        console.log('🧹 Clearing existing menu records...');
        await MenuSql.destroy({ where: {} });
        console.log('✅ Menu table cleared.');

        const menus = [
            // --- SUPER_ADMIN & ADMIN SHARED MENUS ---
            { name: 'Dashboard', link: '/admin/dashboard', icon: 'MdDashboard', order: 1, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Products', link: '/admin/product/list', icon: 'FaBoxes', order: 2, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Categories', link: '/admin/category/list', icon: 'MdCategory', order: 3, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Inventory', link: '/admin/inventory/stock-list', icon: 'MdInventory', order: 4, roles: ['SUPER_ADMIN', 'ADMIN'] },
            
            // Orders (Parent)
            { name: 'Orders', link: '#', icon: 'MdShoppingCart', order: 5, roles: ['SUPER_ADMIN', 'ADMIN'], children: [
                { name: 'Order List', link: '/admin/orders', icon: 'MdShoppingCart', order: 1, roles: ['SUPER_ADMIN', 'ADMIN'] },
                { name: 'Returns', link: '/admin/orders/returns', icon: 'MdRefresh', order: 2, roles: ['SUPER_ADMIN', 'ADMIN'] }
            ]},
            
            { name: 'Payments', link: '/admin/payments', icon: 'MdPayment', order: 6, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Promotions & Coupons', link: '/admin/promotions/coupons/list', icon: 'FaPercent', order: 7, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'HSN Codes', link: '/admin/hsn/list', icon: 'FaTags', order: 8, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Pincodes', link: '/admin/pincode', icon: 'MdLocationOn', order: 9, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Shipping', link: '/admin/shipping/delivery-methods-list', icon: 'MdLocalShipping', order: 10, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Reviews', link: '/admin/reviews', icon: 'MdReviews', order: 11, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Customers', link: '/admin/customers/list', icon: 'MdPeopleAlt', order: 12, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'Reports', link: '/admin/reports/sales', icon: 'MdAssessment', order: 13, roles: ['SUPER_ADMIN', 'ADMIN'] },
            { name: 'CMS Content', link: '/admin/cms/list', icon: 'MdCollections', order: 14, roles: ['SUPER_ADMIN', 'ADMIN'] },

            // --- SUPER_ADMIN SPECIFIC MENUS ---
            { name: 'User Management', link: '/admin/users/list', icon: 'MdPeopleAlt', order: 15, roles: ['SUPER_ADMIN'] },
            { name: 'Menu Management', link: '/admin/menu-management/list', icon: 'MdMenu', order: 16, roles: ['SUPER_ADMIN'] },
            { name: 'Coupon Approvals', link: '/admin/super-admin/coupon-approvals', icon: 'MdOutlinePriceChange', order: 17, roles: ['SUPER_ADMIN'] },

            // --- CMS SPECIFIC MENUS ---
            { name: 'Dashboard', link: '/cms/dashboard', icon: 'MdDashboard', order: 1, roles: ['CMS'] },
            { name: 'Product SEO', link: '/cms/product-seo', icon: 'FaTags', order: 2, roles: ['CMS'] },
            { name: 'Category SEO', link: '/cms/category-seo', icon: 'MdCategory', order: 3, roles: ['CMS'] },
            { name: 'Blogs', link: '/cms/blogs', icon: 'MdCollections', order: 4, roles: ['CMS'] },
            { name: 'Posts', link: '/cms/posts', icon: 'MdReport', order: 5, roles: ['CMS'] },
            { name: 'Customer Reviews', link: '/cms/customer-reviews', icon: 'MdReviews', order: 6, roles: ['CMS'] },
            { name: 'Banner Section', link: '/cms/banner-section', icon: 'MdImage', order: 7, roles: ['CMS'] },
            { name: 'Inner Banner', link: '/cms/inner-banner', icon: 'MdImage', order: 8, roles: ['CMS'] },
            { name: 'Offer Banner', link: '/cms/offer-banner', icon: 'MdImage', order: 9, roles: ['CMS'] },
            { name: 'About Us', link: '/cms/about-us', icon: 'MdInfo', order: 10, roles: ['CMS'] },
            { name: 'Footer', link: '/cms/footer', icon: 'MdBusiness', order: 11, roles: ['CMS'] },
            { name: 'Logo', link: '/cms/logo', icon: 'FaPalette', order: 12, roles: ['CMS'] },
            { name: 'M-Science', link: '/cms/m-science', icon: 'MdSettings', order: 13, roles: ['CMS'] },
            { name: 'Hub', link: '/cms/hub', icon: 'MdSettings', order: 14, roles: ['CMS'] },
            { name: 'Address / Contact', link: '/cms/address', icon: 'MdLocationOn', order: 15, roles: ['CMS'] },
            { name: 'Settings', link: '/cms/settings', icon: 'MdSettings', order: 16, roles: ['CMS'] }
        ];

        console.log('🌱 Inserting menu items...');
        for (const item of menus) {
            if (item.children) {
                // Create Parent
                const parent = await MenuSql.create({
                    name: item.name,
                    link: item.link,
                    icon: item.icon,
                    order: item.order,
                    roles: item.roles,
                    isActive: true,
                    parentId: null
                });
                console.log(`📂 Created parent menu: "${item.name}" (ID: ${parent.id})`);

                // Create Children
                for (const child of item.children) {
                    await MenuSql.create({
                        name: child.name,
                        link: child.link,
                        icon: child.icon,
                        order: child.order,
                        roles: child.roles,
                        isActive: true,
                        parentId: parent.id
                    });
                    console.log(`   📄 Created child menu: "${child.name}" under parent ID: ${parent.id}`);
                }
            } else {
                // Create regular menu item
                const created = await MenuSql.create({
                    name: item.name,
                    link: item.link,
                    icon: item.icon,
                    order: item.order,
                    roles: item.roles,
                    isActive: true,
                    parentId: null
                });
                console.log(`📄 Created menu item: "${item.name}"`);
            }
        }

        console.log('🎉 Menu database seeding successfully completed!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error seeding menu database:', error);
        process.exit(1);
    }
}

seedMenus();
