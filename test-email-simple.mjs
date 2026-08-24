// File: test-email-simple.mjs
// Location: Root of your project
// Purpose: Send test email with ES module syntax
// Usage: node test-email-simple.mjs

import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('🚀 Starting email test...\n');

// Step 1: Check if .env exists
console.log('Step 1: Checking .env file...');
const envPath = path.join(__dirname, '.env');
if (!fs.existsSync(envPath)) {
  console.error('❌ ERROR: .env file not found!');
  console.error(`Expected at: ${envPath}`);
  console.error('\nCreate .env file with:');
  console.error('  GMAIL_USER=your_email@gmail.com');
  console.error('  GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx');
  process.exit(1);
}
console.log('✅ .env file found\n');

// Step 2: Read .env manually
console.log('Step 2: Reading .env file...');
const envContent = fs.readFileSync(envPath, 'utf8');
const envLines = envContent.split('\n');

let GMAIL_USER = '';
let GMAIL_APP_PASSWORD = '';

for (const line of envLines) {
  if (line.startsWith('GMAIL_USER=')) {
    GMAIL_USER = line.replace('GMAIL_USER=', '').trim();
  }
  if (line.startsWith('GMAIL_APP_PASSWORD=')) {
    GMAIL_APP_PASSWORD = line.replace('GMAIL_APP_PASSWORD=', '').trim();
  }
}

if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
  console.error('❌ ERROR: Gmail credentials not found in .env!');
  console.error(`GMAIL_USER: ${GMAIL_USER || 'NOT SET'}`);
  console.error(`GMAIL_APP_PASSWORD: ${GMAIL_APP_PASSWORD ? '***' : 'NOT SET'}`);
  process.exit(1);
}

console.log(`✅ Credentials loaded`);
console.log(`   From: ${GMAIL_USER}`);
console.log(`   Password: ${GMAIL_APP_PASSWORD.substring(0, 4)}***\n`);

// Step 3: Create transporter
console.log('Step 3: Creating email transporter...');
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: GMAIL_USER,
    pass: GMAIL_APP_PASSWORD,
  },
});
console.log('✅ Transporter created\n');

// Step 4: Prepare email
console.log('Step 4: Preparing test email...');
const TEST_EMAIL = 'imarshbir@gmail.com';

const mailOptions = {
  from: `"Mobile Bar" <${GMAIL_USER}>`,
  to: TEST_EMAIL,
  subject: '✅ TEST EMAIL - Mobile Bar Order Notification',
  html: `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body { font-family: Arial; color: #333; }
          .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #065F46 0%, #047857 100%); color: white; padding: 30px; text-align: center; }
          .content { padding: 30px; }
          .info-box { background: #f0fdf4; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #065F46; }
          .label { font-weight: bold; color: #065F46; }
          .button { display: inline-block; background: #065F46; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; margin-top: 15px; }
          .footer { background: #f9fafb; padding: 20px; text-align: center; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✅ Test Email Successful!</h1>
            <p>Mobile Bar Email System Test</p>
          </div>
          
          <div class="content">
            <p>Hi Test Customer,</p>
            
            <p>This is a test email to verify that the Mobile Bar email notification system is working correctly.</p>
            
            <div class="info-box">
              <p><span class="label">Order Number:</span> TEST-12345</p>
              <p><span class="label">Tracking Number:</span> TRK123456789</p>
              <p><span class="label">Service:</span> India Post</p>
              <p><span class="label">Shipped Date:</span> ${new Date().toLocaleDateString('en-IN')}</p>
            </div>
            
            <p><strong>✅ Email System Status:</strong> Working Correctly!</p>
            
            <p>If you received this email, it means:</p>
            <ul>
              <li>✅ Gmail credentials are correct</li>
              <li>✅ SMTP connection is working</li>
              <li>✅ Email sending is functional</li>
              <li>✅ Order notifications are ready</li>
            </ul>
            
            <a href="https://mobilebarstore.com" class="button">Go to Mobile Bar</a>
          </div>
          
          <div class="footer">
            <p>Mobile Bar | Premium Mobile Accessories</p>
            <p>© 2024 Mobile Bar. All rights reserved.</p>
            <p>This is an automated test email.</p>
          </div>
        </div>
      </body>
    </html>
  `,
  text: `
Test Email - Mobile Bar Email System

Hi Test Customer,

This is a test email to verify that the Mobile Bar email notification system is working correctly.

TEST DETAILS:
Order Number: TEST-12345
Tracking Number: TRK123456789
Service: India Post
Shipped Date: ${new Date().toLocaleDateString('en-IN')}

Email System Status: Working Correctly!

If you received this email, the system is operational.

Mobile Bar | Premium Mobile Accessories
© 2024 Mobile Bar. All rights reserved.
  `.trim(),
};

console.log(`✅ Email prepared`);
console.log(`   To: ${TEST_EMAIL}`);
console.log(`   Subject: ${mailOptions.subject}\n`);

// Step 5: Send email
console.log('Step 5: Sending email...\n');
console.log('⏳ Please wait... (may take 10-30 seconds)\n');

transporter.sendMail(mailOptions, (error, info) => {
  if (error) {
    console.error('❌ ERROR! Failed to send email:\n');
    console.error(`Error Type: ${error.message}`);
    
    if (error.message.includes('Invalid login') || error.message.includes('SMTP')) {
      console.error('\n💡 SOLUTION:');
      console.error('1. Go to: https://myaccount.google.com/apppasswords');
      console.error('2. Select: Mail + Your Device');
      console.error('3. Generate new 16-digit password');
      console.error('4. Copy exactly (with spaces)');
      console.error('5. Update .env file');
      console.error('6. Try again: node test-email-simple.mjs');
    }
    
    if (error.message.includes('connect ENOTFOUND')) {
      console.error('\n💡 SOLUTION:');
      console.error('Check your internet connection');
      console.error('Then try again: node test-email-simple.mjs');
    }
    
    process.exit(1);
  } else {
    console.log('✅ SUCCESS! Email sent successfully!\n');
    console.log('📊 Email Details:');
    console.log(`   Message ID: ${info.messageId}`);
    console.log(`   Response: ${info.response}`);
    console.log(`\n📨 Email sent to: ${TEST_EMAIL}`);
    console.log('   (May take 30 seconds to appear in inbox)\n');
    console.log('✅ Email system is working correctly!\n');
    console.log('🎉 Next step: Go to Admin Orders and update an order to "Shipped"');
    process.exit(0);
  }
});

// Timeout after 60 seconds
setTimeout(() => {
  console.error('\n⏱️ TIMEOUT: Email operation took too long (60+ seconds)');
  console.error('This usually means:');
  console.error('- Network issue');
  console.error('- Gmail server not responding');
  console.error('- Invalid credentials\n');
  console.error('Try again: node test-email-simple.mjs');
  process.exit(1);
}, 60000);
