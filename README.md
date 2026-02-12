# OpenClaw Voice Assistant - Railway Deployment

Real-time phone conversation with OpenClaw AI using Rachel's ElevenLabs voice.

## Features

✅ **Live Phone Conversations** - Call and talk naturally  
✅ **Rachel Voice** - High-quality ElevenLabs speech  
✅ **Whisper Transcription** - Accurate speech-to-text  
✅ **OpenClaw Integration** - Connects to your actual AI assistant  
✅ **Reliable Hosting** - No more tunnel failures  

## Phone Numbers

- **(855) 490-5904** - Toll-free  
- **(614) 412-3976** - Local  

## How It Works

1. **You call** → Railway server answers
2. **You speak** → Whisper transcribes in real-time  
3. **Railway sends** → Message to OpenClaw AI
4. **OpenClaw responds** → Intelligent AI response
5. **Rachel speaks** → ElevenLabs voice generation
6. **You hear** → Natural conversation continues

## Deployment Status

🚀 **Ready to deploy to Railway**

## Environment Variables Required

See `.env.example` for complete configuration.

## Connection Methods

- **API Bridge**: Direct connection to OpenClaw instance
- **Telegram Bridge**: Messages forwarded to Telegram chat
- **Fallback**: Smart local responses when offline

## Technical Stack

- **Voice**: Twilio + ElevenLabs  
- **Transcription**: OpenAI Whisper
- **AI**: OpenClaw assistant  
- **Hosting**: Railway.app

---

Built for Kurt Dahm's OpenClaw AI Assistant