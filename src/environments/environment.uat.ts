export const environment = {
    production: false,
    apiUrl: 'https://stt-api-gateway-dev.calmbay-d11d4924.eastus.azurecontainerapps.io',
    websocketUrl: 'wss://stt-api-gateway-dev.calmbay-d11d4924.eastus.azurecontainerapps.io/ws/recordings',
    physiciannoteservice:'https://stt-physiciannotesapi-dev.azurewebsites.net/api/physiciannoteservice/physician-note',
    environmentName: 'uat',
    recording: {
        reminderAfterMinutes: 45,
        snoozeMinutes: 15,
        maxMinutes: 90,
        reminderResponseMinutes: 5
    }
};