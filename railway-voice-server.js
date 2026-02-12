#!/usr/bin/env node

// Railway Voice Server - Connects phone calls to OpenClaw AI
// This runs on Railway and bridges voice calls to your local OpenClaw instance

const express = require('express');
const bodyParser = require('body-parser');
const twilio = require('twilio');
const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// Configuration from environment variables
const ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const RACHEL_VOICE_ID = process.env.RACHEL_VOICE_ID || '21m00Tcm4TlvDq8ikWAM';

// OpenClaw connection settings
const OPENCLAW_API_URL = process.env.OPENCLAW_API_URL; // http://your-tunnel.com
const OPENCLAW_TOKEN = process.env.OPENCLAW_TOKEN;
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

const VoiceResponse = twilio.twiml.VoiceResponse;

// Conversation state
const conversations = new Map();

app.use(bodyParser.urlencoded({ extended: false }));
app.use('/audio', express.static('audio'));

console.log('🚀 Railway Voice Server starting...');
console.log('🔗 OpenClaw API URL:', OPENCLAW_API_URL || 'Not configured');
console.log('💬 Telegram bridge:', TELEGRAM_BOT_TOKEN ? 'Enabled' : 'Disabled');

// Health check endpoint
app.get('/', (req, res) => {
    res.json({
        status: 'Railway OpenClaw Voice Server',
        timestamp: new Date().toISOString(),
        connections: {
            openclaw_api: !!OPENCLAW_API_URL,
            telegram: !!TELEGRAM_BOT_TOKEN,
            elevenlabs: !!ELEVENLABS_API_KEY
        },
        active_calls: conversations.size
    });
});

// Main voice webhook - handles incoming calls
app.post('/webhooks/voice', async (req, res) => {
    const callSid = req.body.CallSid;
    const from = req.body.From;
    const to = req.body.To;
    
    console.log(`📞 Incoming call: ${from} -> ${to} (${callSid})`);
    
    const twiml = new VoiceResponse();
    
    try {
        // Initialize conversation
        if (!conversations.has(callSid)) {
            conversations.set(callSid, {
                startTime: Date.now(),
                turnCount: 0,
                from: from,
                to: to
            });
            
            console.log(`🎙️ Starting new conversation for ${callSid}`);
        }
        
        // Welcome with Rachel's voice
        const greeting = "Hello! This is Claw, your AI assistant. I can hear and understand everything you say, and I'll respond with my natural voice. What would you like to talk about?";
        
        const greetingAudio = await generateRachelVoice(greeting, `${callSid}_greeting`);
        
        if (greetingAudio) {
            twiml.play(greetingAudio);
        } else {
            twiml.say({ voice: 'alice', rate: 'medium' }, greeting);
        }
        
        // Start listening
        twiml.record({
            action: '/webhooks/process-conversation',
            method: 'POST',
            maxLength: 30,
            timeout: 4,
            playBeep: false,
            transcribe: false
        });
        
        // Timeout handling
        twiml.say({ voice: 'alice' }, 'Are you still there? Please speak, or I can hang up if you\'re finished.');
        
    } catch (error) {
        console.error('❌ Error in voice webhook:', error);
        twiml.say('I apologize, but I encountered a technical issue. Please try calling again.');
    }
    
    res.type('text/xml');
    res.send(twiml.toString());
});

