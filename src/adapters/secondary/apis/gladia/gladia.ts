import axios from "axios";
import fs from 'fs';
import FormData from 'form-data';

export class GladiaApi {
  static gladiaApiUrl = process.env.GLADIA_API_URL;
  static apiKey = process.env.GLADIA_API_KEY;

  static uploadFile = async (filePath: string): Promise<gladia.UploadResponse> => {
    const formData = new FormData();
    formData.append('audio', fs.createReadStream(filePath));
  
    const response = await axios({
      url: 'https://api.gladia.io/v2/upload',
      method: 'POST',
      headers: {
        'Content-Type': 'multipart/form-data',
        'x-gladia-key': GladiaApi.apiKey,
      },
      data: formData,
    });
    return response.data;
  };

  static async sendRecordForTranscription (request: gladia.TranscriptionRequest): Promise<gladia.TranscriptionResponse> {
    const response = await axios({
      url: `${GladiaApi.gladiaApiUrl}/v2/transcription`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-gladia-key': GladiaApi.apiKey,
      },
      data: request,
    });
  
    return response.data;
  };

}

