import { Component, computed, inject, OnDestroy, OnInit, signal, ChangeDetectionStrategy, DestroyRef } from '@angular/core';
import { environment } from '../../environments/environment';
import { TranscriptResponse, TranscriptSegment } from '../../types/transcript-segment';
import { RecordingMetadata } from '../../types/audio-type';
import { SoapNote, Icd10Code } from '../../types/clinical-type';
import { PhysicianNoteService } from '../../services/physician-note-service';
import { RecordingService } from '../../services/recording-service';
import { Footer } from '../../layout/footer/footer';
import { Header } from '../../layout/header/header';
import { RecorderPanel, RecorderPhase } from '../recorder-panel/recorder-panel';
import { RecorderResults } from '../recorder-results/recorder-results';
import { AuthService } from '../../services/auth-service';
import { RecordingLimitService } from '../../services/recording-limit-service';
import { RecordingReminderDialog } from '../recording-reminder-dialog/recording-reminder-dialog';
import { PatientContextService } from '../../services/patient-context-service';
import { PatientService } from '../../services/patient-service';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-audio-recorder',
  imports: [RecorderPanel, RecorderResults, Header, Footer,
              RecordingReminderDialog, RouterLink],
  templateUrl: './audio-recorder.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './audio-recorder.css',
  providers: [RecordingLimitService],
})
export class AudioRecorder implements OnInit, OnDestroy {

  private audioContext: AudioContext | null = null;  
  private source: MediaStreamAudioSourceNode | null = null;
  private node: AudioWorkletNode | null = null;
  private stream: MediaStream | null = null;
  private chunkWorker: Worker;
  private recordingId: string | null = null;
  private keepAlive?: ReturnType<typeof setInterval>;
  // Set only while a socket connection is being opened.
  private onSocketResult: ((opened: boolean) => void) | null = null;

  // Array to store all audio chunks
  //allChunks: Float32Array[] = [];
  private chunkCounter = 0;
  
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly patientService = inject(PatientService);
  protected readonly noteService = inject(PhysicianNoteService);
  protected readonly recordingService = inject(RecordingService);
  protected readonly recordingLimit = inject(RecordingLimitService);
  protected readonly patientContext = inject(PatientContextService);   

  // Single source of truth for the recorder lifecycle.
  //   idle       -> nothing recorded yet
  //   recording  -> capturing audio
  //   paused     -> capture suspended, can resume or stop
  //   processing -> Stop pressed, waiting for the physician note (spinner)
  //   done       -> note received OR not; everything locked
  public phase = signal<RecorderPhase>('idle');

  // Each button reads exactly one of these.
  public canStart = computed(() => this.phase() === 'idle' || this.phase() === 'paused');
  public canPause = computed(() => this.phase() === 'recording');
  public canStop = computed(() => this.phase() === 'recording' || this.phase() === 'paused');

  public transcript = signal('');
  public analyser = signal<AnalyserNode | null>(null);
  public segments = signal<TranscriptSegment[]>([]);
  public soapNote = signal<SoapNote | null>(null);
  public icd10Codes = signal<Icd10Code[] | null>(null);
  protected readonly linkWarning = signal<string | null>(null);
  protected readonly startError = signal<string | null>(null);