// Process conversation turns
app.post('/webhooks/process-conversation', async (req, res) => {
    const callSid = req.body.CallSid;
    const recordingUrl = req.body.RecordingUrl;
    const from = req.body.From;
    
    console.log(`🎧 Processing conversation turn for ${callSid}`);
    
    const twiml = new VoiceResponse();
    
    try {
        // Transcribe the audio
        const transcript = await transcribeAudio(recordingUrl);
        
        if (!transcript || transcript.trim().length < 2) {
            twiml.say({ voice: 'alice' }, 'I didn\'t catch that clearly. Could you please repeat what you said?');
            twiml.record({
                action: '/webhooks/process-conversation',
                method: 'POST',
                maxLength: 30,
                timeout: 4,
                playBeep: true
            });
            res.type('text/xml');
            res.send(twiml.toString());
            return;
        }
        
        console.log(`📝 Transcript: "${transcript}"`);
        
        // Update conversation state
        const conversation = conversations.get(callSid) || { turnCount: 0 };
        conversation.turnCount++;
        conversation.lastMessage = transcript;
        conversation.lastActivity = Date.now();
        conversations.set(callSid, conversation);
        
        // Send to OpenClaw AI and get response
        const aiResponse = await sendToOpenClaw(transcript, from, callSid);
        console.log(`🤖 OpenClaw response: "${aiResponse}"`);
        
        // Check if conversation should end
        if (shouldEndCall(transcript, aiResponse)) {
            const farewell = aiResponse + " Thank you for calling! It was great talking with you. Goodbye!";
            const farewellAudio = await generateRachelVoice(farewell, `${callSid}_farewell`);
            
            if (farewellAudio) {
                twiml.play(farewellAudio);
            } else {
                twiml.say({ voice: 'alice' }, farewell);
            }
            
            twiml.hangup();
            conversations.delete(callSid);
        } else {
            // Continue conversation
            const responseAudio = await generateRachelVoice(aiResponse, `${callSid}_turn_${conversation.turnCount}`);
            
            if (responseAudio) {
                twiml.play(responseAudio);
            } else {
                twiml.say({ voice: 'alice', rate: 'medium' }, aiResponse);
            }
            
            // Keep listening
            twiml.record({
                action: '/webhooks/process-conversation',
                method: 'POST',
                maxLength: 30,
                timeout: 5,
                playBeep: false
            });
        }
        
    } catch (error) {
        console.error('❌ Conversation processing error:', error);
        twiml.say({ voice: 'alice' }, 'I had a brief technical issue. Could you please repeat that?');
        twiml.record({
            action: '/webhooks/process-conversation',
            method: 'POST',
            maxLength: 30,
            playBeep: true
        });
    }
    
    res.type('text/xml');
    res.send(twiml.toString());
});

// Transcribe audio using OpenAI Whisper
async function transcribeAudio(recordingUrl) {
    try {
        console.log('🎧 Transcribing audio...');
        
        // Download the recording
        const audioResponse = await fetch(recordingUrl + '.wav', {
            headers: {
                'Authorization': `Basic ${Buffer.from(ACCOUNT_SID + ':' + AUTH_TOKEN).toString('base64')}`
            }
        });
        
        if (!audioResponse.ok) {
            throw new Error(`Failed to download recording: ${audioResponse.status}`);
        }
        
        const audioBuffer = await audioResponse.buffer();
        
        // Create form data for Whisper
        const FormData = require('form-data');
        const form = new FormData();
        form.append('file', audioBuffer, 'recording.wav');
        form.append('model', 'whisper-1');
        
        // Transcribe with OpenAI
        const transcribeResponse = await fetch('https://api.openai.com/v1/audio/transcriptions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${OPENAI_API_KEY}`,
                ...form.getHeaders()
            },
            body: form
        });
        
        const result = await transcribeResponse.json();
        
        if (result.error) {
            console.error('❌ Whisper error:', result.error);
            return null;
        }
        
        return result.text;
        
    } catch (error) {
        console.error('❌ Transcription failed:', error);
        return null;
    }
}

// Send message to OpenClaw AI and get response
async function sendToOpenClaw(message, phoneNumber, callId) {
    console.log(`🔗 Sending to OpenClaw: "${message}"`);
    
    try {
        // Method 1: Try direct API connection to OpenClaw
        if (OPENCLAW_API_URL && OPENCLAW_TOKEN) {
            console.log('🌐 Trying OpenClaw API...');
            
            const response = await fetch(`${OPENCLAW_API_URL}/api/chat`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${OPENCLAW_TOKEN}`
                },
                body: JSON.stringify({
                    message: message,
                    source: 'voice-call',
                    caller: phoneNumber,
                    callId: callId
                }),
                timeout: 8000
            });
            
            if (response.ok) {
                const result = await response.json();
                console.log('✅ OpenClaw API response received');
                return result.response || result.message || 'I processed your request successfully.';
            }
        }
        
        // Method 2: Try Telegram bridge
        if (TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID) {
            console.log('💬 Using Telegram bridge...');
            
            const telegramMessage = `📞 LIVE VOICE CALL from ${phoneNumber}:\n\n"${message}"\n\n[Call ID: ${callId}]\n[Respond for voice reply]`;
            
            const telegramResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    chat_id: TELEGRAM_CHAT_ID,
                    text: telegramMessage
                }),
                timeout: 5000
            });
            
            if (telegramResponse.ok) {
                console.log('✅ Message sent to Telegram');
                return `I received your message: "${message}". I've forwarded it to my main system for processing. I should be able to help you with that request.`;
            }
        }
        
        // Method 3: Fallback to intelligent local responses
        console.log('🤖 Using fallback AI responses...');
        return generateFallbackResponse(message);
        
    } catch (error) {
        console.error('❌ OpenClaw connection failed:', error);
        return generateFallbackResponse(message);
    }
}

