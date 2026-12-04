export const environment = {
    production: true,
    apiUrl: 'https://your-production-url',
    websocketUrl: 'ws://localhost:44356/ws',
    environmentName: 'production',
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
