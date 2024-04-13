import { GladiaApi } from "../adapters/secondary/apis/gladia/gladia";
import { saveTranscriptionToFile } from "../application/service/record";

export class HandleTranscriptCreated {
  public async execute(body: gladia.TranscriptionCallbackBody) {
    if (body.event === "transcription.success") {
      await saveTranscriptionToFile(body);
    } else {
      console.error(body.error);
    }
  }
}
