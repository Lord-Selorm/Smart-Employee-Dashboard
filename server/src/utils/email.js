const nodemailer = require('nodemailer');
const pug = require('pug');
const { convert } = require('html-to-text');
const logger = require('./logger');

// Create a transporter for sending emails
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_EMAIL,
    pass: process.env.SMTP_PASSWORD
  },
  // In development, log but don't actually send emails
  sendMail: process.env.NODE_ENV === 'production' ? nodemailer.sendMail : async (mailOptions) => {
    logger.info(`Email not sent in development: ${JSON.stringify(mailOptions, null, 2)}`);
    return { messageId: 'dummy-message-id' };
  }
});

// Verify connection configuration
transporter.verify(function(error, success) {
  if (error) {
    logger.error('Error verifying email configuration:', error);
  } else {
    logger.info('Email server is ready to take our messages');
  }
});

// Compile email templates
const compileTemplate = (template, data = {}) => {
  const templatePath = `${__dirname}/../emails/${template}.pug`;
  return pug.compileFile(templatePath)(data);
};

// Send email function
const sendEmail = async (options) => {
  try {
    // Define email options
    const mailOptions = {
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: options.email,
      subject: options.subject,
      text: options.message,
      html: options.template ? compileTemplate(options.template, options.templateData) : undefined
    };

    // Send email
    const info = await transporter.sendMail(mailOptions);
    
    logger.info(`Email sent: ${info.messageId}`);
    return info;
  } catch (error) {
    logger.error('Error sending email:', error);
    throw new Error(`Email could not be sent: ${error.message}`);
  }
};

// Send password reset email
const sendPasswordResetEmail = async (user, resetUrl) => {
  const message = `You are receiving this email because you (or someone else) has requested the reset of a password. Please make a PUT request to: \n\n ${resetUrl}\n\n`;

  try {
    await sendEmail({
      email: user.email,
      subject: 'Password Reset Token',
      message,
      template: 'passwordReset',
      templateData: {
        name: user.name,
        resetUrl,
        year: new Date().getFullYear()
      }
    });
  } catch (error) {
    logger.error('Error sending password reset email:', error);
    throw new Error('Email could not be sent');
  }
};

// Send welcome email
const sendWelcomeEmail = async (user, password) => {
  try {
    await sendEmail({
      email: user.email,
      subject: 'Welcome to Employee Dashboard',
      template: 'welcome',
      templateData: {
        name: user.name,
        email: user.email,
        password,
        loginUrl: `${process.env.FRONTEND_URL}/login`,
        year: new Date().getFullYear()
      }
    });
  } catch (error) {
    logger.error('Error sending welcome email:', error);
    throw new Error('Welcome email could not be sent');
  }
};

module.exports = {
  sendEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail
};