  constructor() {
    // Initialize worker
    this.chunkWorker = new Worker(
      new URL('../../workers/chunk-processor.worker', import.meta.url)
    );

    // Listen to messages from worker
    this.chunkWorker.onmessage = (event: MessageEvent) => {
      //console.log('Processed chunk from worker:', event.data.message);
      //console.log('Received in component:', event.data);

      if (typeof event.data === 'object' && event.data?.type === 'socket-open') {
        this.settleSocket(true);
        return;
      }

      if (typeof event.data === 'object' && event.data?.type === 'socket-closed') {
        if (this.onSocketResult) {
          this.settleSocket(false); // closed before it ever opened
        } else {
          this.handleSocketClosed(event.data.code);
        }
        return;
      }

      if (typeof event.data === 'string'){

        try {
          const parsed = JSON.parse(event.data);
          this.recordingId = parsed.Value;
          this.linkToPatient(this.recordingId);
          console.log("RecordingId: " + this.recordingId);
          return;
        } catch (e) {
          console.error("Not a valid recording Id", e);
        }
      }
      
      try{
        const data: TranscriptResponse = JSON.parse(event.data);
        this.transcript.set(this.transcript() + data.Text);
        this.segments.update(current => [
          ...current,
          ...data.Segments.map(s => ({
            speaker: s.Speaker,
            text: s.Text
          }))
        ]);

        if (data.SoapNote) {
          this.soapNote.set(data.SoapNote);
        }
      }catch(e){
        
      }
    };
  }

  private handleSocketClosed(code: number): void {
    const phase = this.phase();
    if (phase !== 'recording' && phase !== 'paused') return; // normal close after Stop

    this.recordingLimit.showMessage(
      code === 1008
        ? 'The maximum recording time has been reached. Your recording has been stopped and is being processed.'
        : 'The connection to the server was lost. Your recording has been stopped.'
    );
    void this.stopAudio();
  }
  
  ngOnInit() {
    this.recordingService.reset();
  }

  ngOnDestroy(): void {
    clearInterval(this.keepAlive);
    this.releaseAudio();

    // Leaving without Stop: ending the worker drops the socket, and the server marks
    // the recording Incomplete. While processing, 'stop' may still be on its way.
    if (this.phase() !== 'processing') {
      this.chunkWorker.terminate();
    }
  }

  processAudioChunk(chunk: Float32Array) {    
    // this.allChunks.push(chunk);
    this.chunkWorker.postMessage({ type:'send', chunkNumber: this.chunkCounter++, chunk: chunk });
  }

  async startAudio() {

    // Resume from a paused capture instead of starting a new one.
    if (this.phase() === 'paused') {
      clearInterval(this.keepAlive);
      await this.audioContext?.resume();
      this.recordingLimit.resume();
      this.phase.set('recording');
      return;
    }

    if (this.phase() !== 'idle') return;
    this.phase.set('starting');
    this.startError.set(null);

    try {
      // Created first, while still inside the click.
      const audioContext = new AudioContext();
      this.audioContext = audioContext;

      // Load your processor only once per context
      await audioContext.audioWorklet.addModule('/assets/audio-processor.js');

      // Log the sample rate to verify it's correct -- Don't delete
      //console.log('Audio context sample rate:', this.audioContext.sampleRate);

      // Microphone before the server: if it is denied, no record is created.
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (this.destroyRef.destroyed) return this.releaseAudio();

      // The HTTP interceptor does not cover WebSockets, so get a fresh token.
      if (!await this.auth.refresh()) {
        this.releaseAudio();
        void this.router.navigate(['/login']);
        return;
      }
      if (this.destroyRef.destroyed) return this.releaseAudio();

      const opened = await this.connectSocket();
      if (this.destroyRef.destroyed) return this.releaseAudio();
      if (!opened) {
        this.failStart("Couldn't connect to the server. Try again.");
        return;
      }

      this.beginCapture(audioContext, this.stream);
    } catch {
      this.failStart("Couldn't start the microphone. Check the browser permission and try again.");
    }
  }

