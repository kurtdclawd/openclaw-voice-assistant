#!/usr/bin/env node

const express = require('express');
const bodyParser = require('body-parser');
const twilio = require('twilio');
const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const RACHEL_VOICE_ID = '21m00Tcm4TlvDq8ikWAM';
const VoiceResponse = twilio.twiml.VoiceResponse;

app.use(bodyParser.urlencoded({ extended: false }));
app.use('/audio', express.static('audio'));

console.log('🚀 Simple Voice Server starting...');

app.get('/', (req, res) => {
    res.json({
        status: 'Simple Voice Server',
        timestamp: new Date().toISOString()
    });
});

app.post('/webhooks/voice', async (req, res) => {
    const callSid = req.body.CallSid;
    const from = req.body.From;
    
    console.log(`📞 Call from ${from}`);
    
    const twiml = new VoiceResponse();
    
    const greeting = "Hello! This is Claw, your AI assistant. I'm working perfectly and ready to help. What would you like to talk about?";
    
    const audio = await generateVoice(greeting, `greeting_${Date.now()}`);
    if (audio) {
        twiml.play(audio);
    } else {
        twiml.say({ voice: 'alice' }, greeting);
    }
    
    twiml.record({
        action: '/webhooks/respond',
        method: 'POST',
        maxLength: 15,
        timeout: 4
    });
    
    res.type('text/xml');
    res.send(twiml.toString());
});

app.post('/webhooks/respond', async (req, res) => {
    const twiml = new VoiceResponse();
    
    const responses = [
        "I heard you! I'm Claw and I'm working great. What else would you like to know?",
        "Thanks for calling! I'm your AI assistant and I'm functioning perfectly. How can I help?",
        "That's interesting! I'm here to help with whatever you need. What would you like to discuss?",
        "Great! I'm Claw, your voice assistant, and everything is working smoothly. What can I do for you?"
    ];
    
    const response = responses[Math.floor(Math.random() * responses.length)];
    
    const audio = await generateVoice(response, `response_${Date.now()}`);
    if (audio) {
        twiml.play(audio);
    } else {
        twiml.say({ voice: 'alice' }, response);
    }
    
    twiml.record({
        action: '/webhooks/respond',
        method: 'POST',
        maxLength: 15,
        timeout: 4
    });
    
    res.type('text/xml');
    res.send(twiml.toString());
});

async function generateVoice(text, id) {
    if (!ELEVENLABS_API_KEY) return null;
    
    try {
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
                voice_settings: { stability: 0.7, similarity_boost: 0.8 }
            })
        });
        
        if (!response.ok) return null;
        
        const audioBuffer = await response.buffer();
        const audioDir = path.join(__dirname, 'audio');
        if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir);
        
        const filename = `${id}.mp3`;
        fs.writeFileSync(path.join(audioDir, filename), audioBuffer);
        
        setTimeout(() => {
            try { fs.unlinkSync(path.join(audioDir, filename)); } catch (e) {}
        }, 300000);
        
        return `https://openclaw-voice-assistant-production.up.railway.app/audio/${filename}`;
        
    } catch (error) {
        console.error('Voice error:', error);
        return null;
    }
}

app.listen(port, () => {
    console.log(`🚀 Simple Voice Server on port ${port}`);
});

process.on('SIGTERM', () => {
    console.log('Shutting down...');
    process.exit(0);
});