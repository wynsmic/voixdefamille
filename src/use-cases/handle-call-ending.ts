import { GladiaApi } from "../adapters/secondary/apis/gladia/gladia";
import {
  TwilioRecordingPayload,
  TwilioApi,
} from "../adapters/secondary/apis/twilios";
import { storeRecord, uploadRecord } from "../application/service/record";

export class HandleCallEndingAction {
  public async execute(payload: TwilioRecordingPayload) {
    try {
      const { RecordingUrl, CallSid: reccordId } = payload;

      const record = await TwilioApi.downloadRecording(RecordingUrl);
      storeRecord(payload.CallSid, record);

      const uploadedPath = await uploadRecord(reccordId);
      await GladiaApi.requestForTranscription(
        uploadedPath,
        `${process.env.SERVER_URL}/gladia/transcript-callback?reccordId=${reccordId}`
      );
    } catch (error) {
      if (error instanceof Error) {
        console.log(error.message);
      } else {
        console.error(error);
      }
    }
  }
}
