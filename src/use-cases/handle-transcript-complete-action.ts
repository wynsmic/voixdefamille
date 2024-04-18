import { CallStatus } from "../domain/enums/call-status";
import { CallDAO } from "../infrastructure/dao/call";
import { MongoDBClient } from "../infrastructure/persistance/mongodb/client";

export class HandleTranscriptComplete {
  public async execute(body: gladia.TranscriptionCallbackBody, callId: string) {
    if (body.event === "transcription.success") {
      try {
        MongoDBClient.getInstance().connect();
        const callDAO = new CallDAO();
        const call = await callDAO.getCallById(callId);
        call.setStatus(CallStatus.TRANSCRIPTED);
        //await saveTranscriptionToFile(callId, body.payload);
        call.setRawTranscription(body.payload);
      } catch (error) {
        console.error(error);
      }
    } else {
      console.error(body.error);
    }
  }
}
