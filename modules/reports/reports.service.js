const reportsRepository = require('./reports.repository');

const getLowStockReport = async ({ organizationId, threshold: rawThreshold }) => {
  // Let the user specify a threshold, or default to 50 items
  const threshold = parseInt(rawThreshold) || 50;

  const rows = await reportsRepository.findLowStockItems({ organizationId, threshold });

  return {
    meta: {
      threshold,
      total_items_low: rows.length,
    },
    data: rows,
  };
};

module.exports = {
  getLowStockReport,
};
