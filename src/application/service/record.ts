import fs from 'fs';

const filePath = 'documents/records'
const transcriptPath = 'documents/transcripts'


export const storeRecord = async (data: string | NodeJS.ArrayBufferView)=>{
    fs.writeFileSync(filePath, data, 'binary');
    console.log('Recording downloaded and saved to', filePath);
}


export const saveTranscriptionToFile = (transcription: gladia.TranscriptionCallbackBody): void => {
  const transcriptionJson = JSON.stringify(transcription, null, 2); // Stringify the transcription object with 2 spaces for indentation
  fs.writeFile(transcriptPath, transcriptionJson, (err) => {
    if (err) {
      console.error('Error while saving transcription to file:', err);
    } else {
      console.log(`Transcription saved to file: ${transcriptPath}`);
    }
  });
};
