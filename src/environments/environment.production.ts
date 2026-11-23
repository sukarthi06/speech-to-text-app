export const environment = {
    production: true,
    apiUrl: 'https://your-production-url',
    websocketUrl: 'ws://localhost:44356/ws',
    physiciannoteservice:'http://localhost:5202/api/physiciannoteservice/physician-note',
    environmentName: 'production',
    recording: {
        reminderAfterMinutes: 45,
        snoozeMinutes: 15,
        maxMinutes: 90,
        reminderResponseMinutes: 5
    }
};
