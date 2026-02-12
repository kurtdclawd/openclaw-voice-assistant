# Railway Deployment Guide

## Environment Variables
Set these in Railway dashboard:

- TWILIO_ACCOUNT_SID=your_account_sid
- TWILIO_AUTH_TOKEN=your_auth_token  
- ELEVENLABS_API_KEY=your_elevenlabs_key
- RACHEL_VOICE_ID=21m00Tcm4TlvDq8ikWAM
- OPENAI_API_KEY=your_openai_key
- TELEGRAM_CHAT_ID=your_chat_id

## Deployment Steps
1. Railway → New Project → Deploy from GitHub repo
2. Choose this repository
3. Set environment variables above
4. Railway auto-deploys
5. Update Twilio webhooks with Railway URL
6. Test phone calls!

## Phone Numbers
- (855) 490-5904 - Toll-free
- (614) 412-3976 - Local

## Features
✅ Rachel voice with ElevenLabs
✅ OpenAI Whisper transcription  
✅ Real-time conversation
✅ OpenClaw AI integration