export const environment = {
    production: false,
    apiUrl: '',
    websocketUrl: 'wss://localhost:7148/ws/recordings',
    environmentName: 'local',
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
