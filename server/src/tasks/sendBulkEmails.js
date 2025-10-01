const User = require('../models/User');
const logger = require('../utils/logger');
const { sendEmail } = require('../utils/email');

/**
 * Task handler for sending bulk emails to employees
 * @param {Object} data - Task data
 * @param {string} data.subject - Email subject
 * @param {string} data.message - Email message (can include HTML)
 * @param {Array} [data.recipients] - Array of recipient email addresses (if not provided, sends to all active employees)
 * @param {Object} [options] - Task options
 * @param {Function} options.log - Log function
 * @param {Function} options.updateProgress - Progress update function
 * @returns {Promise<Object>} Task result
 */
module.exports = async function sendBulkEmails(data, { log, updateProgress }) {
  const { subject, message, recipients } = data;
  
  if (!subject || !message) {
    throw new Error('Subject and message are required');
  }
  
  try {
    // Step 1: Get recipients
    let employeeEmails = [];
    
    if (recipients && recipients.length > 0) {
      // Use provided recipients
      employeeEmails = recipients;
      log('info', `Sending to ${employeeEmails.length} specified recipients`);
    } else {
      // Or fetch all active employees
      log('info', 'Fetching active employees...');
      const employees = await User.find(
        { isActive: true, email: { $exists: true } },
        'email name'
      );
      
      if (!employees || employees.length === 0) {
        throw new Error('No active employees found');
      }
      
      employeeEmails = employees.map(emp => ({
        email: emp.email,
        name: emp.name
      }));
      
      log('info', `Found ${employeeEmails.length} active employees`);
    }
    
    // Step 2: Send emails in batches
    const BATCH_SIZE = 10; // Number of emails to send in parallel
    let successCount = 0;
    let failCount = 0;
    const failedEmails = [];
    
    log('info', `Starting to send ${employeeEmails.length} emails...`);
    
    // Process emails in batches
    for (let i = 0; i < employeeEmails.length; i += BATCH_SIZE) {
      const batch = employeeEmails.slice(i, i + BATCH_SIZE);
      
      // Process current batch in parallel
      const results = await Promise.allSettled(
        batch.map(async (recipient) => {
          try {
            await sendEmail({
              email: recipient.email,
              subject,
              template: 'custom',
              templateData: {
                name: recipient.name || 'there',
                message,
                subject
              }
            });
            return { success: true, email: recipient.email };
          } catch (error) {
            return { 
              success: false, 
              email: recipient.email,
              error: error.message 
            };
          }
        })
      );
      
      // Update counts
      results.forEach(result => {
        if (result.status === 'fulfilled' && result.value.success) {
          successCount++;
        } else {
          failCount++;
          const email = result.status === 'fulfilled' 
            ? result.value.email 
            : 'unknown';
          const error = result.status === 'fulfilled'
            ? result.value.error
            : result.reason?.message || 'Unknown error';
          
          failedEmails.push({ email, error });
          log('warn', `Failed to send to ${email}: ${error}`);
        }
      });
      
      // Update progress
      const progress = Math.floor(((i + batch.length) / employeeEmails.length) * 100);
      updateProgress(progress);
      
      log('info', `Batch ${i / BATCH_SIZE + 1} completed: ${successCount} sent, ${failCount} failed`);
      
      // Small delay between batches to avoid rate limiting
      if (i + BATCH_SIZE < employeeEmails.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    // Prepare result
    const result = {
      total: employeeEmails.length,
      success: successCount,
      failed: failCount,
      failedEmails,
      completedAt: new Date()
    };
    
    log('info', `Email sending completed: ${successCount} sent, ${failCount} failed`);
    
    // Log failures for follow-up
    if (failedEmails.length > 0) {
      logger.warn('Failed to send emails to the following addresses:', {
        count: failedEmails.length,
        failedEmails: failedEmails.map(f => f.email)
      });
    }
    
    return result;
    
  } catch (error) {
    log('error', `Bulk email task failed: ${error.message}`);
    throw error;
  }
};
