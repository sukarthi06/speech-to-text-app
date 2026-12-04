export const environment = {
    production: false,
    apiUrl: 'http://localhost:5206',
    websocketUrl: 'ws://localhost:5206/ws/recordings',    
    environmentName: 'development',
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
