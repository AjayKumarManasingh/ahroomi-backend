const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { sequelize } = require('../config/sequelize');
const CmsSql = require('../models/sql/CMS');

async function seedCmsData() {
    try {
        console.log('🔌 Connecting to database...');
        await sequelize.authenticate();
        console.log('✅ Connected successfully.');

        console.log('🧹 Clearing existing CMS entries...');
        await CmsSql.destroy({ where: {} });
        console.log('✅ CMS table cleared.');

        const cmsPages = [
            // 1. About Us Page
            {
                title: "About Us",
                slug: "about-us",
                type: "STATIC_PAGE",
                content: {
                    heroTitle: "About Ahroomi",
                    heroSubtitle: "Natural. Organic. Authentic.",
                    mainImage: "/cms-upload/about-hero.jpg",
                    ourStory: "Ahroomi was born out of a desire to bring the highest quality natural and organic beauty products directly to you. We believe in authenticity, purity, and self-care. Every formula we create is designed to nourish your skin and enrich your life.",
                    mission: "Our mission is to empower individuals to embrace their natural beauty through clean, toxic-free organic skincare products that are scientifically proven and ethically sourced.",
                    vision: "Our vision is to be the global benchmark for clean beauty, championing environmental sustainability and positive skin wellness.",
                    sections: [
                        {
                            title: "Natural Sourcing",
                            description: "We carefully source every single ingredient from organic farms that respect the earth and your skin, ensuring 100% purity.",
                            image: "/cms-upload/about-sourcing.jpg"
                        },
                        {
                            title: "Crafted with Care",
                            description: "All our formulations are developed in state-of-the-art facilities under strict quality controls to preserve active natural nutrients.",
                            image: "/cms-upload/about-crafted.jpg"
                        }
                    ]
                },
                seo: {
                    metaTitle: "About Us | Ahroomi",
                    metaDescription: "Learn more about Ahroomi and our mission to provide natural organic beauty products.",
                    metaKeywords: "about, ahroomi, organic beauty, clean skincare",
                },
                isActive: true
            },
            // 2. Contact details & Address page
            {
                title: "Contact Details",
                slug: "address",
                type: "COMPONENT_SECTION",
                content: {
                    heroTitle: "Contact Us",
                    heroImage: "/cms-upload/contact-hero.jpg",
                    email: "hello@ahroomi.com",
                    secondaryEmail: "support@ahroomi.com",
                    phone: "+91 99999 99991",
                    secondaryPhone: "+91 99999 99992",
                    address: "Ahroomi Organic HQ, Plot 108, Innovation Zone, Bhubaneswar, Odisha, Pin: 751024",
                    mapIframe: '<iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3742.128795777478!2d85.81591557523315!3d20.294917081180295!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3a1909c3a3cfc5c7%3A0xe543e5c94fb11537!2sAashdit%20Technologies%20Private%20Limited!5e0!3m2!1sen!2sin!4v1717200000000!5m2!1sen!2sin" width="100%" height="450" style="border:0;" allowfullscreen="" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>',
                    openingHours: "Mon-Sat: 09:00 AM - 06:00 PM, Sun: Closed"
                },
                seo: {
                    metaTitle: "Contact Us | Ahroomi",
                    metaDescription: "Get in touch with Ahroomi for any customer queries, support, or franchise information.",
                    metaKeywords: "contact, address, ahroomi support, phone number"
                },
                isActive: true
            },
            // 3. Footer CMS section
            {
                title: "Footer Config",
                slug: "footer",
                type: "COMPONENT_SECTION",
                content: {
                    copyright: "© 2026 Ahroomi Private Limited. All Rights Reserved.",
                    tagline: "Natural beauty crafted to perfection. Pamper your skin with the pure organic touch of Ahroomi.",
                    facebookUrl: "https://facebook.com/ahroomi",
                    instagramUrl: "https://instagram.com/ahroomi",
                    twitterUrl: "https://twitter.com/ahroomi",
                    youtubeUrl: "https://youtube.com/ahroomi",
                    links: [
                        { label: "Privacy Policy", url: "/privacy-policy" },
                        { label: "Terms & Conditions", url: "/terms-conditions" },
                        { label: "Shipping Policy", url: "/shipping-policy" },
                        { label: "Refund Policy", url: "/refund-policy" }
                    ]
                },
                seo: {},
                isActive: true
            },
            // 4. Logo CMS Section
            {
                title: "Logo Config",
                slug: "logo",
                type: "COMPONENT_SECTION",
                content: {
                    headerLogoUrl: "/cms-upload/header-logo.png",
                    footerLogoUrl: "/cms-upload/footer-logo.png",
                    faviconUrl: "/favicon.ico",
                    altText: "Ahroomi Logo"
                },
                seo: {},
                isActive: true
            },
            // 5. Banner Section
            {
                title: "Banner Homepage Config",
                slug: "banner-section",
                type: "COMPONENT_SECTION",
                content: {
                    headline: "Pamper Your Skin with Pure Organic Touch",
                    ctaLink: "/admin/product/list",
                    ctaText: "Shop Clean Beauty"
                },
                seo: {},
                isActive: true
            },
            // 6. Offer Banner
            {
                title: "Offer Banner Config",
                slug: "offer-banner",
                type: "COMPONENT_SECTION",
                content: {
                    title: "Seasonal Organic Special",
                    subtitle: "Get up to 30% OFF on all Face Oils",
                    couponCode: "ORGANIC30",
                    ctaLink: "/admin/promotions/coupons/list"
                },
                seo: {},
                isActive: true
            },
            // 7. General settings
            {
                title: "General Settings",
                slug: "settings",
                type: "COMPONENT_SECTION",
                content: {
                    siteName: "Ahroomi",
                    siteTitle: "Ahroomi | 100% Organic Clean Skincare",
                    contactEmail: "hello@ahroomi.com",
                    supportPhone: "+91 99999 99991",
                    enableMaintenance: false
                },
                seo: {},
                isActive: true
            }
        ];

        console.log('🌱 Seeding CMS page records...');
        for (const page of cmsPages) {
            await CmsSql.create(page);
            console.log(`✅ Seeded CMS page: "${page.title}" (slug: "${page.slug}")`);
        }

        console.log('🎉 CMS database seeding successfully completed!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error seeding CMS database:', error);
        process.exit(1);
    }
}

seedCmsData();