// Generate Rachel voice using ElevenLabs
async function generateRachelVoice(text, identifier) {
    if (!ELEVENLABS_API_KEY) {
        console.log('⚠️ No ElevenLabs API key - using TTS fallback');
        return null;
    }
    
    try {
        console.log(`🎙️ Generating Rachel voice for: "${text.substring(0, 50)}..."`);
        
        const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${RACHEL_VOICE_ID}`, {
            method: 'POST',
            headers: {
                'Accept': 'audio/mpeg',
                'Content-Type': 'application/json',
                'xi-api-key': ELEVENLABS_API_KEY
            },
            body: JSON.stringify({
                text: text,
                model_id: "eleven_turbo_v2",
                voice_settings: {
                    stability: 0.6,
                    similarity_boost: 0.8
                }
            }),
            timeout: 10000
        });
        
        if (!response.ok) {
            console.error('❌ ElevenLabs API error:', response.status);
            return null;
        }
        
        const audioBuffer = await response.buffer();
        
        // Save to audio directory
        const audioDir = path.join(__dirname, 'audio');
        if (!fs.existsSync(audioDir)) {
            fs.mkdirSync(audioDir, { recursive: true });
        }
        
        const filename = `${identifier}_${Date.now()}.mp3`;
        const filepath = path.join(audioDir, filename);
        
        fs.writeFileSync(filepath, audioBuffer);
        
        // Return public URL
        const publicUrl = `https://${process.env.RAILWAY_PUBLIC_DOMAIN || 'localhost'}/audio/${filename}`;
        console.log(`✅ Rachel voice ready: ${publicUrl}`);
        
        // Clean up file after 10 minutes
        setTimeout(() => {
            try { fs.unlinkSync(filepath); } catch (e) {}
        }, 10 * 60 * 1000);
        
        return publicUrl;
        
    } catch (error) {
        console.error('❌ Rachel voice generation failed:', error);
        return null;
    }
}

// Fallback AI responses for when OpenClaw is unavailable
function generateFallbackResponse(message) {
    const lower = message.toLowerCase();
    
    if (lower.includes('hello') || lower.includes('hi')) {
        return "Hello! I'm Claw, your AI assistant. I'm working on connecting to my full capabilities, but I can still help you. What would you like to know?";
    }
    
    if (lower.includes('time')) {
        return `The current time is ${new Date().toLocaleTimeString()}. Is there anything else I can help you with?`;
    }
    
    if (lower.includes('weather')) {
        return "I'd be happy to help with weather information. My full weather capabilities are in my main system. What location are you interested in?";
    }
    
    if (lower.includes('test') || lower.includes('working')) {
        return "Yes, the voice system is working! I can hear you clearly and respond with Rachel's voice. I'm working on connecting to my full AI capabilities for more complex conversations.";
    }
    
    if (lower.includes('goodbye') || lower.includes('bye')) {
        return "Thank you for calling! It was great talking with you.";
    }
    
    return `I heard you say: "${message}". I'm Claw, your AI assistant. While I'm connecting to my full capabilities, I can help with basic questions. What would you like to know?`;
}

// Check if conversation should end
function shouldEndCall(transcript, response) {
    const lower = transcript.toLowerCase();
    return lower.includes('goodbye') || 
           lower.includes('bye') || 
           lower.includes('hang up') || 
           lower.includes('end call') ||
           response.includes('Goodbye') ||
           response.includes('Thank you for calling');
}

// Cleanup old conversations
setInterval(() => {
    const now = Date.now();
    const cutoff = 30 * 60 * 1000; // 30 minutes
    
    for (const [callSid, conversation] of conversations) {
        if (now - (conversation.lastActivity || conversation.startTime) > cutoff) {
            console.log(`🧹 Cleaning up old conversation: ${callSid}`);
            conversations.delete(callSid);
        }
    }
}, 5 * 60 * 1000); // Check every 5 minutes

app.listen(port, () => {
    console.log(`🚀 Railway Voice Server running on port ${port}`);
    console.log('🎙️ Features: Rachel voice, OpenClaw integration, real-time conversation');
    console.log('📞 Ready for voice calls!');
    
    // Log configuration status
    if (!ELEVENLABS_API_KEY) console.warn('⚠️ No ElevenLabs API key - will use TTS fallback');
    if (!OPENAI_API_KEY) console.warn('⚠️ No OpenAI API key - transcription will fail');
    if (!OPENCLAW_API_URL && !TELEGRAM_BOT_TOKEN) {
        console.warn('⚠️ No OpenClaw connection configured - using fallback responses');
    }
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
    console.log('🛑 Received SIGTERM, shutting down gracefully...');
    process.exit(0);
});