  private beginCapture(audioContext: AudioContext, stream: MediaStream): void {
    // Create analyser node for visualizer
    const analyserNode = audioContext.createAnalyser();
    analyserNode.fftSize = 2048;
    analyserNode.smoothingTimeConstant = 0.55;
    this.analyser.set(analyserNode);

    this.source = audioContext.createMediaStreamSource(stream);

    // Create worklet node
    this.node = new AudioWorkletNode(audioContext, 'audio-processor');

    this.chunkWorker.postMessage({ type: 'start' });

    const metadata: RecordingMetadata = {
      sampleRate: audioContext.sampleRate,
      channelCount: 1,
      bitsPerSample: 32,
      mimeType: 'audio/pcm',
    };

    this.chunkWorker.postMessage({ type: 'metaData', RecordingMetadata: metadata });

    // Listen to messages
    this.node.port.onmessage = (event) => {
      //console.log('Audio chunk:', event.data);

      const audioChunk: Float32Array = event.data.data;
      //this.allChunks.push(audioChunk);
      this.processAudioChunk(audioChunk);
    };

    // Connect source -> worklet
    this.source.connect(this.node);
    this.source.connect(analyserNode); // Connect to analyser for visualizer

    this.phase.set('recording');
    this.recordingLimit.start(() => void this.stopAudio());
    console.log("Recording started at:", new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  }

  private connectSocket(): Promise<boolean> {
    return new Promise(resolve => {
      this.onSocketResult = resolve;
      this.chunkWorker.postMessage({
        type: 'init',
        websocketUrl: environment.websocketUrl,
        accessToken: this.auth.accessToken()
      });
    });
  }

  private settleSocket(opened: boolean): void {
    this.onSocketResult?.(opened);
    this.onSocketResult = null;
  }

  private failStart(message: string): void {
    this.releaseAudio();
    this.startError.set(message);
    this.phase.set('idle');
  }

  private releaseAudio(): void {
    this.stream?.getTracks().forEach(track => track.stop());
    if (this.audioContext?.state !== 'closed') void this.audioContext?.close();
    this.stream = null;
    this.audioContext = null;
  }

  async pauseAudio(): Promise<void> {
    if (this.phase() !== 'recording') return;
    this.recordingLimit.pause();
    await this.audioContext?.suspend();
    this.phase.set('paused');
    this.keepAlive = setInterval(
    () => this.chunkWorker.postMessage({ type: 'ping' }), 30000); //30 seconds
  }

  async stopAudio(): Promise<void> {

    this.recordingLimit.stop();
    console.log('Audio stopped. Waiting 3 seconds for workers to finish processing...');

    clearInterval(this.keepAlive);
    this.phase.set('processing');
    //this.recordingId = 'c3244869-d942-496b-abd5-8e4c4aea03ac';

    // Stop audio immediately
    if (this.source) this.source.disconnect();
    if (this.node) this.node.disconnect();
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
    }
    if (this.audioContext) this.audioContext.close();

    // Allow workers 3 seconds to process the chunks before resetting everything
    setTimeout(() => {

      // Reset
      this.audioContext = null;
      this.source = null;
      this.node = null;
      this.stream = null;
      this.analyser.set(null);

      // Terminate worker after processing
      //this.chunkWorker.postMessage({ type: 'close' });
      //this.chunkWorker.terminate();

      this.chunkCounter = 0;
      console.log('Audio stopped');

      // console.log('Total chunks:', this.allChunks.length);
      // this.allChunks = [];
    }, 3000);

    this.chunkWorker.postMessage({ type: 'stop' });
    console.log("Recording stopped at:", new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

    if (!this.recordingId) {
      this.noteService.error.set('No active recording to fetch a note for.');
      this.phase.set('done');
      return;
    }
    await Promise.allSettled([
      this.loadNote(this.recordingId),
      this.recordingService.waitForDiarization(this.recordingId),
    ]);

    this.phase.set('done');
  }

  private async loadNote(recordingId: string): Promise<void> {
    await this.noteService.waitForNote(recordingId);
    this.soapNote.set(this.noteService.note()?.soapNote ?? null);
    this.icd10Codes.set(this.noteService.note()?.icd10Codes ?? null);
  }

    // Sends IDs only. A failure never stops the recording.
  private async linkToPatient(recordingId: string | null): Promise<void> {
    const patient = this.patientContext.patient();
    if (!patient || !recordingId) return;

    this.linkWarning.set(null);
    try {
      await this.patientService.linkRecording(patient.patientId, recordingId);
    } catch {
      this.linkWarning.set("Couldn't link this recording to the patient.");
    }
  }

}