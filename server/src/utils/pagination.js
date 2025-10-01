const { Op } = require('sequelize');

/**
 * Get pagination parameters from request query
 * @param {Object} query - Request query parameters
 * @returns {Object} Pagination parameters
 */
const getPagination = (query) => {
  const page = Math.abs(parseInt(query.page, 10)) || 1;
  const limit = Math.abs(parseInt(query.limit, 10)) || 10;
  const offset = (page - 1) * limit;

  return { page, limit, offset };
};

/**
 * Get pagination data for response
 * @param {Object} data - Paginated data from Sequelize
 * @param {number} page - Current page
 * @param {number} limit - Items per page
 * @returns {Object} Formatted pagination data
 */
const getPagingData = (data, page, limit) => {
  const { count: totalItems, rows: items } = data;
  const currentPage = page;
  const totalPages = Math.ceil(totalItems / limit);

  return {
    totalItems,
    items,
    totalPages,
    currentPage,
  };
};

/**
 * Get filter conditions from query parameters
 * @param {Object} query - Request query parameters
 * @param {Array} filterableFields - Fields that can be filtered
 * @returns {Object} Sequelize where conditions
 */
const getFilterConditions = (query, filterableFields = []) => {
  const where = {};
  
  // Basic filtering for exact matches
  filterableFields.forEach(field => {
    if (query[field]) {
      where[field] = query[field];
    }
  });
  
  // Advanced filtering (gt, gte, lt, lte, like, ilike, ne, in)
  Object.keys(query).forEach(key => {
    if (key.includes('_')) {
      const [field, operator] = key.split('_');
      const value = query[key];
      
      if (!where[field]) {
        where[field] = {};
      }
      
      switch (operator.toLowerCase()) {
        case 'gt':
          where[field][Op.gt] = value;
          break;
        case 'gte':
          where[field][Op.gte] = value;
          break;
        case 'lt':
          where[field][Op.lt] = value;
          break;
        case 'lte':
          where[field][Op.lte] = value;
          break;
        case 'like':
          where[field][Op.like] = `%${value}%`;
          break;
        case 'ilike':
          where[field][Op.iLike] = `%${value}%`;
          break;
        case 'ne':
          where[field][Op.ne] = value;
          break;
        case 'in':
          where[field][Op.in] = Array.isArray(value) ? value : value.split(',');
          break;
        default:
          where[field] = value;
      }
    }
  });
  
  return where;
};

/**
 * Get sorting parameters from query string
 * @param {string} sort - Sort query string (e.g., 'name:asc,createdAt:desc')
 * @returns {Array} Array of arrays for Sequelize order
 */
const getSortOrder = (sort) => {
  if (!sort) return [['createdAt', 'DESC']];
  
  return sort.split(',').map(item => {
    const [field, direction = 'ASC'] = item.split(':');
    return [field, direction.toUpperCase()];
  });
};

module.exports = {
  getPagination,
  getPagingData,
  getFilterConditions,
  getSortOrder,
  Op
};
