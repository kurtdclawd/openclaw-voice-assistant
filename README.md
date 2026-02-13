# Simple Voice Assistant

Ultra-reliable voice assistant server with ElevenLabs Rachel voice integration.

## Features
- ✅ Rachel voice responses via ElevenLabs
- ✅ Twilio voice call handling  
- ✅ Zero complex integrations
- ✅ Reliable and simple

## Deployment

### Railway
1. Create new Railway project
2. Connect to this GitHub repo
3. Set environment variable: `ELEVENLABS_API_KEY`
4. Deploy automatically

### Environment Variables
- `ELEVENLABS_API_KEY` - Your ElevenLabs API key
- `PORT` - Auto-set by Railway

### Twilio Configuration
Point your Twilio phone numbers to:
```
https://your-railway-url.railway.app/webhooks/voice
```

## Usage
Call the configured phone number and have a natural conversation with Claw!

## Architecture
- Express.js server
- Twilio webhooks for voice calls
- ElevenLabs for voice generation
- Simple conversation logic
- No external API dependencies

Built for reliability over complexity.