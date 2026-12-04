import { Routes } from '@angular/router';
import { authGuard, guestGuard } from '../guards/auth-guard';
import { environment } from '../environments/environment';
import { recordingSelectedGuard } from '../guards/recording-selected-guard';

export const routes: Routes = [
    { path: '', redirectTo: 'login', pathMatch: 'full' },
    { path: 'login', canActivate: [guestGuard], loadComponent: () => import('../features/login/login').then(m => m.Login) },
    {
        path: 'profile', canActivate: [authGuard], loadComponent:
            () => import('../features/profile/profile').then(m => m.Profile)
    },
    {
        path: 'recorder', canActivate: [authGuard], loadComponent:
            () => import('../features/audio-recorder/audio-recorder')
                    .then(m => m.AudioRecorder)
    },
    {
        path: 'patients', canActivate: [authGuard], loadComponent:
            () => import('../features/patients/patients').then(m => m.Patients)
    },
    {
        path: 'recordings',
        canActivate: [authGuard],
        loadComponent: () =>
            import('../features/recordings/recordings').then(m => m.Recordings)
    },
    {
        path: 'recording-details',
        canActivate: [authGuard, recordingSelectedGuard],
        loadComponent: () =>
            import('../features/recording-details/recording-details')
                .then(m => m.RecordingDetails)
    },

    ...(environment.production ? [] : [
        {
            path: 'sandbox', canActivate: [authGuard], loadComponent:
                () => import('../features/sandbox/sandbox').then(m => m.Sandbox)
        },
    ]),
    { path: '**', redirectTo: 'login' }

];