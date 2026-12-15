// [DEPRECATION NOTICE]
// Telegram automation has been completely removed in favor of Gmail SMTP Email Automation.
// Sender: attendence445@gmail.com
// This module provides harmless stubs to avoid runtime reference errors.

const emailService = require('./emailService');

const BOT_TOKEN = '';
const BOT_USERNAME = '';

async function getBotInfo() {
  return { success: false, error: 'Telegram automation has been removed.' };
}

async function getLatestUpdates() {
  return { success: false, chats: [] };
}

async function sendTelegramMessage() {
  console.log('[TELEGRAM_DEPRECATED] Telegram message skipped. Email automation is active.');
  return { success: false, simulated: true, message: 'Telegram removed. Email automation active.' };
}

async function sendAbsenceNotificationTelegram(chatId, parentName, studentName, sessionDate, subjectName) {
  console.log('[TELEGRAM_DEPRECATED] sendAbsenceNotificationTelegram called. Forwarding to emailService if parentEmail is known.');
  return { success: false, message: 'Telegram channel removed.' };
}

async function sendSessionFinalizedTelegram() {
  return { success: false, message: 'Telegram channel removed.' };
}

async function testTelegramBot() {
  return { success: false, message: 'Telegram channel removed. Use testEmailService.' };
}

module.exports = {
  BOT_TOKEN,
  BOT_USERNAME,
  getBotInfo,
  getLatestUpdates,
  sendTelegramMessage,
  sendAbsenceNotificationTelegram,
  sendSessionFinalizedTelegram,
  testTelegramBot
};
