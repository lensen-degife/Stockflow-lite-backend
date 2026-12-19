const organizationsService = require('./organizations.service');
const AppError = require('../../errors/AppError');

const handleError = (res, next, error) => {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      success: false,
      error: { code: error.code, message: error.message },
    });
  }

  return next(error);
};

// POST /organizations
const createOrganization = async (req, res, next) => {
  try {
    const { name, slug } = req.body;
    const userId = req.user.userId; // Comes from the authenticate middleware

    const newOrg = await organizationsService.createOrganization({ name, slug, userId });
    return res.status(201).json({ success: true, data: newOrg });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// POST /organizations/:organizationId/members
const addMember = async (req, res, next) => {
  try {
    const { email, role } = req.body;
    const { organizationId } = req.params;

    await organizationsService.addMember({ organizationId, email, role });
    return res.status(201).json({ success: true, message: 'Member added successfully' });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// GET /organizations/:organizationId
const getOrganization = async (req, res, next) => {
  try {
    const { organizationId } = req.params;

    const organization = await organizationsService.getOrganization(organizationId);
    return res.status(200).json({ success: true, data: organization });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// GET /organizations/:organizationId/members
const getMembers = async (req, res, next) => {
  try {
    const { organizationId } = req.params;

    const members = await organizationsService.getMembers(organizationId);
    return res.status(200).json({ success: true, data: members });
  } catch (error) {
    return handleError(res, next, error);
  }
};

module.exports = { createOrganization, addMember, getOrganization, getMembers };
