import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { RecordingContextService } from '../services/recording-context-service';

// The selection lives in memory only, so after a reload there is nothing to show.
export const recordingSelectedGuard: CanActivateFn = () =>
  inject(RecordingContextService).recording() !== null ||
  inject(Router).createUrlTree(['/recordings']);