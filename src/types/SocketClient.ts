import { RecordingMetadata } from "./audio-type";

export class SocketClient {

    private socket!: WebSocket;

    connect(url: string, accessToken?: string) {
        const target = accessToken
            ? `${url}?access_token=${encodeURIComponent(accessToken)}`
            : url;
        this.socket = new WebSocket(target);

        this.socket.onopen = () => {
            console.log('Connected to server');
            postMessage({ type: 'socket-open' });
        };

        this.socket.onmessage = (event) => {
            //console.log('Server says:', event.data);            
            postMessage(event.data);
        };

        this.socket.onerror = (error) => {
            console.error('WebSocket error:', error);
        };

        this.socket.onclose = (event) => {
            console.log('Disconnected from server', event.code, event.reason);
            postMessage({ type: 'socket-closed', code: event.code, reason: event.reason });
        };
    }

    send(data: Float32Array) {
        const buffer = data.buffer as ArrayBuffer;
        this.socket.send(buffer);
    }

    sendMetaData(metaData: RecordingMetadata){
        console.log(JSON.stringify(metaData));
        this.socket.send(JSON.stringify(metaData));
    }

    ping() {
        if (this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify({ type: 'ping' }));
        }
    }

    stop() {
        this.socket.send(JSON.stringify({ type: 'stop' }));
    }

    start(){
        this.socket.send(JSON.stringify({ type: 'start' }));
    }

    close() {
        this.socket.close();
    }    
}