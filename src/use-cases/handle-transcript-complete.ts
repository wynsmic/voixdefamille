import { saveTranscriptionToFile } from "../application/service/record";

export class HandleTranscriptComplete {
  public async execute(body: gladia.TranscriptionCallbackBody, reccordId: string) {
    if (body.event === "transcription.success") {
      try {
        await saveTranscriptionToFile(reccordId, body.payload);
      } catch (error) {
        console.error(error);
      }
    } else {
      console.error(body.error);
    }
  }
}
