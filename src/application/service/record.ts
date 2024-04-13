import fs from "fs";
import { GladiaApi } from "../../adapters/secondary/apis/gladia/gladia";

const filePath = "documents/records";
const transcriptPath = "documents/transcripts";

export const storeRecord = async (
  filename: string,
  data: string | NodeJS.ArrayBufferView
) => {
  fs.writeFileSync(`${filePath}/${filename}`, data, "binary");
  console.log("Recording downloaded and saved to", filePath);
};

export const saveTranscriptionToFile = (
  filename: string,
  transcription: gladia.TranscriptionPayload
): void => {
  const transcriptionJson = JSON.stringify(transcription, null, 2); // Stringify the transcription object with 2 spaces for indentation
  fs.writeFile(`${transcriptPath}/${filename}`, transcriptionJson, (err) => {
    if (err) {
      console.error("Error while saving transcription to file:", err);
    } else {
      console.log(`Transcription saved to file: ${transcriptPath}`);
    }
  });
};
export const uploadRecord = async (
  filename: string
): Promise<string> => {
  const response = await GladiaApi.uploadFile(`documents/records/${filename}`);
  return response.audio_url
};
