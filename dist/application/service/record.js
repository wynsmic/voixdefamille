"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveTranscriptionToFile = exports.storeRecord = void 0;
const fs_1 = __importDefault(require("fs"));
const filePath = 'documents/records';
const transcriptPath = 'documents/transcripts';
const storeRecord = async (data) => {
    fs_1.default.writeFileSync(filePath, data, 'binary');
    console.log('Recording downloaded and saved to', filePath);
};
exports.storeRecord = storeRecord;
const saveTranscriptionToFile = (transcription) => {
    const transcriptionJson = JSON.stringify(transcription, null, 2); // Stringify the transcription object with 2 spaces for indentation
    fs_1.default.writeFile(transcriptPath, transcriptionJson, (err) => {
        if (err) {
            console.error('Error while saving transcription to file:', err);
        }
        else {
            console.log(`Transcription saved to file: ${transcriptPath}`);
        }
    });
};
exports.saveTranscriptionToFile = saveTranscriptionToFile;
//# sourceMappingURL=record.js.map