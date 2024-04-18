import fs from "fs";
import { GladiaApi } from "../../adapters/secondary/apis/gladia/gladia";
import { Logger } from "../../infrastructure/logger";

const reccordsPath = "documents/records";
const transcriptionsPath = "documents/transcripts";
const logger = new Logger();

export const storeRecord = async (
  filename: string,
  data: string | NodeJS.ArrayBufferView
) => {
  const filePath = `${reccordsPath}/${filename}`
  fs.writeFileSync(filePath, data, "binary");
  logger.info({
    component: "RecordAppService",
    message: "Record saved.",
    data: { filePath },
  });
};

export const saveTranscriptionToFile = (
  filename: string,
  transcription: gladia.TranscriptionPayload
): void => {
  const transcriptionJson = JSON.stringify(transcription, null, 2); // Stringify the transcription object with 2 spaces for indentation
  const filePath = `${transcriptionsPath}/${filename}`;
  fs.writeFile(filePath, transcriptionJson, (err) => {
    if (err) {
      console.error("Error while saving transcription to file:", err);
    } else {
      logger.info({
        component: "RecordAppService",
        message: "Transcription saved",
        data: { filePath },
      });
    }
  });
};
export const uploadRecord = async (filename: string): Promise<string> => {
  const response = await new GladiaApi().uploadFile(
    `documents/records/${filename}`
  );
  return response.audio_url;
};
