#!/usr/bin/env node

// Update Twilio webhooks to point to Railway deployment
// Run this after Railway gives you your permanent URL

const process = require('process');

const ACCOUNT_SID = 'YOUR_TWILIO_ACCOUNT_SID';
const AUTH_TOKEN = 'd94d7d40653f9290c650bfc68d3dbccf';
const PHONE_SID_855 = 'PN2b08dbda9447e9a5f882b47a4242faad';  // 855-490-5904
const PHONE_SID_614 = 'PN079b2bd18a7aaf9138bfde895df4bafa';  // 614-412-3976

async function updateWebhooks() {
    const railwayUrl = process.argv[2];
    
    if (!railwayUrl) {
        console.log('❌ Usage: node update-webhooks.js <RAILWAY_URL>');
        console.log('📝 Example: node update-webhooks.js https://openclaw-voice-production.up.railway.app');
        process.exit(1);
    }
    
    const webhookUrl = `${railwayUrl}/webhooks/voice`;
    
    console.log('🔧 Updating Twilio webhooks to Railway deployment...');
    console.log('🌐 New webhook URL:', webhookUrl);
    
    try {
        // Update 855 toll-free number
        console.log('📞 Updating (855) 490-5904...');
        const response1 = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/IncomingPhoneNumbers/${PHONE_SID_855}.json`, {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${Buffer.from(ACCOUNT_SID + ':' + AUTH_TOKEN).toString('base64')}`,
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: `VoiceUrl=${encodeURIComponent(webhookUrl)}&VoiceMethod=POST`
        });
        
        if (response1.ok) {
            console.log('✅ (855) 490-5904 updated successfully');
        } else {
            console.log('❌ Failed to update (855) 490-5904:', response1.status);
        }
        
        // Update 614 local number
        console.log('📞 Updating (614) 412-3976...');
        const response2 = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/IncomingPhoneNumbers/${PHONE_SID_614}.json`, {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${Buffer.from(ACCOUNT_SID + ':' + AUTH_TOKEN).toString('base64')}`,
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: `VoiceUrl=${encodeURIComponent(webhookUrl)}&VoiceMethod=POST`
        });
        
        if (response2.ok) {
            console.log('✅ (614) 412-3976 updated successfully');
        } else {
            console.log('❌ Failed to update (614) 412-3976:', response2.status);
        }
        
        // Test the webhook
        console.log('🧪 Testing webhook connection...');
        const testResponse = await fetch(`${webhookUrl}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: 'From=%2B15555551234&To=%2B18554905904&CallSid=railway-test-' + Date.now(),
            timeout: 10000
        });
        
        if (testResponse.ok) {
            console.log('✅ Webhook test successful!');
            console.log('🎉 Railway deployment complete!');
            console.log('📞 Both phone numbers now connect to your Railway-hosted voice assistant');
            console.log('🎙️ Call either number to test the live conversation with Rachel voice');
        } else {
            console.log('⚠️  Webhook test failed (HTTP', testResponse.status, ')');
            console.log('⚠️  Check Railway logs for issues');
        }
        
    } catch (error) {
        console.error('❌ Error updating webhooks:', error.message);
    }
}

// Add fetch polyfill for older Node versions
if (typeof fetch === 'undefined') {
    global.fetch = require('node-fetch');
}

updateWebhooks();