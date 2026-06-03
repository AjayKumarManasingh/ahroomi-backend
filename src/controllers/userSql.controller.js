const UserSql = require('../models/sql/User');
const UserAddressSql = require('../models/sql/UserAddress');
const bcrypt = require('bcrypt');

// Get Profile
exports.getProfile = async (req, res) => {
    try {
        const user = await UserSql.findOne({
            where: { id: req.user.id },
            attributes: { exclude: ['password'] }
        });

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        return res.status(200).json({ success: true, user });
    } catch (error) {
        console.error('Get Profile Error:', error);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
};

// Update Profile
exports.updateProfile = async (req, res) => {
    try {
        const { name, email, mobile, gender, profile_image } = req.body;

        const user = await UserSql.findByPk(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Check if email/mobile update conflicts with others (omitted for brevity, assume UI checks or DB unique constraint handles it)

        user.name = name || user.name;
        user.email = email || user.email;
        user.mobile = mobile || user.mobile;
        user.gender = gender || user.gender;
        if (profile_image) user.profile_image = profile_image;

        await user.save();

        return res.status(200).json({ success: true, message: 'Profile updated successfully', user });
    } catch (error) {
        console.error('Update Profile Error:', error);
        return res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};

// Update Password
exports.updatePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        const user = await UserSql.findByPk(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: 'Incorrect current password' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        user.password = hashedPassword;
        await user.save();

        return res.status(200).json({ success: true, message: 'Password updated successfully' });
    } catch (error) {
        console.error('Update Password Error:', error);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
};

// --- Address Management ---

// Get Addresses
exports.getAddresses = async (req, res) => {
    try {
        const addresses = await UserAddressSql.findAll({
            where: { user_id: req.user.id, is_active: true },
            order: [['is_default', 'DESC'], ['created_on', 'DESC']]
        });
        return res.status(200).json({ success: true, addresses });
    } catch (error) {
        console.error('Get Addresses Error:', error);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
};

// Add Address
exports.addAddress = async (req, res) => {
  try {
     const { full_name, phone, alt_phone, address, landmark, locality, city, state, pincode, type, is_default } = req.body;

     if (is_default) {
          // Unset other defaults
          await UserAddressSql.update({ is_default: false }, { where: { user_id: req.user.id } });
      }

     const newAddress = await UserAddressSql.create({
          user_id: req.user.id,
          full_name,
          phone,
          alt_phone: alt_phone || '',
          address,
          landmark,
          locality: locality || '',
          city,
          state,
          pincode,
          type,
          is_default: is_default || false
      });

     return res.status(201).json({ success: true, message: 'Address added successfully', address: newAddress });
   } catch (error) {
     console.error('Add Address Error:', error);
     return res.status(500).json({ success: false, message: 'Server Error', error: error.message });
   }
};

// Update Address
exports.updateAddress = async (req, res) => {
  try {
  const { full_name, phone, alt_phone, address: addressData, landmark, locality, city, state, pincode, type, is_default } = req.body;

  const addressRecord = await UserAddressSql.findByPk(req.params.id);
  if (!addressRecord) {
     return res.status(404).json({ success: false, message: 'Address not found' });
      }

    // If setting as default, unset other defaults first
  if (is_default === true) {
          // Unset other defaults
          await UserAddressSql.update({ is_default: false }, { where: { user_id: req.user.id} });
      }

      addressRecord.full_name = full_name !== undefined ? full_name: addressRecord.full_name;
      addressRecord.phone= phone !== undefined ? phone : addressRecord.phone;
      addressRecord.alt_phone= alt_phone !== undefined ? alt_phone : addressRecord.alt_phone;
      addressRecord.address = addressData !== undefined ? addressData: addressRecord.address;
      addressRecord.landmark = landmark !== undefined ? landmark : addressRecord.landmark;
      addressRecord.locality = locality !== undefined ? locality: addressRecord.locality;
      addressRecord.city = city !== undefined ? city: addressRecord.city;
      addressRecord.state = state !== undefined ? state : addressRecord.state;
      addressRecord.pincode = pincode !== undefined ? pincode: addressRecord.pincode;
      addressRecord.type= type !== undefined ? type: addressRecord.type;
      
      // Fix: Explicitly handle boolean is_default field
      addressRecord.is_default = is_default !== undefined ? is_default : addressRecord.is_default;

      await addressRecord.save();

 return res.status(200).json({ success: true, message: 'Address updated successfully', address: addressRecord });
   } catch (error) {
  console.error('Update Address Error:', error);
 return res.status(500).json({ success: false, message: 'Server Error', error: error.message });
   }
};

// Delete Address
exports.deleteAddress = async (req, res) => {
    try {
        const { id } = req.params;
        const addressRecord = await UserAddressSql.findOne({ where: { id, user_id: req.user.id } });

        if (!addressRecord) {
            return res.status(404).json({ success: false, message: 'Address not found' });
        }

        // Soft delete
        addressRecord.is_active = false;
        await addressRecord.save();

        return res.status(200).json({ success: true, message: 'Address deleted successfully' });
    } catch (error) {
        console.error('Delete Address Error:', error);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
};
