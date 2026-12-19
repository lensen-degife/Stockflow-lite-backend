const organizationsRepository = require('./organizations.repository');
const AppError = require('../../errors/AppError');

const createOrganization = async ({ name, slug, userId }) => {
  if (!name || !slug) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Name and slug are required');
  }

  try {
    return await organizationsRepository.runInTransaction(async (client) => {
      // 1. Create the organization
      const newOrg = await organizationsRepository.createOrganization({ name, slug }, client);

      // 2. Make the creator the org_admin
      await organizationsRepository.addOrganizationMember(
        { organizationId: newOrg.id, userId, role: 'org_admin' },
        client
      );

      return newOrg;
    });
  } catch (error) {
    if (error.code === '23505') { // Unique constraint violation (slug exists)
      throw new AppError(409, 'CONFLICT', 'Organization slug is already taken.');
    }
    throw error;
  }
};

const addMember = async ({ organizationId, email, role }) => {
  if (!email || !role) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Email and role are required');
  }

  // Look up the user ID by email
  const user = await organizationsRepository.findUserIdByEmail(email);
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User with this email not found');
  }
  const newMemberId = user.id;

  try {
    // Add the user to the organization
    await organizationsRepository.addOrganizationMember({
      organizationId,
      userId: newMemberId,
      role,
    });
  } catch (error) {
    if (error.code === '23505') {
      throw new AppError(409, 'CONFLICT', 'User is already a member of this organization.');
    }
    throw error;
  }
};

const getOrganization = async (organizationId) => {
  const organization = await organizationsRepository.findOrganizationById(organizationId);

  if (!organization) {
    throw new AppError(404, 'NOT_FOUND', 'Organization not found');
  }

  return organization;
};

const getMembers = async (organizationId) => {
  // Join the users table to get the names and emails of the members
  return organizationsRepository.findMembersByOrganizationId(organizationId);
};

module.exports = {
  createOrganization,
  addMember,
  getOrganization,
  getMembers,
};
