import { GladiaApi } from "../adapters/secondary/apis/gladia/gladia";
import {
  TwilioRecordingPayload,
  TwilioApi,
} from "../adapters/secondary/apis/twilios";

export class HandleCallEndingAction {
  public async execute(payload: TwilioRecordingPayload) {
    const { RecordingUrl } = payload;

    const requestBody: gladia.TranscriptionRequest = {
      audio_url: RecordingUrl,
      callback_url: `${process.env.SERVER_URL}/transcript-callback`,
    };
    const record = await TwilioApi.downloadRecording(RecordingUrl);
    const transcript = await GladiaApi.sendRecordForTranscription(requestBody);
    console.log(transcript);
  }
}
