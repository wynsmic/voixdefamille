import axios from "axios";
import fs from "fs";
import FormData from "form-data";

export class GladiaApi {
  static uploadFile = async (
    filePath: string
  ): Promise<gladia.UploadResponse> => {
    console.log("### Uploading file ### to Gladia");

    const formData = new FormData();
    formData.append("audio", fs.createReadStream(filePath));

    const response = await axios<void, { data: gladia.UploadResponse }>({
      url: "https://api.gladia.io/v2/upload",
      method: "POST",
      headers: {
        "Content-Type": "multipart/form-data",
        "x-gladia-key": process.env.GLADIA_API_KEY,
      },
      data: formData,
    });
    return response.data;
  };

  static async requestForTranscription(
    recordUrl: string,
    callbackUrl: string
  ): Promise<gladia.TranscriptionResponse> {
    const body = {
      callback_url: callbackUrl,
      audio_url: recordUrl,
      diarization: true,
      diarization_config: {
        number_of_speakers: 2,
        min_speakers: 2,
        max_speakers: 2,
      },
      translation: false,
      /*"translation_config": {
        "model": "base",
        "target_languages": ["fr", "en"]
      },*/
      subtitles: false,
      detect_language: true,
      enable_code_switching: false,
    };
    const response = await axios<
      void,
      { data: gladia.RequestForTranscriptionReponse }
    >({
      url: `${process.env.GLADIA_API_URL}/v2/transcription`,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-gladia-key": process.env.GLADIA_API_KEY,
      },
      data: body,
    });

    console.log(
      `Request for transcription has been sent. Id: ${response.data.id}`
    );
    console.log(`Result url: ${response.data.result_url}`);

    return response.data;
  }
}
