export const environment = {
    production: false,
    apiUrl: 'https://your-production-url',
    websocketUrl: 'wss://your-production-url/ws',
    environmentName: 'default',
    recording: {
        reminderAfterMinutes: 45,
        snoozeMinutes: 15,
        maxMinutes: 90,
        reminderResponseMinutes: 5
    },
    playback: {
        renewAudioBeforeSeconds: 60
    }
};
